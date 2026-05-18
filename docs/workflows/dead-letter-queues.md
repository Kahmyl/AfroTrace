# Dead-Letter Queues

BullMQ jobs use a shared retry policy from `packages/shared-utils`.

Baseline policy:

- max attempts: `5`
- backoff: exponential
- initial delay: `5000ms`
- permanent failure state: `failed_permanently`
- dead-letter queue suffix: `dead-letter`

Each primary worker queue has a matching dead-letter queue name. Manual retry flow is to inspect the failure, fix the cause, then requeue with the same correlation ID.
