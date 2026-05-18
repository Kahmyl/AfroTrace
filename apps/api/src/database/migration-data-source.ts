import "reflect-metadata";
import { DataSource } from "typeorm";
import { IdempotencyRecord } from "../common/idempotency/idempotency-record.entity";
import { OutboxEvent } from "../common/events/outbox-event.entity";
import { AdminReview } from "../modules/admin/entities/admin-review.entity";
import { ArtistProfile } from "../modules/artists/entities/artist-profile.entity";
import { AuditLog } from "../modules/audit/entities/audit-log.entity";
import { ArtworkCategoryMap } from "../modules/artworks/entities/artwork-category-map.entity";
import { ArtworkCategory } from "../modules/artworks/entities/artwork-category.entity";
import { ArtworkMedia } from "../modules/artworks/entities/artwork-media.entity";
import { Artwork } from "../modules/artworks/entities/artwork.entity";
import { OrderItem } from "../modules/orders/entities/order-item.entity";
import { Order } from "../modules/orders/entities/order.entity";
import { User } from "../modules/users/entities/user.entity";
import { WalletNonce } from "../modules/wallets/entities/wallet-nonce.entity";
import { AiProcessingJob } from "../modules/ai/entities/ai-processing-job.entity";
import { ArtworkAiMetadata } from "../modules/ai/entities/artwork-ai-metadata.entity";
import { ArtworkImageEmbedding } from "../modules/ai/entities/artwork-image-embedding.entity";
import { ArtworkRecommendation } from "../modules/ai/entities/artwork-recommendation.entity";
import { ArtworkTextEmbedding } from "../modules/ai/entities/artwork-text-embedding.entity";
import { SearchQuery } from "../modules/ai/entities/search-query.entity";
import { ArtworkNft } from "../modules/blockchain/entities/artwork-nft.entity";
import { BlockchainEvent } from "../modules/blockchain/entities/blockchain-event.entity";
import { BlockchainTransaction } from "../modules/blockchain/entities/blockchain-transaction.entity";
import { IndexerCursor } from "../modules/blockchain/entities/indexer-cursor.entity";
import { MintIntent } from "../modules/blockchain/entities/mint-intent.entity";
import { ArtistVerification } from "../modules/verification/entities/artist-verification.entity";
import { ArtworkDuplicateCheck } from "../modules/verification/entities/artwork-duplicate-check.entity";
import { ArtworkImageHash } from "../modules/verification/entities/artwork-image-hash.entity";
import { ArtworkMetadataValidation } from "../modules/verification/entities/artwork-metadata-validation.entity";
import { ArtworkVerification } from "../modules/verification/entities/artwork-verification.entity";
import { ProvenanceRecord } from "../modules/verification/entities/provenance-record.entity";
import { VerificationReviewAction } from "../modules/verification/entities/verification-review-action.entity";
import { CreateMarketplaceFoundation20260517000000 } from "./migrations/20260517000000-CreateMarketplaceFoundation";
import { AddOutboxAndIdempotency20260517001000 } from "./migrations/20260517001000-AddOutboxAndIdempotency";
import { AddWalletNonces20260517002000 } from "./migrations/20260517002000-AddWalletNonces";
import { AddAiDiscovery20260517003000 } from "./migrations/20260517003000-AddAiDiscovery";
import { AddProvenanceVerification20260517004000 } from "./migrations/20260517004000-AddProvenanceVerification";
import { AddBlockchainFoundation20260517005000 } from "./migrations/20260517005000-AddBlockchainFoundation";

export function createMigrationDataSource(): DataSource {
  const databaseUrl = process.env.DATABASE_URL;

  if (!databaseUrl) {
    throw new Error("DATABASE_URL is required to run database migrations.");
  }

  return new DataSource({
    type: "postgres",
    url: databaseUrl,
    entities: [
      User,
      ArtistProfile,
      ArtworkCategory,
      Artwork,
      ArtworkMedia,
      ArtworkCategoryMap,
      Order,
      OrderItem,
      AdminReview,
      AuditLog,
      OutboxEvent,
      IdempotencyRecord,
      WalletNonce,
      ArtworkTextEmbedding,
      ArtworkImageEmbedding,
      ArtworkAiMetadata,
      ArtworkRecommendation,
      SearchQuery,
      AiProcessingJob,
      MintIntent,
      ArtworkNft,
      BlockchainTransaction,
      BlockchainEvent,
      IndexerCursor,
      ArtistVerification,
      ArtworkVerification,
      ArtworkMetadataValidation,
      ArtworkImageHash,
      ArtworkDuplicateCheck,
      ProvenanceRecord,
      VerificationReviewAction,
    ],
    migrations: [CreateMarketplaceFoundation20260517000000, AddOutboxAndIdempotency20260517001000, AddWalletNonces20260517002000, AddAiDiscovery20260517003000, AddProvenanceVerification20260517004000, AddBlockchainFoundation20260517005000],
    synchronize: false,
  });
}

export default createMigrationDataSource();
