import { Processor, WorkerHost } from "@nestjs/bullmq";
import type { Job } from "bullmq";

@Processor("payment")
export class PaymentProcessor extends WorkerHost {
  async process(job: Job) {
    return { processed: true, jobName: job.name };
  }
}
