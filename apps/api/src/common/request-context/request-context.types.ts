import type { Request } from "express";
import { UserRole } from "../../modules/users/enums/user-role.enum";

export type RequestContextData = {
  requestId: string;
  correlationId: string;
  actorId?: string;
  role?: UserRole;
  ipAddress?: string;
  userAgent?: string;
};

export type RequestContextRequest = Request & RequestContextData;
