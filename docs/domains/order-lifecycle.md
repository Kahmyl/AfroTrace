# Order Lifecycle

Orders use explicit status transitions:

```txt
pending -> confirmed | cancelled | failed
confirmed -> completed | cancelled | failed
completed -> refunded
cancelled -> terminal
failed -> terminal
refunded -> terminal
```

Payment status transitions:

```txt
unpaid -> payment_pending | failed
payment_pending -> paid | failed
paid -> refunded
failed -> payment_pending
refunded -> terminal
```

Rules:

- Buyers cannot purchase their own artwork.
- Suspended users cannot purchase.
- Each artwork may be sold only once.
- Order creation, order items, and artwork reservation must happen in one database transaction.
- External payment calls must happen outside database transactions.
