-- AlterEnum
ALTER TYPE "OrderChannel" ADD VALUE 'QR';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "OrderStatus" ADD VALUE 'ACCEPTED';
ALTER TYPE "OrderStatus" ADD VALUE 'REFUNDED';

-- AlterTable
ALTER TABLE "Ingredient" ADD COLUMN     "allergenCodes" JSONB NOT NULL DEFAULT '[]',
ADD COLUMN     "isAvailable" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "unavailableUntil" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "MenuItem" ADD COLUMN     "allergenVerified" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "allergenVerifiedAt" TIMESTAMP(3),
ADD COLUMN     "allergenVerifiedBy" TEXT,
ADD COLUMN     "station" TEXT NOT NULL DEFAULT 'DOSA_TAWA',
ADD COLUMN     "unavailableUntil" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "MenuItemAllergen" ADD COLUMN     "crossContamination" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "isInherited" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "cancelReason" TEXT,
ADD COLUMN     "idempotencyKey" TEXT,
ADD COLUMN     "inventoryDeducted" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "isHeld" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "priority" TEXT NOT NULL DEFAULT 'NORMAL',
ADD COLUMN     "refundedAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "sourceType" TEXT NOT NULL DEFAULT 'DINE_IN';

-- AlterTable
ALTER TABLE "OrderItem" ADD COLUMN     "allergenWarning" TEXT,
ADD COLUMN     "station" TEXT NOT NULL DEFAULT 'DOSA_TAWA';

-- AlterTable
ALTER TABLE "Table" ADD COLUMN     "mergedWithTableId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Order_idempotencyKey_key" ON "Order"("idempotencyKey");

