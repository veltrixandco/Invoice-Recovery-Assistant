export type OrgRole =
  | "OWNER"
  | "ADMIN"
  | "FINANCE_MANAGER"
  | "MEMBER"
  | "READ_ONLY";

export type Permission =
  | "org:delete"
  | "org:manage_billing"
  | "org:manage_settings"
  | "org:manage_team"
  | "clients:read"
  | "clients:write"
  | "clients:delete"
  | "invoices:read_all"
  | "invoices:read_assigned"
  | "invoices:write"
  | "invoices:delete"
  | "payments:record"
  | "reminders:configure"
  | "reminders:run"
  | "reminders:send_manual"
  | "notes:add"
  | "responses:resolve"
  | "reports:export";

const ROLE_PERMISSIONS: Record<OrgRole, ReadonlySet<Permission>> = {
  OWNER: new Set<Permission>([
    "org:delete",
    "org:manage_billing",
    "org:manage_settings",
    "org:manage_team",
    "clients:read",
    "clients:write",
    "clients:delete",
    "invoices:read_all",
    "invoices:read_assigned",
    "invoices:write",
    "invoices:delete",
    "payments:record",
    "reminders:configure",
    "reminders:run",
    "reminders:send_manual",
    "notes:add",
    "responses:resolve",
    "reports:export",
  ]),
  ADMIN: new Set<Permission>([
    "org:manage_settings",
    "org:manage_team",
    "clients:read",
    "clients:write",
    "clients:delete",
    "invoices:read_all",
    "invoices:read_assigned",
    "invoices:write",
    "invoices:delete",
    "payments:record",
    "reminders:configure",
    "reminders:run",
    "reminders:send_manual",
    "notes:add",
    "responses:resolve",
    "reports:export",
  ]),
  FINANCE_MANAGER: new Set<Permission>([
    "clients:read",
    "clients:write",
    "invoices:read_all",
    "invoices:read_assigned",
    "invoices:write",
    "payments:record",
    "reminders:configure",
    "reminders:run",
    "reminders:send_manual",
    "notes:add",
    "responses:resolve",
    "reports:export",
  ]),
  MEMBER: new Set<Permission>([
    "clients:read",
    "invoices:read_assigned",
    "reminders:send_manual",
    "notes:add",
    "responses:resolve",
  ]),
  READ_ONLY: new Set<Permission>([
    "clients:read",
    "invoices:read_all",
    "invoices:read_assigned",
  ]),
};

export const ALL_ORG_ROLES: OrgRole[] = [
  "OWNER",
  "ADMIN",
  "FINANCE_MANAGER",
  "MEMBER",
  "READ_ONLY",
];

export function normalizeRole(role: string): OrgRole {
  if (
    role === "OWNER" ||
    role === "ADMIN" ||
    role === "FINANCE_MANAGER" ||
    role === "MEMBER" ||
    role === "READ_ONLY"
  ) {
    return role;
  }
  return "READ_ONLY";
}

export function hasPermission(role: string, permission: Permission): boolean {
  const normalized = normalizeRole(role);
  return ROLE_PERMISSIONS[normalized].has(permission);
}

/**
 * Returns the Prisma `where` filter for invoices scoped to the user's role
 * and organization, enforcing database-level isolation for Team Members.
 */
export function invoiceAccessWhere(
  organizationId: string,
  userId: string,
  role: string
) {
  if (hasPermission(role, "invoices:read_all")) {
    return { organizationId };
  }
  return { organizationId, assignedToId: userId };
}
