import { Artwork } from "../../artworks/entities/artwork.entity";
import { UserRole } from "../../users/enums/user-role.enum";
import { UserStatus } from "../../users/enums/user-status.enum";

export type OrderPolicyActor = {
  id: string;
  role: UserRole;
  status: UserStatus;
  artistProfileId?: string;
};

export class OrderPolicy {
  static canCreate(actor: OrderPolicyActor, artwork: Pick<Artwork, "artistId">): boolean {
    return (
      actor.role === UserRole.Buyer &&
      actor.status !== UserStatus.Suspended &&
      actor.artistProfileId !== artwork.artistId
    );
  }
}
