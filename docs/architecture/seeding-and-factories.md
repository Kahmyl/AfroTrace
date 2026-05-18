# Seeding And Factories

Database setup is split into migrations, seeds, factories, and fixtures.

`migrations/`:

- Schema evolution only.
- Deterministic and environment-safe.
- No demo or business data.

`seeds/system/`:

- Mandatory platform bootstrap data.
- Idempotent and safe to rerun.
- Suitable for production, staging, and CI.

`seeds/development/`:

- Demo users, demo artists, demo artworks, demo orders, and mock reviews.
- Local and QA only.
- Not required for production.

`factories/`:

- Generate valid in-memory entities for tests and fixtures.
- Support overrides.
- Do not insert into the database.

`fixtures/`:

- Static reusable datasets.
- Not executable seed workflows.
