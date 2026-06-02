import { Processor, WorkerHost } from "@nestjs/bullmq";
import { Logger } from "@nestjs/common";
import type { Job } from "bullmq";
import { instrumentJob } from "../jobs/job-instrumentation";
import { BlockchainWorkerService } from "../services/blockchain.service";

@Processor("blockchain")
export class BlockchainProcessor extends WorkerHost {
  private readonly logger = new Logger(BlockchainProcessor.name);

  constructor(private readonly blockchainService: BlockchainWorkerService) {
    super();
  }

  async process(job: Job) {
    return instrumentJob(this.logger, job, () => this.blockchainService.process(job));
  }
}
