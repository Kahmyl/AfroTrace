import { Processor, WorkerHost } from "@nestjs/bullmq";
import { Logger } from "@nestjs/common";
import type { Job } from "bullmq";
import { instrumentJob } from "../jobs/job-instrumentation";
import { VerificationWorkerService } from "../services/verification.service";

@Processor("verification")
export class VerificationProcessor extends WorkerHost {
  private readonly logger = new Logger(VerificationProcessor.name);

  constructor(private readonly verificationService: VerificationWorkerService) {
    super();
  }

  async process(job: Job<{ artworkId?: string; artistProfileId?: string; eventName?: string; eventPayload?: Record<string, unknown>; actorId?: string | null; requestId?: string; correlationId?: string }>) {
    return instrumentJob(this.logger, job, async () => {
      if (job.name === "generate-image-hashes") await this.verificationService.generateImageHashes(job);
      else if (job.name === "validate-artwork-metadata") await this.verificationService.validateArtworkMetadata(job);
      else if (job.name === "run-duplicate-check") await this.verificationService.runDuplicateCheck(job);
      else if (job.name === "refresh-verification-score") {
        if (!job.data.artworkId) throw new Error("refresh-verification-score requires artworkId.");
        await this.verificationService.refreshVerificationScore(job.data.artworkId);
      } else if (job.name === "create-provenance-record") await this.verificationService.createProvenanceFromEvent(job);
      else throw new Error(`Unsupported verification job: ${job.name}`);

      return { processed: true, jobName: job.name };
    });
  }
}
