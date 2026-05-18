# Artwork Lifecycle

Artworks move through a constrained marketplace lifecycle:

```txt
draft -> pending_review
pending_review -> approved | rejected
approved -> listed | archived
listed -> sold | archived
rejected -> draft
sold -> terminal
archived -> terminal
```

Rules:

- Only artists may create artworks.
- Only the owning artist may edit draft or rejected artworks.
- Approved and listed artworks require at least one media record.
- Listed and sold artworks are not freely editable.
- Sold artworks cannot return to draft, listed, or approved states.
- Archive is the non-destructive removal path for approved or listed artworks.

The source of truth for allowed transitions is `ARTWORK_STATUS_TRANSITIONS`.
