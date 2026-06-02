import { Injectable, Logger } from "@nestjs/common";
import { InjectQueue } from "@nestjs/bullmq";
import type { Queue } from "bullmq";
import type { OutboxEventRecord } from "./outbox-event.types";

const handledEventNames = new Set([
  "user.registered",
  "artist.verified",
  "artwork.created",
  "artwork.media_added",
  "artwork.submitted_for_review",
  "artwork.approved",
  "artwork.listed",
  "artwork.sold",
  "order.created",
  "artwork.reserved",
  "payment.confirmed",
  "order.completed",
  "order.cancelled",
  "wallet.linked",
  "wallet.unlinked",
]);

@Injectable()
export class OutboxHandlers {
  private readonly logger = new Logger(OutboxHandlers.name);

  constructor(
    @InjectQueue("artwork-ai") private readonly artworkAiQueue: Queue,
    @InjectQueue("verification") private readonly verificationQueue: Queue,
    @InjectQueue("intelligence") private readonly intelligenceQueue: Queue,
  ) {}

  async handle(event: OutboxEventRecord): Promise<void> {
    if (!handledEventNames.has(event.name)) {
      this.logger.debug({
        message: "outbox event has no phase-one handler; marking processed",
        eventId: event.id,
        eventName: event.name,
        requestId: event.request_id,
        correlationId: event.correlation_id,
      });
      return;
    }

    await this.enqueueArtworkAiJob(event);
    await this.enqueueVerificationJobs(event);
    await this.enqueueIntelligenceJob(event);

    this.logger.log({
      message: "processed outbox event",
      eventId: event.id,
      eventName: event.name,
      requestId: event.request_id,
      correlationId: event.correlation_id,
    });
  }

  private async enqueueArtworkAiJob(event: OutboxEventRecord): Promise<void> {
    if (!event.name.startsWith("artwork.")) {
      return;
    }

    const payload = event.payload as { artworkId?: unknown };
    if (typeof payload.artworkId !== "string") {
      return;
    }

    const jobName = event.name === "artwork.listed" ? "refresh-artwork-recommendations" : "process-artwork-ai";
    await this.artworkAiQueue.add(
      jobName,
      {
        artworkId: payload.artworkId,
        requestId: event.request_id,
        correlationId: event.correlation_id,
      },
      {
        jobId: `${jobName}-${event.id}`,
      },
    );
  }

  private async enqueueVerificationJobs(event: OutboxEventRecord): Promise<void> {
    const payload = event.payload as { artworkId?: unknown; artistProfileId?: unknown };
    const baseJobData = {
      requestId: event.request_id,
      correlationId: event.correlation_id,
      actorId: event.actor_id,
      eventName: event.name,
      eventPayload: event.payload as Record<string, unknown>,
    };

    if (typeof payload.artworkId === "string") {
      const artworkId = payload.artworkId;
      const jobs = ["create-provenance-record"];
      if (event.name === "artwork.created") jobs.push("generate-image-hashes", "validate-artwork-metadata", "run-duplicate-check");
      if (event.name === "artwork.media_added") jobs.push("generate-image-hashes", "run-duplicate-check");
      if (event.name === "artwork.submitted_for_review") jobs.push("validate-artwork-metadata", "run-duplicate-check", "refresh-verification-score");
      if (event.name === "artwork.approved" || event.name === "artwork.rejected" || event.name === "artwork.listed" || event.name === "artwork.sold") jobs.push("refresh-verification-score");

      for (const jobName of jobs) {
        await this.verificationQueue.add(jobName, { ...baseJobData, artworkId }, { jobId: `${jobName}-${event.id}` });
      }
      return;
    }

    if (typeof payload.artistProfileId === "string" && event.name.startsWith("artist.")) {
      await this.verificationQueue.add("create-provenance-record", { ...baseJobData, artistProfileId: payload.artistProfileId }, { jobId: `create-provenance-record-${event.id}` });
    }
  }

  private async enqueueIntelligenceJob(event: OutboxEventRecord): Promise<void> {
    if (!["artwork.listed", "artwork.sold", "artwork.reserved", "payment.confirmed", "order.completed", "order.cancelled"].includes(event.name)) {
      return;
    }

    await this.intelligenceQueue.add(
      "refresh-marketplace-intelligence",
      {
        reason: event.name,
        requestId: event.request_id,
        correlationId: event.correlation_id,
      },
      {
        jobId: `refresh-marketplace-intelligence-${event.id}`,
      },
    );
  }
}
