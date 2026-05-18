# API Response Standard

All API responses should use a consistent envelope.

Success:

```json
{
  "success": true,
  "data": {},
  "message": "Artwork created successfully",
  "requestId": "req_123"
}
```

Error:

```json
{
  "success": false,
  "error": {
    "code": "ARTWORK_INVALID_STATUS_TRANSITION",
    "message": "Artwork cannot move from sold to draft"
  },
  "requestId": "req_123"
}
```

Rules:

- Controllers should return data, not manually shaped envelopes.
- Domain failures should throw `DomainException` with a stable error code.
- Validation and unexpected failures must still include `requestId`.
- Error codes should be added to `common/exceptions/error-codes.ts` before use.
