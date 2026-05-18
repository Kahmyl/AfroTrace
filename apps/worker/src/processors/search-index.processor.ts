import { Processor, WorkerHost } from "@nestjs/bullmq";
import type { Job } from "bullmq";

@Processor("search-index")
export class SearchIndexProcessor extends WorkerHost {
  async process(job: Job) {
    return { processed: true, jobName: job.name };
  }
}
