import { BACHS_DEFAULT_PRODUCT_ID, BACHS_LIVE_URL, BACHS_SANDBOX_URL } from "./bachs";

type BachsEnvironmentVariables = Record<string, string | undefined>;

export function bachsEnabled(env: BachsEnvironmentVariables = process.env) {
  return env["BACHS_ENABLED"] === "true" || env["BACHS_SANDBOX_ENABLED"] === "true";
}

export function bachsConfig(env: BachsEnvironmentVariables = process.env) {
  if (!bachsEnabled(env)) throw new Error("Bachs payments are not enabled.");
  const key = env["BACHS_API_KEY"];
  const baseUrl = env["BACHS_BASE_URL"]?.replace(/\/$/, "");
  if (!key || !baseUrl) throw new Error("Bachs payments are not configured. Set BACHS_API_KEY and BACHS_BASE_URL.");
  if (baseUrl !== BACHS_SANDBOX_URL && baseUrl !== BACHS_LIVE_URL) {
    throw new Error(`BACHS_BASE_URL must be ${BACHS_SANDBOX_URL} or ${BACHS_LIVE_URL}.`);
  }
  if (baseUrl === BACHS_SANDBOX_URL && !key.startsWith("sk_sandbox_")) {
    throw new Error("Bachs configuration mismatch: the sandbox API address requires an sk_sandbox_ key.");
  }
  if (baseUrl === BACHS_LIVE_URL && !key.startsWith("sk_live_")) {
    throw new Error("Bachs configuration mismatch: the live API address requires an sk_live_ key.");
  }
  return {
    key,
    baseUrl,
    environment: baseUrl === BACHS_LIVE_URL ? "live" as const : "sandbox" as const,
    productId: env["BACHS_PRODUCT_ID"]?.trim() || BACHS_DEFAULT_PRODUCT_ID,
  };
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
