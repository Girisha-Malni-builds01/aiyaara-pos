import { describe, it, expect } from "vitest";
import {
  APP_ROLES,
  canAccessRoute,
  hasPermission,
} from "@/modules/auth/rbac";
import { createOrderSchema, createInventoryMovementSchema } from "@/lib/validations";

describe("RBAC — strictly 3 application roles", () => {
  it("defines exactly OWNER, MANAGER, and STAFF", () => {
    expect(APP_ROLES).toEqual(["OWNER", "MANAGER", "STAFF"]);
    expect(APP_ROLES).toHaveLength(3);
  });

  it("grants OWNER full access including staff, locations, and financial settings", () => {
    expect(hasPermission("OWNER", "settings:staff")).toBe(true);
    expect(hasPermission("OWNER", "settings:locations")).toBe(true);
    expect(hasPermission("OWNER", "reports:financial")).toBe(true);
    expect(canAccessRoute("OWNER", "/settings/staff")).toBe(true);
  });

  it("grants MANAGER operational access but blocks ownership settings", () => {
    expect(hasPermission("MANAGER", "orders:write")).toBe(true);
    expect(hasPermission("MANAGER", "inventory:write")).toBe(true);
    expect(hasPermission("MANAGER", "reports:operational")).toBe(true);
    expect(hasPermission("MANAGER", "settings:staff")).toBe(false);
    expect(hasPermission("MANAGER", "reports:financial")).toBe(false);
    expect(canAccessRoute("MANAGER", "/boh/inventory")).toBe(true);
    expect(canAccessRoute("MANAGER", "/settings/staff")).toBe(false);
  });

  it("restricts STAFF to POS, KDS, tables, availability, and allergens", () => {
    expect(hasPermission("STAFF", "pos:use")).toBe(true);
    expect(hasPermission("STAFF", "kds:use")).toBe(true);
    expect(hasPermission("STAFF", "allergens:read")).toBe(true);
    expect(hasPermission("STAFF", "reports:operational")).toBe(false);
    expect(hasPermission("STAFF", "settings:profile")).toBe(false);
    expect(canAccessRoute("STAFF", "/boh/pos")).toBe(true);
    expect(canAccessRoute("STAFF", "/boh/reports")).toBe(false);
    expect(canAccessRoute("STAFF", "/settings")).toBe(false);
    expect(canAccessRoute("STAFF", "/ai")).toBe(false);
  });
});

describe("Zod validations", () => {
  it("rejects empty order items", () => {
    const res = createOrderSchema.safeParse({ channel: "POS", items: [] });
    expect(res.success).toBe(false);
  });

  it("rejects zero quantity inventory movement", () => {
    const res = createInventoryMovementSchema.safeParse({
      ingredientId: "ing-1",
      type: "RESTOCK",
      quantity: 0,
    });
    expect(res.success).toBe(false);
  });
});
