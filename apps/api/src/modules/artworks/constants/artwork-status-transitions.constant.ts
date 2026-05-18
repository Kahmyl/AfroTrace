import { ArtworkStatus } from "../enums/artwork-status.enum";

export const ARTWORK_STATUS_TRANSITIONS = {
  [ArtworkStatus.Draft]: [ArtworkStatus.PendingReview],
  [ArtworkStatus.PendingReview]: [ArtworkStatus.Approved, ArtworkStatus.Rejected],
  [ArtworkStatus.Approved]: [ArtworkStatus.Listed, ArtworkStatus.Archived],
  [ArtworkStatus.Listed]: [ArtworkStatus.Sold, ArtworkStatus.Archived],
  [ArtworkStatus.Rejected]: [ArtworkStatus.Draft],
  [ArtworkStatus.Sold]: [],
  [ArtworkStatus.Archived]: [],
} as const satisfies Record<ArtworkStatus, readonly ArtworkStatus[]>;

export function isAllowedArtworkStatusTransition(from: ArtworkStatus, to: ArtworkStatus): boolean {
  return (ARTWORK_STATUS_TRANSITIONS[from] as readonly ArtworkStatus[]).includes(to);
}
