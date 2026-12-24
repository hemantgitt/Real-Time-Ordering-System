-- AlterTable
ALTER TABLE "OrderItem" ADD COLUMN     "options" TEXT[] DEFAULT ARRAY[]::TEXT[];
