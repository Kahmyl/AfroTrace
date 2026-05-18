import { Processor, WorkerHost } from "@nestjs/bullmq";
import type { Job } from "bullmq";

@Processor("notification")
export class NotificationProcessor extends WorkerHost {
  async process(job: Job) {
    return { processed: true, jobName: job.name };
  }
}
