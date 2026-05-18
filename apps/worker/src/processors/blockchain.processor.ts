import { Processor, WorkerHost } from "@nestjs/bullmq";
import type { Job } from "bullmq";
import { BlockchainWorkerService } from "../services/blockchain.service";

@Processor("blockchain")
export class BlockchainProcessor extends WorkerHost {
  constructor(private readonly blockchainService: BlockchainWorkerService) {
    super();
  }

  async process(job: Job) {
    return this.blockchainService.process(job);
  }
}
