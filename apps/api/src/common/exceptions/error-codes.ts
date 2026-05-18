export const ErrorCodes = {
  InternalServerError: "INTERNAL_SERVER_ERROR",
  RequestFailed: "REQUEST_FAILED",
  ValidationFailed: "VALIDATION_FAILED",
  Unauthorized: "UNAUTHORIZED",
  Forbidden: "FORBIDDEN",
  NotFound: "NOT_FOUND",
  Conflict: "CONFLICT",
  ArtworkInvalidStatusTransition: "ARTWORK_INVALID_STATUS_TRANSITION",
  OrderInvalidStatusTransition: "ORDER_INVALID_STATUS_TRANSITION",
  PaymentInvalidStatusTransition: "PAYMENT_INVALID_STATUS_TRANSITION",
  ReviewInvalidStatusTransition: "REVIEW_INVALID_STATUS_TRANSITION",
  UserSuspended: "USER_SUSPENDED",
  ArtworkOwnerRequired: "ARTWORK_OWNER_REQUIRED",
  AdminRoleRequired: "ADMIN_ROLE_REQUIRED",
  ArtistRoleRequired: "ARTIST_ROLE_REQUIRED",
  BuyerCannotBuyOwnArtwork: "BUYER_CANNOT_BUY_OWN_ARTWORK",
} as const;

export type ErrorCode = (typeof ErrorCodes)[keyof typeof ErrorCodes];
