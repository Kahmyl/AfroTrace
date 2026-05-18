import { createHash } from "crypto";
import { Injectable, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { EntityManager, Repository } from "typeorm";
import { Artwork } from "../../artworks/entities/artwork.entity";
import { User } from "../../users/entities/user.entity";
import { ProvenanceRecord } from "../entities/provenance-record.entity";

type CreateProvenanceInput = {
  artworkId?: string | null;
  artistProfileId?: string | null;
  eventType: string;
  actor?: Pick<User, "id" | "role"> | null;
  eventData?: Record<string, unknown>;
};

@Injectable()
export class ProvenanceService {
  constructor(
    @InjectRepository(ProvenanceRecord) private readonly provenanceRepository: Repository<ProvenanceRecord>,
    @InjectRepository(Artwork) private readonly artworkRepository: Repository<Artwork>,
  ) {}

  async listForArtwork(artworkId: string): Promise<ProvenanceRecord[]> {
    const exists = await this.artworkRepository.exist({ where: { id: artworkId } });
    if (!exists) {
      throw new NotFoundException({ code: "ARTWORK_NOT_FOUND", message: "Artwork was not found." });
    }

    return this.provenanceRepository.find({ where: { artworkId }, order: { createdAt: "ASC" } });
  }

  async create(input: CreateProvenanceInput, manager?: EntityManager): Promise<ProvenanceRecord> {
    const repository = manager ? manager.getRepository(ProvenanceRecord) : this.provenanceRepository;
    if (!input.artworkId && !input.artistProfileId) {
      throw new Error("Provenance record requires an artwork or artist profile subject.");
    }

    const previous = await repository.findOne({ where: input.artworkId ? { artworkId: input.artworkId } : { artistProfileId: input.artistProfileId as string }, order: { createdAt: "DESC" } });
    const createdAt = new Date();
    const eventData = input.eventData ?? {};
    const recordHash = this.hashRecord({
      artworkId: input.artworkId,
      artistProfileId: input.artistProfileId ?? null,
      eventType: input.eventType,
      eventData,
      previousRecordHash: previous?.recordHash ?? null,
      createdAt: createdAt.toISOString(),
    });

    const record = repository.create({
      artworkId: input.artworkId ?? null,
      artistProfileId: input.artistProfileId ?? null,
      eventType: input.eventType,
      actorUserId: input.actor?.id ?? null,
      actorRole: input.actor?.role ?? null,
      eventData,
      previousRecordHash: previous?.recordHash ?? null,
      recordHash,
      createdAt,
    });

    return repository.save(record);
  }

  hashRecord(value: Record<string, unknown>): string {
    return createHash("sha256").update(this.stableStringify(value)).digest("hex");
  }

  private stableStringify(value: unknown): string {
    if (Array.isArray(value)) {
      return `[${value.map((item) => this.stableStringify(item)).join(",")}]`;
    }

    if (value && typeof value === "object") {
      return `{${Object.keys(value as Record<string, unknown>)
        .sort()
        .map((key) => `${JSON.stringify(key)}:${this.stableStringify((value as Record<string, unknown>)[key])}`)
        .join(",")}}`;
    }

    return JSON.stringify(value);
  }
}
