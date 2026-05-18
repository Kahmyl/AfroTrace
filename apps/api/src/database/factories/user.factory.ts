import { randomUUID } from "crypto";
import { User } from "../../modules/users/entities/user.entity";
import { UserRole } from "../../modules/users/enums/user-role.enum";
import { UserStatus } from "../../modules/users/enums/user-status.enum";

export type UserFactoryInput = Partial<User>;

export function createUserFactory(overrides: UserFactoryInput = {}): User {
  const user = new User();
  const id = overrides.id ?? randomUUID();

  user.id = id;
  user.firstName = overrides.firstName ?? "Test";
  user.lastName = overrides.lastName ?? "User";
  user.email = overrides.email ?? `user-${id}@example.test`;
  user.passwordHash = overrides.passwordHash ?? "test-password-hash";
  user.role = overrides.role ?? UserRole.Buyer;
  user.walletAddress = overrides.walletAddress ?? null;
  user.emailVerifiedAt = overrides.emailVerifiedAt ?? null;
  user.status = overrides.status ?? UserStatus.Active;
  user.createdAt = overrides.createdAt ?? new Date();
  user.updatedAt = overrides.updatedAt ?? new Date();
  user.deletedAt = overrides.deletedAt ?? null;

  return Object.assign(user, overrides);
}
