import { ConflictException, ForbiddenException } from "@nestjs/common";
import { CreateArtistProfileService } from "../src/modules/artists/services/create-artist-profile.service";
import { ArtworkStatus } from "../src/modules/artworks/enums/artwork-status.enum";
import { CreateOrderService } from "../src/modules/orders/services/create-order.service";
import { SubmitArtworkForReviewService } from "../src/modules/artworks/services/submit-artwork-for-review.service";
import { UserRole } from "../src/modules/users/enums/user-role.enum";
import { UserStatus } from "../src/modules/users/enums/user-status.enum";

const auditLogService = { write: jest.fn().mockResolvedValue(undefined) };
const eventDispatcher = { queue: jest.fn().mockResolvedValue(undefined) };

describe("marketplace business workflows", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("blocks non-artist users from creating artist profiles", async () => {
    const service = new CreateArtistProfileService(
      { findByUserId: jest.fn(), create: jest.fn(), save: jest.fn() } as never,
      auditLogService as never,
      eventDispatcher as never,
    );

    await expect(
      service.execute(
        { id: "buyer_1", role: UserRole.Buyer, status: UserStatus.Active } as never,
        { displayName: "Buyer Artist" },
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it("blocks duplicate artist profiles for the same user", async () => {
    const service = new CreateArtistProfileService(
      { findByUserId: jest.fn().mockResolvedValue({ id: "profile_1" }), create: jest.fn(), save: jest.fn() } as never,
      auditLogService as never,
      eventDispatcher as never,
    );

    await expect(
      service.execute(
        { id: "artist_user_1", role: UserRole.Artist, status: UserStatus.Active } as never,
        { displayName: "Artist" },
      ),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it("requires media before artwork review submission", async () => {
    const transactionManager = {
      runInTransaction: jest.fn((callback) => callback({})),
    };
    const service = new SubmitArtworkForReviewService(
      {
        findForUpdate: jest.fn().mockResolvedValue({ id: "artwork_1", artistId: "artist_1", status: ArtworkStatus.Draft }),
        save: jest.fn(),
      } as never,
      { existsForArtwork: jest.fn().mockResolvedValue(false) } as never,
      {
        requireVerifiedArtist: jest.fn().mockResolvedValue("artist_1"),
        requireFound: jest.fn((artwork) => artwork),
        requireEditable: jest.fn(),
        requireMedia: jest.fn((hasMedia) => {
          if (!hasMedia) throw new Error("media required");
        }),
        requireTransition: jest.fn(),
      } as never,
      transactionManager as never,
      auditLogService as never,
      eventDispatcher as never,
    );

    await expect(service.execute({ id: "user_1" } as never, "artwork_1")).rejects.toThrow("media required");
  });

  it("blocks duplicate artwork purchase reservations", async () => {
    const listingQueryBuilder = {
      leftJoinAndSelect: jest.fn().mockReturnThis(),
      innerJoinAndSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      setLock: jest.fn().mockReturnThis(),
      getOne: jest.fn().mockResolvedValue({ id: "listing_1", artworkId: "artwork_1", sellerUserId: "seller_1", status: "reserved", priceAmount: 1000, priceCurrency: "USD", artwork: { id: "artwork_1", artistId: "artist_1" } }),
    };
    const transactionManager = {
      runInTransaction: jest.fn((callback) =>
        callback({
          getRepository: jest.fn(() => ({
            createQueryBuilder: jest.fn(() => listingQueryBuilder),
          })),
        }),
      ),
    };
    const service = new CreateOrderService(
      { create: jest.fn(), save: jest.fn() } as never,
      { save: jest.fn(), create: jest.fn() } as never,
      transactionManager as never,
      { getCompleted: jest.fn().mockResolvedValue(null), begin: jest.fn(), complete: jest.fn() } as never,
      auditLogService as never,
      eventDispatcher as never,
    );

    await expect(
      service.execute(
        { id: "buyer_1", role: UserRole.Buyer, status: UserStatus.Active } as never,
        { listingIds: ["listing_1"], currency: "USD" },
      ),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});
