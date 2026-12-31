export const APP_ROLES = ["OWNER", "MANAGER", "STAFF"] as const;
export type AppRole = (typeof APP_ROLES)[number];

export type Permission =
  | "dashboard:view"
  | "orders:read"
  | "orders:write"
  | "pos:use"
  | "kds:use"
  | "tables:read"
  | "tables:write"
  | "menu:read"
  | "menu:write"
  | "availability:write"
  | "allergens:read"
  | "allergens:write"
  | "inventory:read"
  | "inventory:write"
  | "suppliers:read"
  | "suppliers:write"
  | "billing:read"
  | "billing:write"
  | "reports:operational"
  | "reports:financial"
  | "reservations:read"
  | "reservations:write"
  | "customers:read"
  | "customers:write"
  | "ai:read"
  | "settings:profile"
  | "settings:staff"
  | "settings:locations"
  | "settings:integrations"
  | "settings:general";

const ROLE_PERMISSIONS: Record<AppRole, ReadonlySet<Permission>> = {
  OWNER: new Set<Permission>([
    "dashboard:view",
    "orders:read",
    "orders:write",
    "pos:use",
    "kds:use",
    "tables:read",
    "tables:write",
    "menu:read",
    "menu:write",
    "availability:write",
    "allergens:read",
    "allergens:write",
    "inventory:read",
    "inventory:write",
    "suppliers:read",
    "suppliers:write",
    "billing:read",
    "billing:write",
    "reports:operational",
    "reports:financial",
    "reservations:read",
    "reservations:write",
    "customers:read",
    "customers:write",
    "ai:read",
    "settings:profile",
    "settings:staff",
    "settings:locations",
    "settings:integrations",
    "settings:general",
  ]),
  MANAGER: new Set<Permission>([
    "dashboard:view",
    "orders:read",
    "orders:write",
    "pos:use",
    "kds:use",
    "tables:read",
    "tables:write",
    "menu:read",
    "menu:write",
    "availability:write",
    "allergens:read",
    "allergens:write",
    "inventory:read",
    "inventory:write",
    "suppliers:read",
    "suppliers:write",
    "billing:read",
    "reports:operational",
    "reservations:read",
    "reservations:write",
    "customers:read",
    "customers:write",
    "ai:read",
  ]),
  STAFF: new Set<Permission>([
    "dashboard:view",
    "orders:read",
    "orders:write",
    "pos:use",
    "kds:use",
    "tables:read",
    "tables:write",
    "menu:read",
    "availability:write",
    "allergens:read",
    "reservations:read",
  ]),
};

export function hasPermission(role: AppRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role]?.has(permission) ?? false;
}

const ROUTE_PERMISSIONS: Array<{ prefix: string; permission: Permission }> = [
  { prefix: "/settings/staff", permission: "settings:staff" },
  { prefix: "/settings/locations", permission: "settings:locations" },
  { prefix: "/settings/integrations", permission: "settings:integrations" },
  { prefix: "/settings/general", permission: "settings:general" },
  { prefix: "/settings", permission: "settings:profile" },
  { prefix: "/boh/reports", permission: "reports:operational" },
  { prefix: "/boh/billing", permission: "billing:read" },
  { prefix: "/boh/suppliers", permission: "suppliers:read" },
  { prefix: "/boh/inventory", permission: "inventory:read" },
  { prefix: "/boh/menu", permission: "menu:write" },
  { prefix: "/boh/pos", permission: "pos:use" },
  { prefix: "/boh/kds", permission: "kds:use" },
  { prefix: "/boh/tables", permission: "tables:read" },
  { prefix: "/foh/orders", permission: "orders:read" },
  { prefix: "/foh/aggregators", permission: "orders:read" },
  { prefix: "/foh/allergens", permission: "allergens:read" },
  { prefix: "/foh/availability", permission: "availability:write" },
  { prefix: "/engagement/reservations", permission: "reservations:read" },
  { prefix: "/engagement/floor-plan", permission: "tables:read" },
  { prefix: "/engagement/online-ordering", permission: "orders:read" },
  { prefix: "/engagement/customers", permission: "customers:read" },
  { prefix: "/engagement/loyalty", permission: "customers:read" },
  { prefix: "/ai", permission: "ai:read" },
  { prefix: "/dashboard", permission: "dashboard:view" },
];

export function canAccessRoute(role: AppRole, pathname: string): boolean {
  const match = ROUTE_PERMISSIONS.find((r) => pathname.startsWith(r.prefix));
  if (!match) return true;
  return hasPermission(role, match.permission);
}

export function isAppRole(value: unknown): value is AppRole {
  return typeof value === "string" && (APP_ROLES as readonly string[]).includes(value);
}
