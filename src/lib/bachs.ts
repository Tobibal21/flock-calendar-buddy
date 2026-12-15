import { z } from "zod";

export const BACHS_PRODUCT_ID = "prod_c63ba3e21c1e4e549217";
export const BACHS_AMOUNT = "1000.00";
export const BACHS_SANDBOX_URL = "https://sandbox-api.bachs.io";
export const bachsEventSchema = z.object({
  id: z.string().min(1).max(200),
  type: z.string().min(1).max(200),
  data: z.record(z.unknown()),
});
export const bachsPaymentSchema = z.object({
  checkout_id: z.string().min(1).max(200),
  charge_id: z.string().min(1).max(200).nullable().optional(),
  status: z.enum(["SUCCEEDED", "OVERPAID"]),
  amount: z.string().regex(/^\d+(\.\d{1,2})?$/).refine((v) => Number(v) >= 1000),
  currency: z.literal("NGN"),
  product_cart: z.array(z.object({ product_id: z.literal(BACHS_PRODUCT_ID), quantity: z.literal(1) })).length(1),
  metadata: z.object({ user_id: z.string().uuid() }),
});

export function bachsAccessActive(paidThrough: string | null, now = Date.now()) {
  return Boolean(paidThrough && new Date(paidThrough).getTime() > now);
}
