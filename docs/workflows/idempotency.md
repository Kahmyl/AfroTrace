# Idempotency

The idempotency header is `idempotency-key`.

Idempotency applies to:

- payments
- webhooks
- blockchain transactions
- artwork minting
- AI processing jobs
- royalty payouts

The baseline contract is defined in `packages/shared-types` and `packages/shared-utils`. Records are scoped by operation type and store the key, scope, request hash, status, cached response, and expiry.

Expected behavior:

- A duplicate in-flight request returns a conflict response.
- A completed request with the same key and same request hash returns the stored response.
- A reused key with a different request hash is rejected.
- Retried worker jobs preserve the same correlation ID.
