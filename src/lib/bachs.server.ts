import { BACHS_SANDBOX_URL } from "./bachs";

export function bachsEnabled() {
  return process.env["BACHS_SANDBOX_ENABLED"] === "true";
}

export function bachsConfig() {
  if (!bachsEnabled()) throw new Error("Bachs sandbox payments are not enabled.");
  const key = process.env["BACHS_API_KEY"];
  const baseUrl = process.env["BACHS_BASE_URL"]?.replace(/\/$/, "");
  if (!key || baseUrl !== BACHS_SANDBOX_URL) {
    throw new Error("Bachs sandbox payments are not configured yet.");
  }
  if (!key.startsWith("sk_sandbox_")) throw new Error("A Bachs sandbox key is required.");
  return { key, baseUrl };
}

// Verify raw bytes, including every v1 signature supplied during rotation.
export async function verifyBachsSignature(raw: Uint8Array, headers: Headers, secret: string, now = Date.now()) {
  const v2 = headers.get("x-bachs-signature-v2");
  const parts = v2?.split(",").map((part) => part.trim().split("="));
  const timestamp = v2 ? parts?.find(([k]) => k === "t")?.[1] : headers.get("x-bachs-timestamp");
  const signatures = v2 ? parts?.filter(([k]) => k === "v1").map(([, v]) => v ?? "") ?? [] : [headers.get("x-bachs-signature") ?? ""];
  if (!timestamp || !/^\d+$/.test(timestamp) || Math.abs(now / 1000 - Number(timestamp)) > 300) return false;
  const prefix = new TextEncoder().encode(`${timestamp}.`);
  const message = new Uint8Array(prefix.length + raw.length);
  message.set(prefix); message.set(raw, prefix.length);
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
  for (const signature of signatures) {
    if (!/^[a-fA-F0-9]{64}$/.test(signature)) continue;
    const bytes = Uint8Array.from(signature.match(/../g)!, (hex) => parseInt(hex, 16));
    if (await crypto.subtle.verify("HMAC", key, bytes, message)) return true;
  }
  return false;
}

export async function reservePaystackCheckout(userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  // Still enforce already-paid Bachs access if its visibility flag is later off.
  const { data, error } = await supabaseAdmin.from("bachs_access").select("paid_through").eq("user_id", userId).maybeSingle();
  if (error) throw new Error("Could not check your current payment plan.");
  if (data && new Date(data.paid_through).getTime() > Date.now()) throw new Error("Your Bachs access is still active. Wait until it ends before using Paystack.");
  if (!bachsEnabled()) return;
  const { error: reserved } = await supabaseAdmin.rpc("reserve_billing_checkout", { p_user_id: userId, p_provider: "paystack", p_attempt_id: crypto.randomUUID() });
  if (reserved) throw new Error(reserved.message);
}
