# Transaction Strategy

Use `TransactionManagerService` for workflows where multiple database writes must succeed or fail together.

Transaction-required examples:

- Create artwork and media.
- Submit artwork for review and write audit log.
- Approve artwork, write admin review, and write audit log.
- Create order, order items, and reserve artwork.
- Complete order, mark artwork sold, and write audit log.

Rules:

- Database writes that form one business state change go inside one transaction.
- External provider calls stay outside transactions.
- Queue dispatch should happen after commit.
- Repositories accept an optional `EntityManager` so services can use the same transaction boundary.
