import { CreateMarketplaceFoundation20260517000000 } from "../src/database/migrations/20260517000000-CreateMarketplaceFoundation";
import { createArtistFactory } from "../src/database/factories/artist.factory";
import { createArtworkFactory } from "../src/database/factories/artwork.factory";
import { createUserFactory } from "../src/database/factories/user.factory";
import { developmentSeeds, systemSeeds } from "../src/database/seeds/seed-registry";
import { marketplaceCategories } from "../src/database/seeds/system/categories.seed";
import { ArtistVerificationStatus } from "../src/modules/artists/enums/artist-verification-status.enum";
import { ArtworkStatus } from "../src/modules/artworks/enums/artwork-status.enum";
import { UserRole } from "../src/modules/users/enums/user-role.enum";

class CapturingQueryRunner {
  queries: string[] = [];

  async query(sql: string): Promise<void> {
    this.queries.push(sql);
  }
}

describe("marketplace database foundation", () => {
  it("defines the first marketplace migration with required tables, extensions, indexes, and constraints", async () => {
    const migration = new CreateMarketplaceFoundation20260517000000();
    const queryRunner = new CapturingQueryRunner();

    await migration.up(queryRunner as never);

    const sql = queryRunner.queries.join("\n");

    expect(sql).toContain('CREATE EXTENSION IF NOT EXISTS "uuid-ossp"');
    expect(sql).toContain('CREATE EXTENSION IF NOT EXISTS "vector"');

    for (const tableName of [
      "users",
      "artist_profiles",
      "artworks",
      "artwork_media",
      "artwork_categories",
      "artwork_category_map",
      "orders",
      "order_items",
      "admin_reviews",
      "audit_logs",
    ]) {
      expect(sql).toContain(`CREATE TABLE ${tableName}`);
    }

    expect(sql).toContain("CONSTRAINT chk_artworks_price_amount_positive CHECK (price_amount > 0)");
    expect(sql).toContain("CREATE UNIQUE INDEX uq_artwork_media_primary_per_artwork ON artwork_media(artwork_id) WHERE is_primary");
    expect(sql).toContain("CREATE CONSTRAINT TRIGGER trg_artworks_require_media");
    expect(sql).toContain("CREATE INDEX idx_audit_logs_entity ON audit_logs(entity_type, entity_id)");
  });

  it("keeps system and development seed ordering explicit", () => {
    expect(systemSeeds.map((seed) => seed.name)).toEqual(["system:artwork-categories"]);
    expect(developmentSeeds.map((seed) => seed.name)).toEqual(["development:demo-marketplace"]);
  });

  it("provides mandatory marketplace categories as system data", () => {
    expect(marketplaceCategories.map((category) => category.name)).toEqual([
      "Painting",
      "Sculpture",
      "Textile",
      "Mask",
      "Beadwork",
      "Pottery",
      "Photography",
      "Mixed Media",
    ]);
  });

  it("creates valid factory entities with override support", () => {
    expect(createUserFactory({ role: UserRole.Admin }).role).toBe(UserRole.Admin);
    expect(createArtistFactory({ verificationStatus: ArtistVerificationStatus.Verified }).verificationStatus).toBe(ArtistVerificationStatus.Verified);
    expect(createArtworkFactory({ status: ArtworkStatus.PendingReview, priceAmount: 12345 }).priceAmount).toBe(12345);
  });
});
