-- AlterTable
ALTER TABLE "AiRun" ADD COLUMN     "replayed" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "rejectReason" TEXT,
ADD COLUMN     "source" JSONB;
