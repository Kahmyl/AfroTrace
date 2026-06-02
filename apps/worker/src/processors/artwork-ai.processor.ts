import { Processor, WorkerHost } from "@nestjs/bullmq";
import type { Job } from "bullmq";
import { Logger } from "@nestjs/common";
import { instrumentJob } from "../jobs/job-instrumentation";
import { ArtworkAiService } from "../services/artwork-ai.service";

@Processor("artwork-ai")
export class ArtworkAiProcessor extends WorkerHost {
  private readonly logger = new Logger(ArtworkAiProcessor.name);

  constructor(private readonly artworkAiService: ArtworkAiService) {
    super();
  }

  async process(job: Job<{ artworkId: string; requestId?: string; correlationId?: string }>) {
    return instrumentJob(this.logger, job, async () => {
      if (job.name === "refresh-artwork-recommendations") {
        await this.artworkAiService.refreshRecommendations(job.data.artworkId, job);
        return { processed: true, jobName: job.name };
      }

      await this.artworkAiService.processArtwork(job);
      return { processed: true, jobName: job.name };
    });
  }
}
