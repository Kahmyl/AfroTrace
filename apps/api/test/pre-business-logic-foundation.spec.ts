import { HttpStatus } from "@nestjs/common";
import { DomainException } from "../src/common/exceptions/domain.exception";
import { ErrorCodes } from "../src/common/exceptions/error-codes";
import { isAllowedReviewStatusTransition } from "../src/modules/admin/constants/review-status-transitions.constant";
import { ReviewStatus } from "../src/modules/admin/enums/review-status.enum";
import { AdminReviewPolicy } from "../src/modules/admin/policies/admin-review.policy";
import { isAllowedArtworkStatusTransition } from "../src/modules/artworks/constants/artwork-status-transitions.constant";
import { ArtworkStatus } from "../src/modules/artworks/enums/artwork-status.enum";
import { ArtworkPolicy } from "../src/modules/artworks/policies/artwork.policy";
import { isAllowedOrderStatusTransition } from "../src/modules/orders/constants/order-status-transitions.constant";
import { isAllowedPaymentStatusTransition } from "../src/modules/orders/constants/payment-status-transitions.constant";
import { OrderStatus } from "../src/modules/orders/enums/order-status.enum";
import { PaymentStatus } from "../src/modules/orders/enums/payment-status.enum";
import { OrderPolicy } from "../src/modules/orders/policies/order.policy";
import { UserRole } from "../src/modules/users/enums/user-role.enum";
import { UserStatus } from "../src/modules/users/enums/user-status.enum";

describe("pre-business-logic foundation", () => {
  it("enforces artwork lifecycle transitions", () => {
    expect(isAllowedArtworkStatusTransition(ArtworkStatus.Draft, ArtworkStatus.PendingReview)).toBe(true);
    expect(isAllowedArtworkStatusTransition(ArtworkStatus.Rejected, ArtworkStatus.Draft)).toBe(true);
    expect(isAllowedArtworkStatusTransition(ArtworkStatus.Sold, ArtworkStatus.Draft)).toBe(false);
    expect(isAllowedArtworkStatusTransition(ArtworkStatus.Rejected, ArtworkStatus.Listed)).toBe(false);
  });

  it("enforces order, payment, and admin review lifecycle transitions", () => {
    expect(isAllowedOrderStatusTransition(OrderStatus.Pending, OrderStatus.Confirmed)).toBe(true);
    expect(isAllowedOrderStatusTransition(OrderStatus.Completed, OrderStatus.Pending)).toBe(false);
    expect(isAllowedPaymentStatusTransition(PaymentStatus.PaymentPending, PaymentStatus.Paid)).toBe(true);
    expect(isAllowedPaymentStatusTransition(PaymentStatus.Refunded, PaymentStatus.Paid)).toBe(false);
    expect(isAllowedReviewStatusTransition(ReviewStatus.Pending, ReviewStatus.Approved)).toBe(true);
    expect(isAllowedReviewStatusTransition(ReviewStatus.Approved, ReviewStatus.Pending)).toBe(false);
  });

  it("defines stable domain exception response metadata", () => {
    const exception = new DomainException({
      code: ErrorCodes.ArtworkInvalidStatusTransition,
      message: "Artwork cannot move from sold to draft",
      status: HttpStatus.CONFLICT,
    });

    expect(exception.getStatus()).toBe(HttpStatus.CONFLICT);
    expect(exception.getResponse()).toMatchObject({
      code: ErrorCodes.ArtworkInvalidStatusTransition,
      message: "Artwork cannot move from sold to draft",
    });
  });

  it("keeps marketplace authorization in policy contracts", () => {
    const activeArtist = {
      id: "user_artist",
      role: UserRole.Artist,
      status: UserStatus.Active,
      artistProfileId: "artist_1",
    };
    const activeAdmin = { id: "user_admin", role: UserRole.Admin, status: UserStatus.Active };
    const activeBuyer = { id: "user_buyer", role: UserRole.Buyer, status: UserStatus.Active };
    const suspendedBuyer = { id: "user_buyer", role: UserRole.Buyer, status: UserStatus.Suspended };

    expect(ArtworkPolicy.canCreate(activeArtist)).toBe(true);
    expect(ArtworkPolicy.canEdit(activeArtist, { artistId: "artist_1", status: ArtworkStatus.Draft })).toBe(true);
    expect(ArtworkPolicy.canEdit(activeArtist, { artistId: "artist_1", status: ArtworkStatus.Listed })).toBe(false);
    expect(ArtworkPolicy.canReview(activeAdmin)).toBe(true);
    expect(AdminReviewPolicy.canReview(activeAdmin)).toBe(true);
    expect(OrderPolicy.canCreate(activeBuyer, { artistId: "artist_1" })).toBe(true);
    expect(OrderPolicy.canCreate({ ...activeBuyer, artistProfileId: "artist_1" }, { artistId: "artist_1" })).toBe(false);
    expect(OrderPolicy.canCreate(suspendedBuyer, { artistId: "artist_1" })).toBe(false);
  });
});
