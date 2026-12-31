import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";

const pool = new Pool({
  connectionString:
    process.env.DATABASE_URL ??
    "postgresql://girishamalni@localhost:5432/aiyaara?schema=public",
});
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

const UK_ALLERGENS = [
  { code: "GLUTEN", name: "Cereals containing gluten", description: "Wheat, rye, barley, oats" },
  { code: "CRUSTACEANS", name: "Crustaceans", description: "Prawns, crabs, lobster" },
  { code: "EGGS", name: "Eggs", description: "Whole eggs and egg products" },
  { code: "FISH", name: "Fish", description: "All fish species" },
  { code: "PEANUTS", name: "Peanuts", description: "Groundnuts and peanut oil" },
  { code: "SOYA", name: "Soybeans", description: "Soya beans and tofu" },
  { code: "MILK", name: "Milk", description: "Dairy, ghee, paneer, yoghurt" },
  { code: "NUTS", name: "Tree nuts", description: "Cashews, almonds, pistachios" },
  { code: "CELERY", name: "Celery", description: "Celery stalks and celeriac" },
  { code: "MUSTARD", name: "Mustard", description: "Mustard seeds and paste" },
  { code: "SESAME", name: "Sesame seeds", description: "Sesame seeds and tahini" },
  { code: "SULPHITES", name: "Sulphur dioxide", description: "Sulphites > 10mg/kg" },
  { code: "LUPIN", name: "Lupin", description: "Lupin flour and seeds" },
  { code: "MOLLUSCS", name: "Molluscs", description: "Mussels, squid, oysters" },
];

async function main() {
  console.log("Seeding aiyaara demo tenant: CRISPY DOSA...");

  // Clean slate for deterministic idempotent demo seeding
  await prisma.referralRecord.deleteMany();
  await prisma.loyaltyVoucher.deleteMany();
  await prisma.loyaltyConfig.deleteMany();
  await prisma.syncEvent.deleteMany();
  await prisma.device.deleteMany();
  await prisma.auditLog.deleteMany();
  await prisma.payment.deleteMany();
  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();
  await prisma.reservation.deleteMany();
  await prisma.inventoryMovement.deleteMany();
  await prisma.purchaseOrder.deleteMany();
  await prisma.recipeIngredient.deleteMany();
  await prisma.recipe.deleteMany();
  await prisma.menuItemAllergen.deleteMany();
  await prisma.modifier.deleteMany();
  await prisma.menuItem.deleteMany();
  await prisma.menuCategory.deleteMany();
  await prisma.ingredient.deleteMany();
  await prisma.supplier.deleteMany();
  await prisma.table.deleteMany();
  await prisma.floor.deleteMany();
  await prisma.customer.deleteMany();
  await prisma.allergen.deleteMany();
  await prisma.user.deleteMany();
  await prisma.role.deleteMany();
  await prisma.location.deleteMany();
  await prisma.restaurant.deleteMany();
  await prisma.organisation.deleteMany();

  const org = await prisma.organisation.create({
    data: {
      name: "Crispy Dosa Group",
      slug: "crispy-dosa",
    },
  });

  const restaurant = await prisma.restaurant.create({
    data: {
      organisationId: org.id,
      name: "Crispy Dosa",
      restaurantType: "South Indian & Casual Dining",
      email: "hello@crispydosauk.co.uk",
      phone: "+44 20 8427 4410",
      addressLine1: "242 Station Road",
      city: "Harrow, London",
      postcode: "HA1 2EA",
      timezone: "Europe/London",
      currency: "GBP",
      vatEnabled: true,
      vatNumber: "GB 349 8821 40",
      vatRate: 20.0,
      onboardingDone: true,
      openingHours: {
        mon: "11:30-22:30",
        tue: "11:30-22:30",
        wed: "11:30-22:30",
        thu: "11:30-22:30",
        fri: "11:30-23:00",
        sat: "11:00-23:00",
        sun: "11:00-22:00",
      },
    },
  });

  const locHarrow = await prisma.location.create({
    data: {
      organisationId: org.id,
      restaurantId: restaurant.id,
      name: "Crispy Dosa — Harrow",
      code: "CD-HARROW",
      addressLine1: "242 Station Road",
      city: "Harrow, London",
      postcode: "HA1 2EA",
      phone: "+44 20 8427 4410",
      email: "harrow@crispydosauk.co.uk",
      isPrimary: true,
    },
  });

  const locReading = await prisma.location.create({
    data: {
      organisationId: org.id,
      restaurantId: restaurant.id,
      name: "Crispy Dosa — Reading",
      code: "CD-READING",
      addressLine1: "149 London Street",
      city: "Reading",
      postcode: "RG1 4QA",
      phone: "+44 118 958 2219",
      email: "reading@crispydosauk.co.uk",
      isPrimary: false,
    },
  });

  const [ownerRole, managerRole, staffRole] = await Promise.all([
    prisma.role.create({
      data: {
        organisationId: org.id,
        name: "OWNER",
        description: "Full access to all locations, financials, staff and settings",
        permissions: ["*"],
      },
    }),
    prisma.role.create({
      data: {
        organisationId: org.id,
        name: "MANAGER",
        description: "Daily operational management across POS, KDS, inventory and bookings",
        permissions: ["operations", "reports:operational"],
      },
    }),
    prisma.role.create({
      data: {
        organisationId: org.id,
        name: "STAFF",
        description: "POS, KDS, table service and allergen lookup",
        permissions: ["pos", "kds", "tables"],
      },
    }),
  ]);

  const demoPass = await bcrypt.hash("AiyaaraDemo2026!", 10);

  const [ownerUser, managerUser, staffUser] = await Promise.all([
    prisma.user.create({
      data: {
        organisationId: org.id,
        locationId: locHarrow.id,
        roleId: ownerRole.id,
        roleName: "OWNER",
        name: "Arjun Krishnan",
        email: "owner@crispydosa.co.uk",
        passwordHash: demoPass,
        pinCode: "1101",
        phone: "+44 7700 900101",
      },
    }),
    prisma.user.create({
      data: {
        organisationId: org.id,
        locationId: locHarrow.id,
        roleId: managerRole.id,
        roleName: "MANAGER",
        name: "Priya Nair",
        email: "manager@crispydosa.co.uk",
        passwordHash: demoPass,
        pinCode: "2202",
        phone: "+44 7700 900102",
      },
    }),
    prisma.user.create({
      data: {
        organisationId: org.id,
        locationId: locHarrow.id,
        roleId: staffRole.id,
        roleName: "STAFF",
        name: "Karthik Subramanian",
        email: "staff@crispydosa.co.uk",
        passwordHash: demoPass,
        pinCode: "3303",
        phone: "+44 7700 900103",
      },
    }),
  ]);

  // Seed UK 14 Allergens
  const allergenRecords = await Promise.all(
    UK_ALLERGENS.map((a) =>
      prisma.allergen.create({
        data: {
          organisationId: org.id,
          code: a.code,
          name: a.name,
          description: a.description,
        },
      })
    )
  );
  const allergenByCode = Object.fromEntries(allergenRecords.map((a) => [a.code, a]));

  // Helper to seed a location with full menu, inventory, floor, customers, orders
  async function seedLocationData(locId: string, prefix: string, isPrimary: boolean) {
    // Suppliers
    const [supSpice, supDairy, supFresh] = await Promise.all([
      prisma.supplier.create({
        data: {
          organisationId: org.id,
          locationId: locId,
          name: "Madras Spice & Grain Wholesalers",
          contactName: "Ramesh Patel",
          email: "orders@madrasspice.co.uk",
          phone: "+44 20 8904 1120",
          category: "Lentils, Rice & Spices",
          leadTimeDays: 2,
        },
      }),
      prisma.supplier.create({
        data: {
          organisationId: org.id,
          locationId: locId,
          name: "Thames Valley Dairy Co.",
          contactName: "Sarah Jenkins",
          email: "dispatch@thamesvalleydairy.co.uk",
          phone: "+44 1753 551090",
          category: "Ghee, Paneer & Milk",
          leadTimeDays: 1,
        },
      }),
      prisma.supplier.create({
        data: {
          organisationId: org.id,
          locationId: locId,
          name: "New Covent Garden Fresh",
          contactName: "Liam O'Connor",
          email: "fresh@ncgproduce.co.uk",
          phone: "+44 20 7720 8840",
          category: "Fresh Produce & Herbs",
          leadTimeDays: 1,
        },
      }),
    ]);

    // Ingredients
    const ingredientsData = [
      { name: "Idli Rice (Parboiled)", unit: "kg", currentStock: 42, parLevel: 50, reorderPoint: 15, costPerUnit: 1.85, category: "Grains", supplierId: supSpice.id },
      { name: "Urad Dal (Whole Black Gram)", unit: "kg", currentStock: 8.5, parLevel: 25, reorderPoint: 10, costPerUnit: 2.4, category: "Lentils", supplierId: supSpice.id },
      { name: "Toor Dal", unit: "kg", currentStock: 18, parLevel: 20, reorderPoint: 8, costPerUnit: 2.1, category: "Lentils", supplierId: supSpice.id },
      { name: "Fresh Coconut", unit: "units", currentStock: 14, parLevel: 40, reorderPoint: 18, costPerUnit: 1.15, category: "Produce", supplierId: supFresh.id },
      { name: "Pure Cow Ghee", unit: "L", currentStock: 6.2, parLevel: 15, reorderPoint: 6, costPerUnit: 8.5, category: "Dairy", supplierId: supDairy.id },
      { name: "Paneer (Fresh Block)", unit: "kg", currentStock: 4.5, parLevel: 12, reorderPoint: 5, costPerUnit: 6.9, category: "Dairy", supplierId: supDairy.id },
      { name: "Potatoes (Maris Piper)", unit: "kg", currentStock: 28, parLevel: 35, reorderPoint: 12, costPerUnit: 0.95, category: "Produce", supplierId: supFresh.id },
      { name: "Curry Leaves", unit: "kg", currentStock: 1.2, parLevel: 3, reorderPoint: 1.5, costPerUnit: 9.0, category: "Herbs", supplierId: supFresh.id },
      { name: "Mustard Seeds", unit: "kg", currentStock: 5.0, parLevel: 6, reorderPoint: 2, costPerUnit: 3.4, category: "Spices", supplierId: supSpice.id },
      { name: "Madras Filter Coffee Blend", unit: "kg", currentStock: 7.5, parLevel: 10, reorderPoint: 3, costPerUnit: 14.2, category: "Beverages", supplierId: supSpice.id },
    ];

    const ingredients = await Promise.all(
      ingredientsData.map((ing) =>
        prisma.ingredient.create({
          data: {
            organisationId: org.id,
            locationId: locId,
            ...ing,
          },
        })
      )
    );
    const ingMap = Object.fromEntries(ingredients.map((i) => [i.name, i]));

    // Categories
    const [catDosa, catIdli, catUttapam, catRice, catChutney, catBev] = await Promise.all([
      prisma.menuCategory.create({ data: { organisationId: org.id, locationId: locId, name: "Signature Dosas", sortOrder: 1 } }),
      prisma.menuCategory.create({ data: { organisationId: org.id, locationId: locId, name: "Idli & Vada", sortOrder: 2 } }),
      prisma.menuCategory.create({ data: { organisationId: org.id, locationId: locId, name: "Uttapam", sortOrder: 3 } }),
      prisma.menuCategory.create({ data: { organisationId: org.id, locationId: locId, name: "Rice & Thali", sortOrder: 4 } }),
      prisma.menuCategory.create({ data: { organisationId: org.id, locationId: locId, name: "Chutneys & Sides", sortOrder: 5 } }),
      prisma.menuCategory.create({ data: { organisationId: org.id, locationId: locId, name: "Beverages", sortOrder: 6 } }),
    ]);

    // Menu Items
    const itemsSpec = [
      { categoryId: catDosa.id, name: "Masala Dosa", description: "Crisp fermented rice & lentil crepe filled with spiced potato masala", sku: "CD-01", price: 9.95, costPrice: 2.15, prepTimeMins: 10, isVegan: true, allergens: ["MUSTARD"] },
      { categoryId: catDosa.id, name: "Mysore Masala Dosa", description: "Spread with fiery red garlic-chilli chutney and potato palya", sku: "CD-02", price: 10.95, costPrice: 2.45, prepTimeMins: 11, isVegan: true, allergens: ["MUSTARD"] },
      { categoryId: catDosa.id, name: "Ghee Roast Dosa", description: "Paper-thin golden crepe roasted with clarified butter", sku: "CD-03", price: 10.50, costPrice: 2.30, prepTimeMins: 9, isVegan: false, allergens: ["MILK", "MUSTARD"] },
      { categoryId: catDosa.id, name: "Paneer Tikka Dosa", description: "Chargrilled cottage cheese cubes with peppers and dosa masala", sku: "CD-04", price: 12.25, costPrice: 3.10, prepTimeMins: 12, isVegan: false, allergens: ["MILK", "MUSTARD"] },
      { categoryId: catIdli.id, name: "Steamed Idli (3 pcs)", description: "Soft steamed rice cakes served with sambar and two chutneys", sku: "CD-05", price: 6.95, costPrice: 1.25, prepTimeMins: 6, isVegan: true, allergens: ["MUSTARD"] },
      { categoryId: catIdli.id, name: "Medu Vada (2 pcs)", description: "Crispy golden urad dal doughnuts with peppercorn and curry leaf", sku: "CD-06", price: 7.25, costPrice: 1.40, prepTimeMins: 8, isVegan: true, allergens: ["MUSTARD"] },
      { categoryId: catUttapam.id, name: "Onion & Chilli Uttapam", description: "Thick savoury lentil pancake topped with red onions and green chilli", sku: "CD-07", price: 9.45, costPrice: 1.80, prepTimeMins: 11, isVegan: true, allergens: ["MUSTARD"] },
      { categoryId: catUttapam.id, name: "Tomato & Coriander Uttapam", description: "Soft griddle-cooked pancake with vine tomatoes and fresh coriander", sku: "CD-08", price: 9.45, costPrice: 1.85, prepTimeMins: 11, isVegan: true, allergens: ["MUSTARD"] },
      { categoryId: catRice.id, name: "Tamarind Rice (Puliyogare)", description: "Tangy tempered rice with roasted peanuts, sesame and curry leaves", sku: "CD-09", price: 8.50, costPrice: 1.65, prepTimeMins: 8, isVegan: true, allergens: ["PEANUTS", "SESAME", "MUSTARD"] },
      { categoryId: catRice.id, name: "South Indian Veg Thali", description: "Curated platter with poori, rice, sambar, rasam, kootu, poriyal & payasam", sku: "CD-10", price: 15.95, costPrice: 4.10, prepTimeMins: 14, isVegan: false, allergens: ["GLUTEN", "MILK", "NUTS", "MUSTARD"] },
      { categoryId: catChutney.id, name: "Fresh Coconut & Peanut Chutney Trio", description: "White coconut, roasted tomato-ginger and mint-coriander chutneys", sku: "CD-11", price: 3.50, costPrice: 0.65, prepTimeMins: 3, isVegan: true, allergens: ["PEANUTS", "MUSTARD"] },
      { categoryId: catChutney.id, name: "Drumstick Sambar Bowl", description: "Slow-simmered lentil and vegetable stew with roasted spices", sku: "CD-12", price: 4.25, costPrice: 0.85, prepTimeMins: 4, isVegan: true, allergens: ["MUSTARD"] },
      { categoryId: catBev.id, name: "Madras Filter Coffee", description: "Traditional Chikmagalur decoction coffee frothed with hot milk", sku: "CD-13", price: 3.45, costPrice: 0.55, prepTimeMins: 4, isVegan: false, allergens: ["MILK"] },
      { categoryId: catBev.id, name: "Mango Lassi", description: "Chilled Alphonso mango blended with creamy yoghurt", sku: "CD-14", price: 4.50, costPrice: 0.95, prepTimeMins: 4, isVegan: false, allergens: ["MILK"] },
    ];

    const menuItems = [];
    for (const spec of itemsSpec) {
      const item = await prisma.menuItem.create({
        data: {
          organisationId: org.id,
          locationId: locId,
          categoryId: spec.categoryId,
          name: spec.name,
          description: spec.description,
          sku: spec.sku,
          price: spec.price,
          costPrice: spec.costPrice,
          prepTimeMins: spec.prepTimeMins,
          isVegetarian: true,
          isVegan: spec.isVegan,
          isAvailable: true,
        },
      });
      menuItems.push(item);

      for (const code of spec.allergens) {
        const allergen = allergenByCode[code];
        if (allergen) {
          await prisma.menuItemAllergen.create({
            data: { menuItemId: item.id, allergenId: allergen.id, severity: "CONTAINS" },
          });
        }
      }
    }

    // Modifiers
    await prisma.modifier.createMany({
      data: [
        { organisationId: org.id, locationId: locId, menuItemId: menuItems[0].id, name: "Extra Ghee", groupName: "Add-ons", price: 1.25 },
        { organisationId: org.id, locationId: locId, menuItemId: menuItems[0].id, name: "Gunpowder Podi", groupName: "Add-ons", price: 0.95 },
        { organisationId: org.id, locationId: locId, menuItemId: menuItems[0].id, name: "Cheddar Cheese Filling", groupName: "Fillings", price: 1.75 },
        { organisationId: org.id, locationId: locId, menuItemId: menuItems[4].id, name: "Extra Sambar", groupName: "Sides", price: 1.50 },
      ],
    });

    // Recipe for Masala Dosa
    const masalaRecipe = await prisma.recipe.create({
      data: {
        organisationId: org.id,
        locationId: locId,
        menuItemId: menuItems[0].id,
        name: "Masala Dosa Standard Portion",
        yieldServings: 1,
        instructions: "120ml fermented batter on 210C cast-iron tawa, 90g potato masala, 10ml ghee.",
      },
    });
    await prisma.recipeIngredient.createMany({
      data: [
        { recipeId: masalaRecipe.id, ingredientId: ingMap["Idli Rice (Parboiled)"].id, quantity: 0.08, unit: "kg" },
        { recipeId: masalaRecipe.id, ingredientId: ingMap["Urad Dal (Whole Black Gram)"].id, quantity: 0.03, unit: "kg" },
        { recipeId: masalaRecipe.id, ingredientId: ingMap["Potatoes (Maris Piper)"].id, quantity: 0.12, unit: "kg" },
        { recipeId: masalaRecipe.id, ingredientId: ingMap["Pure Cow Ghee"].id, quantity: 0.015, unit: "L" },
      ],
    });

    // Floors & Tables
    const [mainFloor, terraceFloor] = await Promise.all([
      prisma.floor.create({ data: { organisationId: org.id, locationId: locId, name: "Main Dining", sortOrder: 1 } }),
      prisma.floor.create({ data: { organisationId: org.id, locationId: locId, name: "Window & Mezzanine", sortOrder: 2 } }),
    ]);

    const tablesSpec = [
      { floorId: mainFloor.id, number: "T1", name: "Table 1", capacity: 2, status: "OCCUPIED" as const, posX: 40, posY: 40, width: 84, height: 84, rotation: 0, shape: "SQUARE" },
      { floorId: mainFloor.id, number: "T2", name: "Table 2", capacity: 4, status: "AVAILABLE" as const, posX: 160, posY: 40, width: 92, height: 92, rotation: 0, shape: "SQUARE" },
      { floorId: mainFloor.id, number: "T3", name: "Table 3", capacity: 4, status: "OCCUPIED" as const, posX: 290, posY: 40, width: 92, height: 92, rotation: 0, shape: "ROUND" },
      { floorId: mainFloor.id, number: "T4", name: "Booth 4", capacity: 6, status: "RESERVED" as const, posX: 40, posY: 170, width: 140, height: 84, rotation: 0, shape: "BOOTH" },
      { floorId: mainFloor.id, number: "T5", name: "Table 5", capacity: 2, status: "AVAILABLE" as const, posX: 220, posY: 170, width: 84, height: 84, rotation: 0, shape: "ROUND" },
      { floorId: mainFloor.id, number: "B1", name: "Chai Bar 1", capacity: 2, status: "AVAILABLE" as const, posX: 340, posY: 170, width: 110, height: 56, rotation: 0, shape: "BAR" },
      { floorId: terraceFloor.id, number: "W1", name: "Window 1", capacity: 2, status: "AVAILABLE" as const, posX: 40, posY: 40, width: 84, height: 84, rotation: 0, shape: "ROUND" },
      { floorId: terraceFloor.id, number: "W2", name: "Window 2", capacity: 4, status: "AVAILABLE" as const, posX: 160, posY: 40, width: 120, height: 84, rotation: 0, shape: "RECT" },
    ];
    const tables = await Promise.all(
      tablesSpec.map((t) =>
        prisma.table.create({
          data: { organisationId: org.id, locationId: locId, ...t },
        })
      )
    );

    // Customers
    const customers = await Promise.all([
      prisma.customer.create({
        data: {
          organisationId: org.id,
          locationId: locId,
          name: "Meera Sundaram",
          email: `meera.${prefix}@example.co.uk`,
          phone: "+44 7700 900201",
          dietaryNotes: "No peanuts",
          birthday: new Date("1991-01-18T00:00:00Z"),
          marketingConsent: true,
          referralCode: `MEERA-${prefix}`,
          loyaltyPoints: 420,
          loyaltyTier: "GOLD",
          totalVisits: 14,
          totalSpent: 398.5,
          lastVisitAt: new Date(Date.now() - 2 * 86400000),
        },
      }),
      prisma.customer.create({
        data: {
          organisationId: org.id,
          locationId: locId,
          name: "Oliver Bennett",
          email: `oliver.${prefix}@example.co.uk`,
          phone: "+44 7700 900202",
          dietaryNotes: "Vegan preference",
          birthday: new Date("1994-07-09T00:00:00Z"),
          marketingConsent: true,
          referralCode: `OLIVER-${prefix}`,
          loyaltyPoints: 185,
          loyaltyTier: "SILVER",
          totalVisits: 6,
          totalSpent: 156.2,
          lastVisitAt: new Date(Date.now() - 5 * 86400000),
        },
      }),
      prisma.customer.create({
        data: {
          organisationId: org.id,
          locationId: locId,
          name: "Ananya Rao",
          email: `ananya.${prefix}@example.co.uk`,
          phone: "+44 7700 900203",
          loyaltyPoints: 90,
          loyaltyTier: "BRONZE",
          totalVisits: 3,
          totalSpent: 84.0,
          lastVisitAt: new Date(Date.now() - 10 * 86400000),
        },
      }),
    ]);

    // Reservations
    const now = new Date();
    const todayAt = (h: number, m: number) => {
      const d = new Date(now);
      d.setHours(h, m, 0, 0);
      return d;
    };

    await prisma.reservation.createMany({
      data: [
        {
          organisationId: org.id,
          locationId: locId,
          tableId: tables[3].id,
          customerId: customers[0].id,
          guestName: "Meera Sundaram",
          guestPhone: "+44 7700 900201",
          guestEmail: customers[0].email,
          partySize: 5,
          reservedAt: todayAt(19, 0),
          status: "CONFIRMED",
          notes: "Birthday dinner — peanut allergy at table",
          source: "DIRECT",
        },
        {
          organisationId: org.id,
          locationId: locId,
          tableId: tables[1].id,
          customerId: customers[1].id,
          guestName: "Oliver Bennett",
          guestPhone: "+44 7700 900202",
          partySize: 2,
          reservedAt: todayAt(19, 30),
          status: "CONFIRMED",
          notes: "Vegan menu requested",
          source: "ONLINE",
        },
        {
          organisationId: org.id,
          locationId: locId,
          tableId: tables[0].id,
          guestName: "Devika Menon",
          guestPhone: "+44 7700 900215",
          partySize: 2,
          reservedAt: todayAt(13, 0),
          status: "SEATED",
          source: "DIRECT",
        },
      ],
    });

    // Sample Orders across channels & statuses
    const orderSpecs = [
      {
        orderNumber: `${prefix}-1041`,
        channel: "POS" as const,
        status: "PREPARING" as const,
        tableId: tables[0].id,
        customerId: customers[0].id,
        guestName: "Table 1",
        items: [
          { item: menuItems[0], qty: 2 },
          { item: menuItems[12], qty: 2 },
        ],
        paid: false,
      },
      {
        orderNumber: `${prefix}-1042`,
        channel: "DELIVEROO" as const,
        status: "PENDING" as const,
        guestName: "Deliveroo #DLV-8831",
        externalRef: "DLV-8831",
        items: [
          { item: menuItems[1], qty: 1 },
          { item: menuItems[4], qty: 1 },
          { item: menuItems[5], qty: 1 },
        ],
        paid: true,
        method: "AGGREGATOR" as const,
      },
      {
        orderNumber: `${prefix}-1043`,
        channel: "UBER_EATS" as const,
        status: "READY" as const,
        guestName: "Uber Eats #UE-4420",
        externalRef: "UE-4420",
        items: [
          { item: menuItems[3], qty: 2 },
          { item: menuItems[13], qty: 2 },
        ],
        paid: true,
        method: "AGGREGATOR" as const,
      },
      {
        orderNumber: `${prefix}-1044`,
        channel: "ONLINE" as const,
        status: "COMPLETED" as const,
        customerId: customers[1].id,
        guestName: "Oliver Bennett",
        items: [
          { item: menuItems[6], qty: 2 },
          { item: menuItems[8], qty: 1 },
        ],
        paid: true,
        method: "ONLINE" as const,
      },
      {
        orderNumber: `${prefix}-1045`,
        channel: "POS" as const,
        status: "COMPLETED" as const,
        tableId: tables[2].id,
        guestName: "Table 3",
        items: [
          { item: menuItems[9], qty: 2 },
          { item: menuItems[12], qty: 2 },
        ],
        paid: true,
        method: "CARD" as const,
      },
    ];

    for (const spec of orderSpecs) {
      const subtotal = spec.items.reduce((sum, l) => sum + l.item.price * l.qty, 0);
      const vatAmount = Number((subtotal * 0.2).toFixed(2));
      const total = Number(subtotal.toFixed(2)); // UK menu prices VAT-inclusive

      const order = await prisma.order.create({
        data: {
          organisationId: org.id,
          locationId: locId,
          orderNumber: spec.orderNumber,
          channel: spec.channel,
          status: spec.status,
          tableId: spec.tableId,
          customerId: spec.customerId,
          staffId: staffUser.id,
          guestName: spec.guestName,
          externalRef: spec.externalRef,
          subtotal: Number((total - vatAmount).toFixed(2)),
          vatAmount,
          total,
          items: {
            create: spec.items.map((l) => ({
              menuItemId: l.item.id,
              name: l.item.name,
              quantity: l.qty,
              unitPrice: l.item.price,
              totalPrice: Number((l.item.price * l.qty).toFixed(2)),
              status: spec.status === "COMPLETED" ? "SERVED" : spec.status,
            })),
          },
        },
      });

      if (spec.paid) {
        await prisma.payment.create({
          data: {
            organisationId: org.id,
            locationId: locId,
            orderId: order.id,
            amount: total,
            tipAmount: spec.method === "CARD" ? 3.5 : 0,
            method: spec.method ?? "CARD",
            status: "PAID",
            reference: spec.externalRef ?? `PAY-${spec.orderNumber}`,
          },
        });
      }
    }

    // Inventory Movements
    await prisma.inventoryMovement.createMany({
      data: [
        {
          organisationId: org.id,
          locationId: locId,
          ingredientId: ingMap["Idli Rice (Parboiled)"].id,
          userId: managerUser.id,
          type: "RESTOCK",
          quantity: 25,
          reason: "Weekly Madras Spice delivery",
        },
        {
          organisationId: org.id,
          locationId: locId,
          ingredientId: ingMap["Urad Dal (Whole Black Gram)"].id,
          userId: staffUser.id,
          type: "USAGE",
          quantity: -4.5,
          reason: "Morning batter fermentation batch",
        },
        {
          organisationId: org.id,
          locationId: locId,
          ingredientId: ingMap["Fresh Coconut"].id,
          userId: staffUser.id,
          type: "WASTE",
          quantity: -2,
          reason: "Spoilage check",
        },
      ],
    });

    // Purchase Order
    await prisma.purchaseOrder.create({
      data: {
        organisationId: org.id,
        locationId: locId,
        supplierId: supSpice.id,
        poNumber: `PO-${prefix}-2026-01`,
        status: "ORDERED",
        items: [
          { name: "Urad Dal (Whole Black Gram)", quantity: 20, unit: "kg", unitCost: 2.4 },
          { name: "Mustard Seeds", quantity: 5, unit: "kg", unitCost: 3.4 },
        ],
        totalAmount: 65.0,
        expectedAt: new Date(Date.now() + 2 * 86400000),
        notes: "Deliver before 10:00 AM",
      },
    });

    // Last week's baseline orders for week-over-week AI analytics
    const lastWeekDate = new Date(Date.now() - 7 * 86400000);
    await prisma.order.create({
      data: {
        organisationId: org.id,
        locationId: locId,
        orderNumber: `${prefix}-0988`,
        channel: "POS",
        status: "COMPLETED",
        guestName: "Last Week Dine-in",
        subtotal: 76.0,
        vatAmount: 19.0,
        total: 95.0,
        createdAt: lastWeekDate,
        items: {
          create: [
            { menuItemId: menuItems[0].id, name: menuItems[0].name, quantity: 4, unitPrice: menuItems[0].price, totalPrice: Number((menuItems[0].price * 4).toFixed(2)), status: "SERVED" },
            { menuItemId: menuItems[9].id, name: menuItems[9].name, quantity: 2, unitPrice: menuItems[9].price, totalPrice: Number((menuItems[9].price * 2).toFixed(2)), status: "SERVED" },
          ],
        },
      },
    });

    // Vouchers & referrals for primary location customers
    await prisma.loyaltyVoucher.create({
      data: {
        organisationId: org.id,
        customerId: customers[0].id,
        code: `DOSA5-${prefix}`,
        title: "£5 Off Next Dosa Night",
        discountGbp: 5.0,
        pointsCost: 100,
        isRedeemed: false,
      },
    });

    await prisma.referralRecord.create({
      data: {
        organisationId: org.id,
        referrerId: customers[0].id,
        referredName: "Oliver Bennett",
        referredEmail: customers[1].email ?? `oliver.${prefix}@example.co.uk`,
        bonusPoints: 50,
        status: "COMPLETED",
      },
    });

    // Device
    if (isPrimary) {
      await prisma.device.create({
        data: {
          organisationId: org.id,
          locationId: locId,
          name: "Front Counter iPad Pro",
          deviceType: "POS_TABLET",
          identifier: `DEV-${prefix}-POS-01`,
          isOnline: true,
        },
      });
    }
  }

  await prisma.loyaltyConfig.create({
    data: {
      organisationId: org.id,
      pointsPerPound: 1,
      rewardThreshold: 100,
      rewardValueGbp: 5,
      birthdayBonusPts: 50,
      referralBonusPts: 50,
      isActive: true,
    },
  });

  await seedLocationData(locHarrow.id, "HAR", true);
  await seedLocationData(locReading.id, "RDG", false);

  await prisma.auditLog.create({
    data: {
      organisationId: org.id,
      locationId: locHarrow.id,
      userId: ownerUser.id,
      action: "SEED_COMPLETED",
      entity: "Organisation",
      entityId: org.id,
      metadata: { locations: 2, demoTenant: "Crispy Dosa" },
    },
  });

  console.log("Seed completed successfully for Crispy Dosa (Harrow & Reading).");
}

main()
  .catch((err) => {
    console.error("Seed error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
