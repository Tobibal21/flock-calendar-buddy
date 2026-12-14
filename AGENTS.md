# Project engineering rules

- Keep Bachs payment calls in `src/lib/bachs.functions.ts` and server-only helpers in `bachs.server.ts`; secret-backed work must never reach the browser.
- Bachs fulfilment uses the service-role-only `apply_bachs_payment` transaction; the payment and checkout unique keys prevent duplicate access grants.
- Store a checkout request before sending it and reuse its attempt ID and exact body for retries; Bachs idempotency keys are request-specific.
- Keep Paystack checkout intact except the shared provider reservation guard; both providers reserve under a subscriber-row lock to prevent overlapping checkout attempts.
- Bachs expiry is checked by paid-through time while Paystack retains its existing access semantics; the hourly job updates only Bachs statuses.
- Bachs event logs contain reconciliation fields and outcomes, not raw customer or banking payloads, to avoid storing unnecessary private information.