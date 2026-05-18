export const ArtworkEvents = {
  Created: "artwork.created",
  MediaAdded: "artwork.media_added",
  SubmittedForReview: "artwork.submitted_for_review",
  Approved: "artwork.approved",
  Rejected: "artwork.rejected",
  Listed: "artwork.listed",
  Archived: "artwork.archived",
  Sold: "artwork.sold",
} as const;

export type ArtworkEventName = (typeof ArtworkEvents)[keyof typeof ArtworkEvents];

export type ArtworkCreatedEvent = {
  artworkId: string;
  artistId: string;
  actorId: string;
  requestId?: string;
};

export type ArtworkSubmittedForReviewEvent = ArtworkCreatedEvent;

export type ArtworkReviewedEvent = {
  artworkId: string;
  artistId: string;
  reviewedBy: string;
  reviewId: string;
  reason?: string;
  requestId?: string;
};

export type ArtworkListedEvent = {
  artworkId: string;
  artistId: string;
  actorId: string;
  listedAt: Date;
  requestId?: string;
};

export type ArtworkSoldEvent = {
  artworkId: string;
  artistId: string;
  orderId: string;
  buyerId: string;
  requestId?: string;
};

export type ArtworkEventPayloads = {
  [ArtworkEvents.Created]: ArtworkCreatedEvent;
  [ArtworkEvents.SubmittedForReview]: ArtworkSubmittedForReviewEvent;
  [ArtworkEvents.Approved]: ArtworkReviewedEvent;
  [ArtworkEvents.Rejected]: ArtworkReviewedEvent;
  [ArtworkEvents.Listed]: ArtworkListedEvent;
  [ArtworkEvents.Sold]: ArtworkSoldEvent;
};
