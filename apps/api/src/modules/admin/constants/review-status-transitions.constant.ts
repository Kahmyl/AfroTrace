import { ReviewStatus } from "../enums/review-status.enum";

export const REVIEW_STATUS_TRANSITIONS = {
  [ReviewStatus.Pending]: [ReviewStatus.Approved, ReviewStatus.Rejected, ReviewStatus.NeedsChanges],
  [ReviewStatus.NeedsChanges]: [ReviewStatus.Pending, ReviewStatus.Approved, ReviewStatus.Rejected],
  [ReviewStatus.Approved]: [],
  [ReviewStatus.Rejected]: [],
} as const satisfies Record<ReviewStatus, readonly ReviewStatus[]>;

export function isAllowedReviewStatusTransition(from: ReviewStatus, to: ReviewStatus): boolean {
  return (REVIEW_STATUS_TRANSITIONS[from] as readonly ReviewStatus[]).includes(to);
}
