import { BullModule } from "@nestjs/bullmq";
import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { Artwork } from "../artworks/entities/artwork.entity";
import { AuditModule } from "../audit/audit.module";
import { User } from "../users/entities/user.entity";
import { ArtworkNft } from "./entities/artwork-nft.entity";
import { BlockchainEvent } from "./entities/blockchain-event.entity";
import { BlockchainTransaction } from "./entities/blockchain-transaction.entity";
import { IndexerCursor } from "./entities/indexer-cursor.entity";
import { MintIntent } from "./entities/mint-intent.entity";
import { BlockchainController } from "./controllers/blockchain.controller";
import { BlockchainConfigService } from "./services/blockchain-config.service";
import { BlockchainService } from "./services/blockchain.service";
import { MetadataAnchorService } from "./services/metadata-anchor.service";

@Module({
  imports: [TypeOrmModule.forFeature([Artwork, User, MintIntent, ArtworkNft, BlockchainTransaction, BlockchainEvent, IndexerCursor]), BullModule.registerQueue({ name: "blockchain" }), AuditModule],
  controllers: [BlockchainController],
  providers: [BlockchainService, BlockchainConfigService, MetadataAnchorService],
  exports: [BlockchainService, BlockchainConfigService, MetadataAnchorService, TypeOrmModule],
})
export class BlockchainModule {}
