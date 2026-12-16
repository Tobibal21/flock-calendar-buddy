import { z } from "zod";

export const BACHS_DEFAULT_PRODUCT_ID = "prod_c63ba3e21c1e4e549217";
export const BACHS_AMOUNT = "1000.00";
export const BACHS_SANDBOX_URL = "https://sandbox-api.bachs.io";
export const BACHS_LIVE_URL = "https://api.bachs.io";
export const bachsEventSchema = z.object({
  id: z.string().min(1).max(200),
  type: z.string().min(1).max(200),
  data: z.record(z.unknown()),
});
export const bachsProductSchema = z.object({
  name: z.literal("Flock Keeper Monthly"),
  status: z.literal("active"),
  billing_cycle: z.null().optional(),
  price: z.object({
    currency: z.literal("NGN"),
    amount: z.string().refine((value) => Number(value) === 1000),
  }),
});

export function createBachsPaymentSchema(productId = BACHS_DEFAULT_PRODUCT_ID) {
  return z.object({
    checkout_id: z.string().min(1).max(200),
    charge_id: z.string().min(1).max(200).nullable().optional(),
    status: z.enum(["SUCCEEDED", "OVERPAID"]),
    // Customer-paid processing fees may increase the amount above the base price.
    amount: z.string().regex(/^\d+(\.\d{1,2})?$/).refine((value) => Number(value) >= 1000),
    currency: z.literal("NGN"),
    product_cart: z.array(z.object({ product_id: z.literal(productId), quantity: z.literal(1) })).length(1),
    metadata: z.object({ user_id: z.string().uuid() }),
  });
}

export function bachsAccessActive(paidThrough: string | null, now = Date.now()) {
  return Boolean(paidThrough && new Date(paidThrough).getTime() > now);
}
