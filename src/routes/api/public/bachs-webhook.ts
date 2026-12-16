import { createFileRoute } from "@tanstack/react-router";
import { bachsEventSchema, createBachsPaymentSchema } from "@/lib/bachs";

export const Route = createFileRoute("/api/public/bachs-webhook")({
  server: { handlers: { POST: async ({ request }) => {
    const { bachsConfig, verifyBachsSignature } = await import("@/lib/bachs.server");
    let productId: string;
    try {
      productId = bachsConfig().productId;
    } catch {
      return new Response("Not configured", { status: 503 });
    }
    const secret = process.env["BACHS_WEBHOOK_SECRET"];
    if (!secret) return new Response("Not configured", { status: 503 });
    const raw = new Uint8Array(await request.arrayBuffer());
    if (!await verifyBachsSignature(raw, request.headers, secret)) return new Response("Invalid signature", { status: 400 });
    let parsed: unknown;
    try { parsed = JSON.parse(new TextDecoder().decode(raw)); } catch { return new Response("Invalid payload", { status: 400 }); }
    const event = bachsEventSchema.safeParse(parsed);
    if (!event.success) return new Response("Invalid event", { status: 400 });
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { id, type, data } = event.data;
    // Log only reconciliation fields, never the customer or bank details.
    const { error: insertError } = await supabaseAdmin.from("bachs_events").upsert({ event_id: id, event_type: type, checkout_id: typeof data.checkout_id === "string" ? data.checkout_id : null, payment_id: typeof data.charge_id === "string" ? data.charge_id : null }, { onConflict: "event_id", ignoreDuplicates: true });
    if (insertError) return new Response("Please retry", { status: 500 });
    const { data: stored, error: readError } = await supabaseAdmin.from("bachs_events").select("status,attempts").eq("event_id", id).single();
    if (readError) return new Response("Please retry", { status: 500 });
    if (stored.status === "processed" || stored.status === "ignored") return new Response("ok");
    const { error: attemptError } = await supabaseAdmin.from("bachs_events").update({ attempts: stored.attempts + 1 }).eq("event_id", id);
    if (attemptError) return new Response("Please retry", { status: 500 });
    if (type !== "collection.succeeded") {
      // A failed new attempt never removes already-paid one-time access.
      const { error } = await supabaseAdmin.from("bachs_events").update({ status: "ignored", result: "not a successful collection", processed_at: new Date().toISOString() }).eq("event_id", id);
      return new Response(error ? "Please retry" : "ok", { status: error ? 500 : 200 });
    }
    const payment = createBachsPaymentSchema(productId).safeParse(data);
    if (!payment.success) {
      const { error } = await supabaseAdmin.from("bachs_events").update({ status: "ignored", result: "payment does not match the NGN monthly product", processed_at: new Date().toISOString() }).eq("event_id", id);
      return new Response(error ? "Please retry" : "ok", { status: error ? 500 : 200 });
    }
    const p = payment.data;
    const { error } = await supabaseAdmin.rpc("apply_bachs_payment", { p_event_id: id, p_user_id: p.metadata.user_id, p_checkout_id: p.checkout_id, p_payment_id: p.charge_id ?? `checkout:${p.checkout_id}` });
    if (error) {
      await supabaseAdmin.from("bachs_events").update({ status: "failed", result: "activation failed; retry delivery" }).eq("event_id", id).neq("status", "processed").neq("status", "ignored");
      return new Response("Please retry", { status: 500 });
    }
    return new Response("ok");
  } } },
});
