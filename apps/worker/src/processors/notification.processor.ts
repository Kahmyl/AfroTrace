import { Processor, WorkerHost } from "@nestjs/bullmq";
import { Logger } from "@nestjs/common";
import type { Job } from "bullmq";
import { instrumentJob } from "../jobs/job-instrumentation";

@Processor("notification")
export class NotificationProcessor extends WorkerHost {
  private readonly logger = new Logger(NotificationProcessor.name);

  async process(job: Job) {
    return instrumentJob(this.logger, job, async () => ({ processed: true, jobName: job.name }));
  }
}
