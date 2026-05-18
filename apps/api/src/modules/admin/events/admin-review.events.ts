import { ReviewStatus } from "../enums/review-status.enum";
import { ReviewableType } from "../enums/reviewable-type.enum";

export const AdminReviewEvents = {
  Created: "admin.review_created",
  Reviewed: "admin.reviewed",
} as const;

export type AdminReviewEventName = (typeof AdminReviewEvents)[keyof typeof AdminReviewEvents];

export type AdminReviewedEvent = {
  reviewId: string;
  reviewableType: ReviewableType;
  reviewableId: string;
  reviewedBy: string;
  status: ReviewStatus;
  reason?: string;
  requestId?: string;
};

export type AdminReviewEventPayloads = {
  [AdminReviewEvents.Reviewed]: AdminReviewedEvent;
};
