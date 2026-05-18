import { UserRole } from "../../users/enums/user-role.enum";
import { UserStatus } from "../../users/enums/user-status.enum";

export type ArtistPolicyActor = {
  id: string;
  role: UserRole;
  status: UserStatus;
};

export class ArtistPolicy {
  static canCreateProfile(actor: ArtistPolicyActor): boolean {
    return actor.role === UserRole.Artist && actor.status !== UserStatus.Suspended;
  }

  static canUpdateOwnProfile(actor: ArtistPolicyActor, userId: string): boolean {
    return actor.id === userId && actor.role === UserRole.Artist && actor.status !== UserStatus.Suspended;
  }

  static canReview(actor: ArtistPolicyActor): boolean {
    return actor.role === UserRole.Admin && actor.status !== UserStatus.Suspended;
  }
}
