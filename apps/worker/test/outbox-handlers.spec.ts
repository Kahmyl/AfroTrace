import { OutboxHandlers } from "../src/outbox/outbox-handlers";

function queue() {
  return { add: jest.fn().mockResolvedValue(undefined) };
}

describe("OutboxHandlers", () => {
  it("queues intelligence refreshes for completed orders", async () => {
    const artworkAi = queue();
    const verification = queue();
    const intelligence = queue();
    const handlers = new OutboxHandlers(artworkAi as never, verification as never, intelligence as never);

    await handlers.handle({
      id: "evt_1",
      name: "order.completed",
      payload: { orderId: "order_1" },
      request_id: "req_1",
      correlation_id: "corr_1",
      actor_id: "admin_1",
      status: "pending",
      attempts: 0,
    });

    expect(intelligence.add).toHaveBeenCalledWith(
      "refresh-marketplace-intelligence",
      expect.objectContaining({ reason: "order.completed", requestId: "req_1", correlationId: "corr_1" }),
      { jobId: "refresh-marketplace-intelligence-evt_1" },
    );
  });

  it("does not queue intelligence refreshes for unrelated events", async () => {
    const artworkAi = queue();
    const verification = queue();
    const intelligence = queue();
    const handlers = new OutboxHandlers(artworkAi as never, verification as never, intelligence as never);

    await handlers.handle({
      id: "evt_2",
      name: "wallet.linked",
      payload: { userId: "user_1" },
      request_id: "req_2",
      correlation_id: "corr_2",
      actor_id: "user_1",
      status: "pending",
      attempts: 0,
    });

    expect(intelligence.add).not.toHaveBeenCalled();
  });
});
