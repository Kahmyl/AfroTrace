import { UserRole } from "../enums/user-role.enum";
import { UserStatus } from "../enums/user-status.enum";

export type UserPolicyActor = {
  id: string;
  role: UserRole;
  status: UserStatus;
};

export class UserPolicy {
  static canManageUsers(actor: UserPolicyActor): boolean {
    return actor.role === UserRole.Admin && actor.status !== UserStatus.Suspended;
  }

  static canUseMarketplace(actor: UserPolicyActor): boolean {
    return actor.status === UserStatus.Active;
  }
}
