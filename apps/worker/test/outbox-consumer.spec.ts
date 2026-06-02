import { OutboxConsumerService } from "../src/outbox/outbox-consumer.service";

function createService(handle: jest.Mock) {
  const service = new OutboxConsumerService(
    {
      getOrThrow: jest.fn().mockReturnValue("postgres://example"),
      get: jest.fn().mockReturnValue("false"),
    } as never,
    { handle } as never,
  );
  const query = jest.fn().mockResolvedValue({ rows: [] });
  const end = jest.fn().mockResolvedValue(undefined);
  Object.assign(service as never, { pool: { query, end } });

  return { service, query };
}

describe("OutboxConsumerService", () => {
  it("marks handled events as published", async () => {
    const { service, query } = createService(jest.fn().mockResolvedValue(undefined));

    await (service as never as { processEvent: (event: unknown) => Promise<void> }).processEvent({
      id: "evt_1",
      name: "artwork.created",
      payload: {},
      request_id: "req_1",
      correlation_id: "corr_1",
      attempts: 1,
    });

    expect(query.mock.calls[0][0]).toContain("status = 'published'");
    expect(query.mock.calls[0][1]).toEqual(["evt_1"]);
  });

  it("marks failed events retryable with failure reason", async () => {
    const { service, query } = createService(jest.fn().mockRejectedValue(new Error("handler failed")));

    await (service as never as { processEvent: (event: unknown) => Promise<void> }).processEvent({
      id: "evt_2",
      name: "artwork.created",
      payload: {},
      request_id: "req_2",
      correlation_id: "corr_2",
      attempts: 2,
    });

    expect(query.mock.calls[0][0]).toContain("status = 'failed'");
    expect(query.mock.calls[0][0]).toContain("last_error = $2");
    expect(query.mock.calls[0][1]).toEqual(["evt_2", "handler failed", 4]);
  });

  it("recovers stale processing locks before claiming events", async () => {
    const service = new OutboxConsumerService(
      {
        getOrThrow: jest.fn().mockReturnValue("postgres://example"),
        get: jest.fn().mockReturnValue("false"),
      } as never,
      { handle: jest.fn() } as never,
    );
    const query = jest
      .fn()
      .mockResolvedValueOnce(undefined)
      .mockResolvedValueOnce(undefined)
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce(undefined);
    const client = { query } as never;

    await (service as never as { claimBatch: (client: unknown) => Promise<unknown[]> }).claimBatch(client);

    expect(query.mock.calls[1][0]).toContain("processing lock expired");
    expect(query.mock.calls[2][0]).toContain("FOR UPDATE SKIP LOCKED");
  });
});
