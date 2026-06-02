import { deadLetterQueueNames, queueNames } from "../src/queues/queue-names";

describe("queueNames", () => {
  it("declares the baseline worker queues", () => {
    expect(queueNames).toContain("artwork-ai");
    expect(queueNames).toContain("blockchain");
    expect(queueNames).toContain("payment");
    expect(queueNames).toContain("intelligence");
  });

  it("declares dead-letter queues for failed jobs", () => {
    expect(deadLetterQueueNames).toContain("artwork-ai-dead-letter");
    expect(deadLetterQueueNames).toContain("payment-dead-letter");
    expect(deadLetterQueueNames).toContain("intelligence-dead-letter");
  });
});
