import type { AuditAction, AuditLogEntry } from "@afrotrace/shared-types";

export type CreateAuditLogEntry = Omit<AuditLogEntry, "id" | "occurredAt"> & {
  action: AuditAction;
};

export const auditLogStoragePolicy = {
  persistence: "append_only_database_table",
  redactSecrets: true,
  includeRequestContext: true,
  includeAdminMutations: true,
} as const;
