# API Contracts

The API uses the global prefix `/api/v1`.

Request tracing headers:

- `x-request-id`
- `x-correlation-id`
- `idempotency-key`

The API middleware generates request and correlation IDs when they are missing and echoes them on the response.

Error responses use this shape:

```json
{
  "statusCode": 400,
  "code": "ARTWORK_NOT_APPROVED",
  "message": "Artwork must be approved before listing.",
  "requestId": "req_123"
}
```

All new controllers should use this error shape through the centralized exception filter rather than returning ad hoc error objects.
