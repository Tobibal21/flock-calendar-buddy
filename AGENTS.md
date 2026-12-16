# Project engineering rules

- Keep Bachs payment calls in `src/lib/bachs.functions.ts` and server-only helpers in `bachs.server.ts`; secret-backed work must never reach the browser.
- Bachs fulfilment uses the service-role-only `apply_bachs_payment` transaction; the payment and checkout unique keys prevent duplicate access grants.
- Store a checkout request before sending it and reuse its attempt ID and exact body for retries; Bachs idempotency keys are request-specific.
- Keep Paystack checkout intact except the shared provider reservation guard; both providers reserve under a subscriber-row lock to prevent overlapping checkout attempts.
- Bachs expiry is checked by paid-through time while Paystack retains its existing access semantics; the hourly job updates only Bachs statuses.
- Bachs event logs contain reconciliation fields and outcomes, not raw customer or banking payloads, to avoid storing unnecessary private information.
- Read `BACHS_PRODUCT_ID` through `bachsConfig` for checkout and webhook validation, falling back to sandbox product `prod_c63ba3e21c1e4e549217`; require `sk_live_` with the live API URL and `sk_sandbox_` with the sandbox URL.
- Protect Bachs paid-through access in a subscriber update trigger, so every Paystack update path shares the same atomic safeguard.
- Billing reservations repair missing profile identities only after locking and validating the subscriber, so legacy accounts can use the payment ledger.
- Payment regression tests use an isolated temporary PostgreSQL cluster, never the live Cloud database. Run `bunx vitest run --config tests/vitest.config.ts --maxWorkers=2`.
