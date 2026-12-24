-- CreateEnum
CREATE TYPE "TableStatus" AS ENUM ('free', 'occupied');

-- AlterTable
ALTER TABLE "Table" ADD COLUMN     "occupiedSince" TIMESTAMP(3),
ADD COLUMN     "status" "TableStatus" NOT NULL DEFAULT 'free';

-- Tables that already have an order in progress are occupied.
UPDATE "Table" t
SET "status" = 'occupied', "occupiedSince" = o.first
FROM (
  SELECT "table", MIN("createdAt") AS first FROM "Order" WHERE "status" <> 'served' GROUP BY "table"
) o
WHERE t."id" = o."table";
