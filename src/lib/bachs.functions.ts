import { createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { BACHS_PRODUCT_ID, BACHS_AMOUNT } from "./bachs";

export const bachsStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ checkoutId: z.string().max(200).optional() }).parse(input ?? {}))
  .handler(async ({ data, context }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    const { bachsEnabled } = await import("./bachs.server");
    const enabled = bachsEnabled();
    if (!enabled) return { enabled: false, confirmed: false, paidThrough: null as string | null, attemptId: null as string | null };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: payment, error } = await supabaseAdmin.from("bachs_payments").select("paid_through").eq("user_id", context.userId).eq("checkout_id", data.checkoutId ?? "").maybeSingle();
    if (error) throw new Error("Could not check payment confirmation.");
    const { data: pending, error: pendingError } = await supabaseAdmin.from("billing_checkout_locks").select("attempt_id").eq("user_id", context.userId).eq("provider", "bachs").gt("expires_at", new Date().toISOString()).maybeSingle();
    if (pendingError) throw new Error("Could not load your pending checkout.");
    return { enabled, confirmed: Boolean(payment), paidThrough: payment?.paid_through ?? null, attemptId: pending?.attempt_id ?? null };
  });

export const bachsCreateCheckout = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ attemptId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    const { bachsConfig } = await import("./bachs.server");
    const { key, baseUrl } = bachsConfig();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error: reserved } = await supabaseAdmin.rpc("reserve_billing_checkout", { p_user_id: context.userId, p_provider: "bachs", p_attempt_id: data.attemptId });
    if (reserved) throw new Error(reserved.message);
    const { data: prior, error: priorError } = await supabaseAdmin.from("bachs_checkouts").select("*").eq("id", data.attemptId).maybeSingle();
    if (priorError) throw new Error("Could not load your checkout attempt.");
    if (prior && prior.user_id !== context.userId) throw new Error("Checkout attempt unavailable.");
    if (prior && new Date(prior.expires_at).getTime() <= Date.now()) throw new Error("This checkout has expired. Reload to start a new payment.");
    if (prior?.checkout_url) return { checkoutUrl: prior.checkout_url };
    let requestBody = prior?.request_body;
    if (!requestBody) {
      // Reject recurring or differently-priced catalog products before checkout.
      const productResponse = await fetch(`${baseUrl}/v1/products/${BACHS_PRODUCT_ID}`, { headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(8000) });
      if (!productResponse.ok) throw new Error("Bachs could not verify the sandbox product. Check that your sandbox API key can read this product.");
      const product = z.object({ name: z.literal("Flock Keeper Monthly"), status: z.literal("active"), billing_cycle: z.null().optional(), price: z.object({ currency: z.literal("NGN"), amount: z.string().refine((v) => Number(v) === 1000) }) }).safeParse(await productResponse.json().catch(() => null));
      if (!productResponse.ok || !product.success) throw new Error("The Bachs sandbox product must be a one-time Flock Keeper Monthly product priced at ₦1,000 NGN.");
      const { data: profile } = await context.supabase.from("profiles").select("display_name").eq("id", context.userId).maybeSingle();
      const email = context.claims.email;
      if (typeof email !== "string") throw new Error("Your account needs an email to pay.");
      const origin = new URL(getRequest().url).origin;
      requestBody = {
        product_cart: [{ product_id: BACHS_PRODUCT_ID, quantity: 1, pricing: { price_type: "fixed", amount: BACHS_AMOUNT } }],
        billing_currency: "NGN", payment_method_types: ["NGN_CARD", "NGN_BANK_TRANSFER"],
        customer: { email, name: profile?.display_name || "Flock Keeper farmer" },
        metadata: { user_id: context.userId }, reference: `flockkeeper_${data.attemptId}`,
        success_url: `${origin}/subscribe?source=bachs`, cancel_url: `${origin}/subscribe`, expires_in_minutes: 60,
      };
      const { error } = await supabaseAdmin.from("bachs_checkouts").insert({ id: data.attemptId, user_id: context.userId, request_body: requestBody, expires_at: new Date(Date.now() + 60 * 60_000).toISOString() });
      if (error) throw new Error("Could not save your checkout. Please retry.");
    }
    const response = await fetch(`${baseUrl}/v1/checkout-sessions`, { method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", "Idempotency-Key": `flockkeeper_${data.attemptId}` }, body: JSON.stringify(requestBody), signal: AbortSignal.timeout(8000) });
    const result = z.object({ checkout_id: z.string(), checkout_url: z.string().url(), expires_at: z.string().datetime({ offset: true }) }).safeParse(await response.json().catch(() => null));
    if (!response.ok || !result.success) {
      console.error("[bachs-checkout] provider refused checkout", { status: response.status, validResponse: result.success });
      throw new Error("Bachs could not start checkout. Retry this payment, not a new one.");
    }
    const checkoutUrl = new URL(result.data.checkout_url);
    if (checkoutUrl.protocol !== "https:" || !(checkoutUrl.hostname === "bachs.io" || checkoutUrl.hostname.endsWith(".bachs.io"))) throw new Error("Bachs returned an unexpected checkout address.");
    const { error } = await supabaseAdmin.from("bachs_checkouts").update({ checkout_id: result.data.checkout_id, checkout_url: result.data.checkout_url, expires_at: result.data.expires_at }).eq("id", data.attemptId).eq("user_id", context.userId);
    if (error) throw new Error("Checkout created but not saved. Retry the same payment.");
    return { checkoutUrl: result.data.checkout_url };
  });
