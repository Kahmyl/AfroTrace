# Soft Delete Policy

Marketplace history must remain auditable. Deletes should preserve orders, reviews, provenance references, and audit logs.

Rules:

- Users: soft delete only through `deleted_at`.
- Draft artworks: may be soft deleted.
- Rejected artworks: may be soft deleted by the owning artist.
- Approved artworks: prefer archive; delete only through explicit admin policy.
- Listed artworks: archive instead of delete.
- Sold artworks: never delete; archive only where a removal from public browsing is required.
- Artist profiles: do not delete in normal workflows; deactivate or suspend the related user instead.

Hard deletes are reserved for local development cleanup and controlled data-retention operations.
