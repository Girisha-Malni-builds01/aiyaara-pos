# aiyaara — Restaurant Operating System

**Every order. Every table. Every operation.**

`aiyaara` is a calm, multi-tenant Restaurant Operating System built for UK independent restaurants and multi-location restaurant groups.

## Technology Stack

- **Framework**: Next.js 16 (App Router), React 19, TypeScript (strict)
- **Styling & UI**: Tailwind CSS v4, shadcn/ui (Radix primitives + CVA), Lucide icons, Recharts, Three.js (lazy-loaded hero)
- **Database & ORM**: PostgreSQL + Prisma 7 (`@prisma/adapter-pg`)
- **Authentication & Validation**: Auth.js v5 (`next-auth`), `bcryptjs`, Zod
- **Offline & PWA**: Dexie.js (IndexedDB durable sync queue with exponential backoff & idempotency keys), Web App Manifest, Service Worker (`public/sw.js`)
- **Testing**: Vitest (unit) and Playwright (E2E, offline, RBAC, and visual audits)

## Demo Tenant: CRISPY DOSA

The seed script (`prisma/seed.ts`) creates **Crispy Dosa Group** with two UK locations (**Crispy Dosa — Harrow** and **Crispy Dosa — Reading**), South Indian dishes, UK 14 allergens, modifiers, recipes, ingredients, suppliers, purchase orders, floors/tables, customers, loyalty config/vouchers/referrals, reservations, and sample orders across POS, Online, Deliveroo, and Uber Eats.

### Demo Credentials

All three demo accounts share the password `AiyaaraDemo2026!`:

| Role | Email | Access Scope |
| :--- | :--- | :--- |
| **OWNER** | `owner@crispydosa.co.uk` | Full access to all modules, staff, locations, integrations, and financial settings |
| **MANAGER** | `manager@crispydosa.co.uk` | Daily operations (POS, KDS, orders, inventory, bookings, customers, AI, operational reports) |
| **STAFF** | `staff@crispydosa.co.uk` | POS, KDS, tables, 86 availability, and allergen lookup |

## Local Setup

```bash
cp .env.example .env
npm install --legacy-peer-deps
npm run db:generate
npm run db:migrate
npm run db:seed
npm run dev
```

## Verification Commands

```bash
npm run lint
npm run typecheck
npm run test
npm run build
```

## Deployment & Operations

- **Environment**: Set `DATABASE_URL`, `AUTH_SECRET`, `AUTH_URL`, `NEXT_PUBLIC_APP_NAME`, and `NEXT_PUBLIC_APP_URL` in your hosting environment (e.g. Vercel + managed PostgreSQL).
- **Build & Start**: `npm run build && npm run start` (run `npm run db:migrate` on release).
- **PWA Installation**: Open `/dashboard` in Chrome, Safari, or Edge and select **Install aiyaara** / **Add to Home Screen**. The service worker (`public/sw.js`) caches the application shell while Dexie.js persists offline POS orders, cash records, KDS bumps, and stock movements.
- **Database Backup & Restore**:
  - Backup: `pg_dump "$DATABASE_URL" -Fc -f aiyaara_backup.dump`
  - Restore: `pg_restore -d "$DATABASE_URL" --clean --if-exists aiyaara_backup.dump`

## External Integrations & Sandbox Notice

- **Card & Online Payments**: Currently run in **clearly labelled simulated sandbox mode** (`SIM-*` references). Never stores raw card details. Production requires live Stripe Terminal / PaymentIntent keys and webhook verification.
- **Delivery Aggregators (Deliveroo, Uber Eats, Just Eat)**: Currently run in **Sandbox / Mock Mode** (`/foh/aggregators`). Live webhook ingestion requires partner approval, API credentials, and webhook secrets.
- **AI Restaurant Intelligence**: Runs in **deterministic SQL/Prisma analytics mode** with explicit source attribution and an LLM-ready interface (`src/modules/ai/intelligence.ts`).
