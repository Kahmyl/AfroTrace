# Admin Review Lifecycle

Admin reviews apply to artists and artworks.

```txt
pending -> approved | rejected | needs_changes
needs_changes -> pending | approved | rejected
approved -> terminal
rejected -> terminal
```

Rules:

- Only admins may approve or reject artists and artworks.
- Suspended admins cannot perform reviews.
- Review decisions should emit `admin.reviewed`.
- Review workflows must write the review row, target status change, and audit log in one database transaction.
