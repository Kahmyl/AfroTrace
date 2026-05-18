import "reflect-metadata";
import { DataSource } from "typeorm";
import { IdempotencyRecord } from "../../common/idempotency/idempotency-record.entity";
import { OutboxEvent } from "../../common/events/outbox-event.entity";
import { AdminReview } from "../../modules/admin/entities/admin-review.entity";
import { ArtistProfile } from "../../modules/artists/entities/artist-profile.entity";
import { AuditLog } from "../../modules/audit/entities/audit-log.entity";
import { ArtworkCategoryMap } from "../../modules/artworks/entities/artwork-category-map.entity";
import { ArtworkCategory } from "../../modules/artworks/entities/artwork-category.entity";
import { ArtworkMedia } from "../../modules/artworks/entities/artwork-media.entity";
import { Artwork } from "../../modules/artworks/entities/artwork.entity";
import { OrderItem } from "../../modules/orders/entities/order-item.entity";
import { Order } from "../../modules/orders/entities/order.entity";
import { User } from "../../modules/users/entities/user.entity";
import { WalletNonce } from "../../modules/wallets/entities/wallet-nonce.entity";
import { ArtistVerification } from "../../modules/verification/entities/artist-verification.entity";
import { ArtworkDuplicateCheck } from "../../modules/verification/entities/artwork-duplicate-check.entity";
import { ArtworkImageHash } from "../../modules/verification/entities/artwork-image-hash.entity";
import { ArtworkMetadataValidation } from "../../modules/verification/entities/artwork-metadata-validation.entity";
import { ArtworkVerification } from "../../modules/verification/entities/artwork-verification.entity";
import { ProvenanceRecord } from "../../modules/verification/entities/provenance-record.entity";
import { VerificationReviewAction } from "../../modules/verification/entities/verification-review-action.entity";

export function createSeedDataSource(): DataSource {
  const databaseUrl = process.env.DATABASE_URL;

  if (!databaseUrl) {
    throw new Error("DATABASE_URL is required to run database seeds.");
  }

  return new DataSource({
    type: "postgres",
    url: databaseUrl,
    entities: [User, ArtistProfile, ArtworkCategory, Artwork, ArtworkMedia, ArtworkCategoryMap, Order, OrderItem, AdminReview, AuditLog, OutboxEvent, IdempotencyRecord, WalletNonce, ArtistVerification, ArtworkVerification, ArtworkMetadataValidation, ArtworkImageHash, ArtworkDuplicateCheck, ProvenanceRecord, VerificationReviewAction],
    synchronize: false,
  });
}
