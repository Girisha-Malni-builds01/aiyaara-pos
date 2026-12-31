import { z } from "zod";

export const createOrderSchema = z.object({
  channel: z
    .enum(["POS", "ONLINE", "DELIVEROO", "UBER_EATS", "JUST_EAT", "PHONE"])
    .default("POS"),
  tableId: z.string().optional().nullable(),
  customerId: z.string().optional().nullable(),
  guestName: z.string().max(120).optional(),
  notes: z.string().max(500).optional(),
  paymentMethod: z
    .enum(["CARD", "CASH", "ONLINE", "AGGREGATOR", "SPLIT"])
    .optional(),
  tipAmount: z.number().min(0).max(500).default(0),
  items: z
    .array(
      z.object({
        menuItemId: z.string().min(1),
        quantity: z.number().int().min(1).max(50),
        notes: z.string().max(200).optional(),
      })
    )
    .min(1, "At least one item is required"),
});

export const updateOrderStatusSchema = z.object({
  status: z.enum([
    "PENDING",
    "PREPARING",
    "READY",
    "SERVED",
    "COMPLETED",
    "CANCELLED",
  ]),
});

export const createMenuItemSchema = z.object({
  categoryId: z.string().min(1),
  name: z.string().min(2).max(120),
  description: z.string().max(400).optional(),
  price: z.number().positive().max(1000),
  costPrice: z.number().min(0).max(1000).default(0),
  prepTimeMins: z.number().int().min(1).max(120).default(10),
  isVegetarian: z.boolean().default(true),
  isVegan: z.boolean().default(false),
});

export const updateMenuItemSchema = z.object({
  isAvailable: z.boolean().optional(),
  price: z.number().positive().max(1000).optional(),
  name: z.string().min(2).max(120).optional(),
  description: z.string().max(400).optional(),
});

export const updateTableSchema = z.object({
  status: z.enum(["AVAILABLE", "OCCUPIED", "RESERVED", "CLEANING"]).optional(),
  posX: z.number().int().min(0).max(20).optional(),
  posY: z.number().int().min(0).max(20).optional(),
});

export const createInventoryMovementSchema = z.object({
  ingredientId: z.string().min(1),
  type: z.enum(["RESTOCK", "USAGE", "WASTE", "ADJUSTMENT"]),
  quantity: z.number().refine((v) => v !== 0, "Quantity cannot be zero"),
  reason: z.string().max(250).optional(),
});

export const createReservationSchema = z.object({
  guestName: z.string().min(2).max(120),
  guestPhone: z.string().min(6).max(30),
  guestEmail: z.string().email().optional().or(z.literal("")),
  partySize: z.number().int().min(1).max(30),
  reservedAt: z.string().min(1),
  tableId: z.string().optional().nullable(),
  notes: z.string().max(300).optional(),
  source: z.string().max(40).default("DIRECT"),
});

export const updateReservationSchema = z.object({
  id: z.string().min(1),
  status: z.enum(["CONFIRMED", "SEATED", "COMPLETED", "NO_SHOW", "CANCELLED"]),
});

export const createCustomerSchema = z.object({
  name: z.string().min(2).max(120),
  email: z.string().email().optional().or(z.literal("")),
  phone: z.string().max(30).optional(),
  dietaryNotes: z.string().max(300).optional(),
});

export const createStaffSchema = z.object({
  name: z.string().min(2).max(120),
  email: z.string().email(),
  password: z.string().min(8).max(100),
  roleName: z.enum(["OWNER", "MANAGER", "STAFF"]),
  locationId: z.string().optional(),
  phone: z.string().max(30).optional(),
});

export const updateStaffSchema = z.object({
  userId: z.string().min(1),
  roleName: z.enum(["OWNER", "MANAGER", "STAFF"]).optional(),
  isActive: z.boolean().optional(),
});

export const createLocationSchema = z.object({
  name: z.string().min(2).max(120),
  code: z.string().min(2).max(20),
  addressLine1: z.string().min(3).max(200),
  city: z.string().min(2).max(80),
  postcode: z.string().min(3).max(15),
  phone: z.string().min(6).max(30),
  email: z.string().email().optional().or(z.literal("")),
});

export const updateRestaurantSchema = z.object({
  name: z.string().min(2).max(120),
  restaurantType: z.string().min(2).max(120),
  email: z.string().email(),
  phone: z.string().min(6).max(30),
  addressLine1: z.string().min(3).max(200),
  city: z.string().min(2).max(80),
  postcode: z.string().min(3).max(15),
  vatEnabled: z.boolean(),
  vatNumber: z.string().max(40).optional().nullable(),
  vatRate: z.number().min(0).max(30),
});
