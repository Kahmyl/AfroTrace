import { Processor, WorkerHost } from "@nestjs/bullmq";
import { Logger } from "@nestjs/common";
import type { Job } from "bullmq";
import { instrumentJob } from "../jobs/job-instrumentation";

@Processor("search-index")
export class SearchIndexProcessor extends WorkerHost {
  private readonly logger = new Logger(SearchIndexProcessor.name);

  async process(job: Job) {
    return instrumentJob(this.logger, job, async () => ({ processed: true, jobName: job.name }));
  }
}
