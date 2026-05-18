import { Artwork } from "../entities/artwork.entity";
import { ArtworkStatus } from "../enums/artwork-status.enum";
import { UserRole } from "../../users/enums/user-role.enum";
import { UserStatus } from "../../users/enums/user-status.enum";

export type ArtworkPolicyActor = {
  id: string;
  role: UserRole;
  status: UserStatus;
  artistProfileId?: string;
};

export class ArtworkPolicy {
  static canCreate(actor: ArtworkPolicyActor): boolean {
    return actor.role === UserRole.Artist && actor.status !== UserStatus.Suspended;
  }

  static canEdit(actor: ArtworkPolicyActor, artwork: Pick<Artwork, "artistId" | "status">): boolean {
    return (
      actor.role === UserRole.Artist &&
      actor.status !== UserStatus.Suspended &&
      actor.artistProfileId === artwork.artistId &&
      [ArtworkStatus.Draft, ArtworkStatus.Rejected].includes(artwork.status)
    );
  }

  static canReview(actor: ArtworkPolicyActor): boolean {
    return actor.role === UserRole.Admin && actor.status !== UserStatus.Suspended;
  }

  static canList(actor: ArtworkPolicyActor, artwork: Pick<Artwork, "artistId" | "status">): boolean {
    return (
      actor.role === UserRole.Artist &&
      actor.status !== UserStatus.Suspended &&
      actor.artistProfileId === artwork.artistId &&
      artwork.status === ArtworkStatus.Approved
    );
  }
}
