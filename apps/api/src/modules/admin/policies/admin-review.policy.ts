import { UserRole } from "../../users/enums/user-role.enum";
import { UserStatus } from "../../users/enums/user-status.enum";

export type AdminReviewPolicyActor = {
  id: string;
  role: UserRole;
  status: UserStatus;
};

export class AdminReviewPolicy {
  static canReview(actor: AdminReviewPolicyActor): boolean {
    return actor.role === UserRole.Admin && actor.status !== UserStatus.Suspended;
  }
}
