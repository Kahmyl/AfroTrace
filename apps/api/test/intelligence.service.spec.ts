import { ForbiddenException } from "@nestjs/common";
import { IntelligenceService } from "../src/modules/intelligence/services/intelligence.service";
import { UserRole } from "../src/modules/users/enums/user-role.enum";
import { UserStatus } from "../src/modules/users/enums/user-status.enum";

function repository<T>(overrides: Partial<Record<keyof T | "findOne" | "find" | "count" | "save" | "create" | "createQueryBuilder", unknown>> = {}) {
  return {
    findOne: jest.fn(),
    find: jest.fn(),
    count: jest.fn().mockResolvedValue(0),
    save: jest.fn(),
    create: jest.fn((value) => value),
    createQueryBuilder: jest.fn(),
    ...overrides,
  };
}

function createService(overrides: { artwork?: unknown; pricing?: unknown; artist?: unknown } = {}) {
  const dataSource = { transaction: jest.fn(), query: jest.fn() };
  const artistRepository = repository(overrides.artist as never);
  const artworkRepository = repository(overrides.artwork as never);
  const pricingRepository = repository(overrides.pricing as never);
  const demandRepository = repository();
  const performanceRepository = repository();
  const behaviorRepository = repository();
  const anomalyRepository = repository();
  const runRepository = repository();

  return new IntelligenceService(
    dataSource as never,
    artistRepository as never,
    artworkRepository as never,
    pricingRepository as never,
    demandRepository as never,
    performanceRepository as never,
    behaviorRepository as never,
    anomalyRepository as never,
    runRepository as never,
  );
}

describe("IntelligenceService", () => {
  it("returns low-confidence pricing fallback when no derived signal exists", async () => {
    const service = createService({
      artwork: {
        findOne: jest.fn().mockResolvedValue({
          id: "artwork_1",
          priceAmount: 10000,
          priceCurrency: "USD",
          artist: { userId: "artist_user_1" },
        }),
      },
      pricing: { findOne: jest.fn().mockResolvedValue(null) },
    });

    const result = await service.getPricingSuggestion(
      { id: "artist_user_1", role: UserRole.Artist, status: UserStatus.Active } as never,
      "artwork_1",
    );

    expect(result).toMatchObject({
      artworkId: "artwork_1",
      suggestedMinAmount: 9000,
      suggestedMaxAmount: 11000,
      confidence: "low",
    });
    expect(result.reasonCodes).toContain("insufficient_market_activity");
  });

  it("blocks non-owner artists from artwork pricing suggestions", async () => {
    const service = createService({
      artwork: {
        findOne: jest.fn().mockResolvedValue({
          id: "artwork_1",
          priceAmount: 10000,
          priceCurrency: "USD",
          artist: { userId: "artist_user_1" },
        }),
      },
    });

    await expect(
      service.getPricingSuggestion(
        { id: "artist_user_2", role: UserRole.Artist, status: UserStatus.Active } as never,
        "artwork_1",
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it("requires admin role for manual refresh", async () => {
    const service = createService();

    await expect(
      service.refresh({ id: "buyer_1", role: UserRole.Buyer, status: UserStatus.Active } as never),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
