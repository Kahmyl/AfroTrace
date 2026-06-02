import { Processor, WorkerHost } from "@nestjs/bullmq";
import { Logger } from "@nestjs/common";
import type { Job } from "bullmq";
import { instrumentJob } from "../jobs/job-instrumentation";
import { IntelligenceWorkerService } from "../services/intelligence.service";

@Processor("intelligence")
export class IntelligenceProcessor extends WorkerHost {
  private readonly logger = new Logger(IntelligenceProcessor.name);

  constructor(private readonly intelligenceService: IntelligenceWorkerService) {
    super();
  }

  async process(job: Job<{ reason?: string; requestId?: string; correlationId?: string }>) {
    return instrumentJob(this.logger, job, async () => {
      await this.intelligenceService.refresh(job.name, job.data);
      return { processed: true, jobName: job.name };
    });
  }
}
