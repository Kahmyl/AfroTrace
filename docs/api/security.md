# Security Baseline

The baseline security rules are defined in `packages/shared-utils`.

Current setup:

- CORS origins are configured through `CORS_ORIGINS`.
- Credentialed CORS is enabled for configured origins.
- Helmet is enabled in the API.
- Rate limiting is configured through NestJS throttler.
- JWT access token expiry defaults to `15m`.
- JWT refresh token expiry defaults to `30d`.
- Refresh tokens should use hashed rotating token families.
- Password hashing standard is `argon2id`.
- File uploads must validate MIME type, extension, and size before publish.
- Admin mutations require authentication, admin authorization, and audit logging.
