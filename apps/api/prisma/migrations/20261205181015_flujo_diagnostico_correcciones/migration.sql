-- CreateEnum
CREATE TYPE "MediaType" AS ENUM ('PHOTO', 'VIDEO');

-- AlterEnum
ALTER TYPE "WorkOrderStatus" ADD VALUE 'PARTS_RECEIVED';

-- AlterTable
ALTER TABLE "diagnoses" ADD COLUMN     "estimatedHours" DECIMAL(5,2);

-- AlterTable
ALTER TABLE "diagnostic_photos" ADD COLUMN     "type" "MediaType" NOT NULL DEFAULT 'PHOTO';

-- AlterTable
ALTER TABLE "diagnostic_requests" ADD COLUMN     "serviceCategories" "ServiceCategory"[] DEFAULT ARRAY[]::"ServiceCategory"[];

-- Backfill: copiar la categoría legada (serviceCategory) al nuevo arreglo multi-categoría
-- para que las solicitudes existentes sigan siendo consultables sin perder el dato.
UPDATE "diagnostic_requests" SET "serviceCategories" = ARRAY["serviceCategory"] WHERE "serviceCategory" IS NOT NULL;

-- AlterTable
ALTER TABLE "supplier_quote_responses" ADD COLUMN     "fileName" TEXT,
ADD COLUMN     "fileUrl" TEXT;

-- AlterTable
ALTER TABLE "workshop_responses" ADD COLUMN     "declineReason" TEXT,
ADD COLUMN     "declined" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "estimatedPrice" DECIMAL(12,2),
ALTER COLUMN "proposedDate" DROP NOT NULL;

-- CreateTable
CREATE TABLE "diagnosis_services" (
    "id" TEXT NOT NULL,
    "diagnosisId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "diagnosis_services_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "diagnosis_services_diagnosisId_idx" ON "diagnosis_services"("diagnosisId");

-- AddForeignKey
ALTER TABLE "diagnosis_services" ADD CONSTRAINT "diagnosis_services_diagnosisId_fkey" FOREIGN KEY ("diagnosisId") REFERENCES "diagnoses"("id") ON DELETE CASCADE ON UPDATE CASCADE;
