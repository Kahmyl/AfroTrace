import { scryptSync } from "node:crypto";
import { DataSource } from "typeorm";
import { ReviewStatus } from "../../../modules/admin/enums/review-status.enum";
import { ReviewableType } from "../../../modules/admin/enums/reviewable-type.enum";
import { ArtistVerificationStatus } from "../../../modules/artists/enums/artist-verification-status.enum";
import { AuditAction } from "../../../modules/audit/enums/audit-action.enum";
import { ArtworkStatus } from "../../../modules/artworks/enums/artwork-status.enum";
import { ArtworkVisibility } from "../../../modules/artworks/enums/artwork-visibility.enum";
import { OrderStatus } from "../../../modules/orders/enums/order-status.enum";
import { PaymentStatus } from "../../../modules/orders/enums/payment-status.enum";
import { UserRole } from "../../../modules/users/enums/user-role.enum";
import { UserStatus } from "../../../modules/users/enums/user-status.enum";

const ids = {
  adminUser: "11111111-1111-4111-8111-111111111111",
  buyerUser: "22222222-2222-4222-8222-222222222222",
  verifiedArtistUser: "33333333-3333-4333-8333-333333333333",
  pendingArtistUser: "44444444-4444-4444-8444-444444444444",
  verifiedArtistProfile: "55555555-5555-4555-8555-555555555555",
  pendingArtistProfile: "66666666-6666-4666-8666-666666666666",
  draftArtwork: "77777777-7777-4777-8777-777777777771",
  pendingArtwork: "77777777-7777-4777-8777-777777777772",
  approvedArtwork: "77777777-7777-4777-8777-777777777773",
  listedArtwork: "77777777-7777-4777-8777-777777777774",
  soldArtwork: "77777777-7777-4777-8777-777777777775",
  rejectedArtwork: "77777777-7777-4777-8777-777777777776",
  order: "88888888-8888-4888-8888-888888888888",
  orderItem: "99999999-9999-4999-8999-999999999999",
  approvedReview: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1",
  rejectedReview: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2",
  pendingArtistReview: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3",
} as const;

const demoPassword = "AfroTraceDemo123!";
const demoPasswordSalt = "afrotrace-development-seed";
const demoPasswordHash = `scrypt:${demoPasswordSalt}:${scryptSync(demoPassword, demoPasswordSalt, 64).toString("hex")}`;

const demoArtists = [
  {
    userId: "33333333-3333-4333-8333-333333333333",
    profileId: "55555555-5555-4555-8555-555555555555",
    firstName: "Ama",
    lastName: "Mensah",
    email: "artist@afrotrace.local",
    displayName: "Ama Mensah Studio",
    bio: "Contemporary textile and mixed-media artist documenting Akan heritage.",
    country: "Ghana",
    region: "Ashanti",
    specialty: "Textile and mixed media",
    walletAddress: "0x00000000000000000000000000000000000000a1",
  },
  {
    userId: "44444444-4444-4444-8444-444444444444",
    profileId: "66666666-6666-4666-8666-666666666666",
    firstName: "Tunde",
    lastName: "Okafor",
    email: "pending.artist@afrotrace.local",
    displayName: "Tunde Okafor",
    bio: "Yoruba sculptor working across carved forms and contemporary installation.",
    country: "Nigeria",
    region: "Lagos",
    specialty: "Sculpture and masks",
    walletAddress: "0x00000000000000000000000000000000000000a2",
  },
  {
    userId: "33333333-3333-4333-8333-333333333334",
    profileId: "55555555-5555-4555-8555-555555555556",
    firstName: "Awa",
    lastName: "Diop",
    email: "awa@afrotrace.local",
    displayName: "Awa Diop Atelier",
    bio: "Dakar-based photographer preserving market, family, and street archives.",
    country: "Senegal",
    region: "Dakar",
    specialty: "Photography",
    walletAddress: "0x00000000000000000000000000000000000000a3",
  },
  {
    userId: "33333333-3333-4333-8333-333333333335",
    profileId: "55555555-5555-4555-8555-555555555557",
    firstName: "Zanele",
    lastName: "Mokoena",
    email: "zanele@afrotrace.local",
    displayName: "Zanele Mokoena",
    bio: "Johannesburg artist combining beadwork, portraiture, and archival fragments.",
    country: "South Africa",
    region: "Gauteng",
    specialty: "Mixed media",
    walletAddress: "0x00000000000000000000000000000000000000a4",
  },
  {
    userId: "33333333-3333-4333-8333-333333333336",
    profileId: "55555555-5555-4555-8555-555555555558",
    firstName: "Nia",
    lastName: "Kamau",
    email: "nia@afrotrace.local",
    displayName: "Nia Kamau Studio",
    bio: "Nairobi ceramicist and painter exploring coastal memory and ritual objects.",
    country: "Kenya",
    region: "Nairobi",
    specialty: "Painting and ceramics",
    walletAddress: "0x00000000000000000000000000000000000000a5",
  },
  {
    userId: "33333333-3333-4333-8333-333333333337",
    profileId: "55555555-5555-4555-8555-555555555559",
    firstName: "Mariam",
    lastName: "Traore",
    email: "mariam@afrotrace.local",
    displayName: "Mariam Traore",
    bio: "Bamako textile artist mapping oral histories into indigo and woven panels.",
    country: "Mali",
    region: "Bamako",
    specialty: "Textile",
    walletAddress: "0x00000000000000000000000000000000000000a6",
  },
] as const;

const artworkTitleBank = [
  "Kente Memory",
  "Ancestral Loom",
  "Golden Stool Reflection",
  "Market Day Portrait",
  "Guardian Form",
  "Indigo Study",
  "River Shrine Panel",
  "Palm Wine Gathering",
  "Lagos Night Masquerade",
  "Dakar Courtyard",
  "Beaded Archive",
  "Coastal Vessel",
  "Savanna Rhythm",
  "Bamako Blue Field",
  "Ife Bronze Echo",
  "Ashanti Gold Pattern",
  "Wolof Street Study",
  "Nairobi Clay Memory",
  "Johannesburg Window",
  "Yoruba Festival Mask",
  "Baobab Textile Map",
  "Ceremonial Thread",
  "Family Compound Study",
  "Rain Season Figure",
  "Oral History Cloth",
  "Trade Route Composition",
  "Salt Road Portrait",
  "Harvest Drum Study",
  "Cobalt Shrine Door",
  "Festival Procession",
  "Archive of Hands",
  "Mother Tongue Panel",
  "Courtyard Geometry",
  "Copper Dust Figure",
  "Lagoon Market Study",
  "Sankofa Reflection",
  "Clay Vessel Pair",
  "Indigo Market Lines",
  "Masquerade Fragment",
  "Memory Ledger",
  "Loom Song",
  "Bronze River Head",
  "Palm Fiber Study",
  "Dye Vat Morning",
  "Gathering at Dusk",
  "Provenance Cloth",
  "Ancestor Ledger",
  "Threshold Mask",
] as const;

function demoArtworkId(index: number) {
  return `77777777-7777-4777-8777-${String(index + 1).padStart(12, "0")}`;
}

function demoMediaId(index: number) {
  return `bbbbbbbb-bbbb-4bbb-8bbb-${String(index + 1).padStart(12, "0")}`;
}

function demoArtworkPublicId(index: number) {
  return `afrotrace/development/seed-artworks/seed-${String(index + 1).padStart(2, "0")}`;
}

function demoArtworkImage(index: number) {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const path = cloudName
    ? `https://res.cloudinary.com/${cloudName}/image/upload/${demoArtworkPublicId(index)}.svg`
    : `/demo-artwork/seed-${String(index + 1).padStart(2, "0")}.svg`;

  return {
    secureUrl: path,
    thumbnailUrl: path,
  };
}

const categories = ["textile", "mask", "photography", "mixed-media", "painting", "sculpture"] as const;
const cultures = ["Akan", "Yoruba", "Wolof", "Zulu", "Swahili", "Bambara"] as const;
const materials = ["Natural dye, cotton", "Wood, pigment", "Archival pigment print", "Beadwork, paper, acrylic", "Clay, oxide, linen", "Bronze, patina"] as const;

const artworks = artworkTitleBank.map((title, index) => {
  const artist = demoArtists[index % demoArtists.length];
  const status =
    index === 0
      ? ArtworkStatus.Listed
      : index === 1
        ? ArtworkStatus.PendingReview
        : index === 2
          ? ArtworkStatus.Approved
          : index === 3
            ? ArtworkStatus.Sold
            : index === 4
              ? ArtworkStatus.Rejected
              : ArtworkStatus.Listed;
  const visibility = status === ArtworkStatus.Listed || status === ArtworkStatus.Sold ? ArtworkVisibility.Public : status === ArtworkStatus.Approved ? ArtworkVisibility.Hidden : ArtworkVisibility.Private;

  return {
    id: demoArtworkId(index),
    title,
    description: `Curated ${cultures[index % cultures.length]} artwork from ${artist.region}, connected to ${artist.displayName}.`,
    status,
    visibility,
    priceAmount: 75000 + index * 8500,
    categorySlug: categories[index % categories.length],
    artistProfileId: artist.profileId,
    originCountry: artist.country,
    originRegion: artist.region,
    culture: cultures[index % cultures.length],
    materials: materials[index % materials.length],
    yearCreated: 2020 + (index % 7),
    image: demoArtworkImage(index),
  };
});

export async function seedDemoMarketplace(dataSource: DataSource): Promise<void> {
  await dataSource.transaction(async (manager) => {
    const legacyArtworkIds = [ids.draftArtwork, ids.pendingArtwork, ids.approvedArtwork, ids.listedArtwork, ids.soldArtwork, ids.rejectedArtwork];
    await manager.query(`DELETE FROM order_items WHERE artwork_id = ANY($1::uuid[])`, [legacyArtworkIds]);
    await manager.query(`DELETE FROM admin_reviews WHERE reviewable_id = ANY($1::uuid[])`, [legacyArtworkIds]);
    await manager.query(`DELETE FROM artwork_category_map WHERE artwork_id = ANY($1::uuid[])`, [legacyArtworkIds]);
    await manager.query(`DELETE FROM artwork_media WHERE artwork_id = ANY($1::uuid[])`, [legacyArtworkIds]);
    await manager.query(`DELETE FROM artworks WHERE id = ANY($1::uuid[])`, [legacyArtworkIds]);

    await manager
      .createQueryBuilder()
      .insert()
      .into("users")
      .values([
        {
          id: ids.adminUser,
          firstName: "AfroTrace",
          lastName: "Admin",
          email: "admin@afrotrace.local",
          passwordHash: demoPasswordHash,
          role: UserRole.Admin,
          walletAddress: null,
          emailVerifiedAt: () => "now()",
          status: UserStatus.Active,
        },
        {
          id: ids.buyerUser,
          firstName: "Demo",
          lastName: "Buyer",
          email: "buyer@afrotrace.local",
          passwordHash: demoPasswordHash,
          role: UserRole.Buyer,
          walletAddress: "0x00000000000000000000000000000000000000b1",
          emailVerifiedAt: () => "now()",
          status: UserStatus.Active,
        },
        ...demoArtists.map((artist) => ({
          id: artist.userId,
          firstName: artist.firstName,
          lastName: artist.lastName,
          email: artist.email,
          passwordHash: demoPasswordHash,
          role: UserRole.Artist,
          walletAddress: artist.walletAddress,
          emailVerifiedAt: () => "now()",
          status: UserStatus.Active,
        })),
      ])
      .orUpdate(["first_name", "last_name", "password_hash", "role", "wallet_address", "email_verified_at", "status"], ["email"])
      .execute();

    await manager
      .createQueryBuilder()
      .insert()
      .into("artist_profiles")
      .values(
        demoArtists.map((artist) => ({
          id: artist.profileId,
          userId: artist.userId,
          displayName: artist.displayName,
          bio: artist.bio,
          country: artist.country,
          region: artist.region,
          specialty: artist.specialty,
          verificationStatus: ArtistVerificationStatus.Verified,
          verifiedAt: () => "now()",
        })),
      )
      .orUpdate(["display_name", "bio", "country", "region", "specialty", "verification_status", "verified_at"], ["user_id"])
      .execute();

    await manager
      .createQueryBuilder()
      .insert()
      .into("artworks")
      .values(
        artworks.map((artwork) => ({
          id: artwork.id,
          artistId: artwork.artistProfileId,
          title: artwork.title,
          description: artwork.description,
          story: "Seeded marketplace sample for local development.",
          priceAmount: artwork.priceAmount,
          priceCurrency: "USD",
          status: ArtworkStatus.Draft,
          originCountry: artwork.originCountry,
          originRegion: artwork.originRegion,
          culture: artwork.culture,
          materials: artwork.materials,
          yearCreated: artwork.yearCreated,
          isOriginal: true,
          visibility: artwork.visibility,
        })),
      )
      .orUpdate(
        [
          "artist_id",
          "title",
          "description",
          "story",
          "price_amount",
          "price_currency",
          "origin_country",
          "origin_region",
          "culture",
          "materials",
          "year_created",
          "is_original",
          "visibility",
        ],
        ["id"],
      )
      .execute();

    await manager
      .createQueryBuilder()
      .insert()
      .into("artwork_media")
      .values(
        artworks.map((artwork, index) => ({
          id: demoMediaId(index),
          artworkId: artwork.id,
          cloudinaryPublicId: demoArtworkPublicId(index),
          secureUrl: artwork.image.secureUrl,
          thumbnailUrl: artwork.image.thumbnailUrl,
          format: "svg",
          width: 1600,
          height: 1200,
          resourceType: "image",
          position: 0,
          isPrimary: true,
        })),
      )
      .orUpdate(
        ["cloudinary_public_id", "secure_url", "thumbnail_url", "format", "width", "height", "resource_type", "position", "is_primary"],
        ["id"],
      )
      .execute();

    for (const artwork of artworks) {
      await manager.query(`UPDATE artworks SET status = $1, updated_at = now() WHERE id = $2`, [artwork.status, artwork.id]);
      await manager.query(
        `
          INSERT INTO artwork_category_map (artwork_id, category_id)
          SELECT $1, id FROM artwork_categories WHERE slug = $2
          ON CONFLICT (artwork_id, category_id) DO NOTHING
        `,
        [artwork.id, artwork.categorySlug],
      );
    }

    const pendingArtwork = artworks.find((artwork) => artwork.status === ArtworkStatus.PendingReview) ?? artworks[1];
    const approvedArtwork = artworks.find((artwork) => artwork.status === ArtworkStatus.Approved) ?? artworks[2];
    const soldArtwork = artworks.find((artwork) => artwork.status === ArtworkStatus.Sold) ?? artworks[3];
    const rejectedArtwork = artworks.find((artwork) => artwork.status === ArtworkStatus.Rejected) ?? artworks[4];

    await manager
      .createQueryBuilder()
      .insert()
      .into("orders")
      .values({
        id: ids.order,
        buyerId: ids.buyerUser,
        orderNumber: "DEMO-ORDER-0001",
        status: OrderStatus.Completed,
        subtotalAmount: soldArtwork.priceAmount,
        platformFeeAmount: Math.round(soldArtwork.priceAmount * 0.1),
        totalAmount: soldArtwork.priceAmount + Math.round(soldArtwork.priceAmount * 0.1),
        currency: "USD",
        paymentStatus: PaymentStatus.Paid,
      })
      .orUpdate(["buyer_id", "status", "subtotal_amount", "platform_fee_amount", "total_amount", "currency", "payment_status"], ["order_number"])
      .execute();

    await manager
      .createQueryBuilder()
      .insert()
      .into("order_items")
      .values({
        id: ids.orderItem,
        orderId: ids.order,
        artworkId: soldArtwork.id,
        artistId: soldArtwork.artistProfileId,
        unitPriceAmount: soldArtwork.priceAmount,
        currency: "USD",
      })
      .orUpdate(["order_id", "artwork_id", "artist_id", "unit_price_amount", "currency"], ["id"])
      .execute();

    await manager
      .createQueryBuilder()
      .insert()
      .into("admin_reviews")
      .values([
        {
          id: ids.approvedReview,
          reviewableType: ReviewableType.Artwork,
          reviewableId: approvedArtwork.id,
          reviewedBy: ids.adminUser,
          status: ReviewStatus.Approved,
          reason: "Meets marketplace provenance and quality requirements.",
          notes: { checklist: ["media_present", "artist_verified", "metadata_complete"] },
        },
        {
          id: ids.rejectedReview,
          reviewableType: ReviewableType.Artwork,
          reviewableId: rejectedArtwork.id,
          reviewedBy: ids.adminUser,
          status: ReviewStatus.Rejected,
          reason: "Needs stronger origin documentation before approval.",
          notes: { missing: ["provenance_statement"] },
        },
        {
          id: ids.pendingArtistReview,
          reviewableType: ReviewableType.Artwork,
          reviewableId: pendingArtwork.id,
          reviewedBy: ids.adminUser,
          status: ReviewStatus.Pending,
          reason: null,
          notes: { queue: "artwork_review" },
        },
      ])
      .orUpdate(["reviewable_type", "reviewable_id", "reviewed_by", "status", "reason", "notes"], ["id"])
      .execute();

    await manager
      .createQueryBuilder()
      .insert()
      .into("audit_logs")
      .values([
        {
          id: "cccccccc-cccc-4ccc-8ccc-ccccccccccc1",
          actorId: ids.verifiedArtistUser,
          action: AuditAction.ArtworkCreated,
          entityType: "artwork",
          entityId: artworks[0].id,
          metadata: { source: "development_seed" },
          requestId: "seed-development-marketplace",
        },
        {
          id: "cccccccc-cccc-4ccc-8ccc-ccccccccccc2",
          actorId: ids.adminUser,
          action: AuditAction.AdminReviewed,
          entityType: "admin_review",
          entityId: ids.approvedReview,
          metadata: { status: ReviewStatus.Approved },
          requestId: "seed-development-marketplace",
        },
        {
          id: "cccccccc-cccc-4ccc-8ccc-ccccccccccc3",
          actorId: ids.buyerUser,
          action: AuditAction.OrderCompleted,
          entityType: "order",
          entityId: ids.order,
          metadata: { orderNumber: "DEMO-ORDER-0001" },
          requestId: "seed-development-marketplace",
        },
      ])
      .orUpdate(["actor_id", "action", "entity_type", "entity_id", "metadata", "request_id"], ["id"])
      .execute();
  });
}
