-- CreateEnum
CREATE TYPE "ServiceCategory" AS ENUM ('COOLING_SYSTEM', 'BRAKES', 'SUSPENSION', 'ELECTRICAL', 'ENGINE', 'TIRES', 'BATTERY', 'OIL_CHANGE', 'TECH_INSPECTION', 'BODYWORK', 'OTHER');

-- CreateEnum
CREATE TYPE "InterventionStepType" AS ENUM ('PARTS_DISPATCHED', 'INTERVENTION_STARTED', 'PARTS_RECEIVED', 'REPAIR_COMPLETED');

-- CreateEnum
CREATE TYPE "InterventionStepStatus" AS ENUM ('PENDING', 'IN_PROGRESS', 'DONE');

-- AlterTable
ALTER TABLE "diagnostic_requests" ADD COLUMN     "arrivedAt" TIMESTAMP(3),
ADD COLUMN     "availabilityText" TEXT,
ADD COLUMN     "clientArrived" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "preferredDate" TIMESTAMP(3),
ADD COLUMN     "serviceCategory" "ServiceCategory";

-- AlterTable
ALTER TABLE "workshops" ADD COLUMN     "averageRating" DECIMAL(3,2);

-- CreateTable
CREATE TABLE "workshop_responses" (
    "id" TEXT NOT NULL,
    "diagnosticRequestId" TEXT NOT NULL,
    "workshopId" TEXT NOT NULL,
    "proposedDate" TIMESTAMP(3) NOT NULL,
    "proposedTime" TEXT,
    "comment" TEXT,
    "isSelected" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "workshop_responses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "diagnostic_parts" (
    "id" TEXT NOT NULL,
    "diagnosisId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "diagnostic_parts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "intervention_steps" (
    "id" TEXT NOT NULL,
    "workOrderId" TEXT NOT NULL,
    "type" "InterventionStepType" NOT NULL,
    "status" "InterventionStepStatus" NOT NULL DEFAULT 'PENDING',
    "notes" TEXT,
    "completedAt" TIMESTAMP(3),
    "completedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "intervention_steps_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "intervention_photos" (
    "id" TEXT NOT NULL,
    "interventionStepId" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "caption" TEXT,
    "uploadedBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "intervention_photos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "satisfaction_surveys" (
    "id" TEXT NOT NULL,
    "workOrderId" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "rating" INTEGER NOT NULL,
    "comment" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "satisfaction_surveys_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "workshop_responses_diagnosticRequestId_idx" ON "workshop_responses"("diagnosticRequestId");

-- CreateIndex
CREATE INDEX "workshop_responses_workshopId_idx" ON "workshop_responses"("workshopId");

-- CreateIndex
CREATE UNIQUE INDEX "workshop_responses_diagnosticRequestId_workshopId_key" ON "workshop_responses"("diagnosticRequestId", "workshopId");

-- CreateIndex
CREATE INDEX "diagnostic_parts_diagnosisId_idx" ON "diagnostic_parts"("diagnosisId");

-- CreateIndex
CREATE INDEX "intervention_steps_workOrderId_idx" ON "intervention_steps"("workOrderId");

-- CreateIndex
CREATE UNIQUE INDEX "intervention_steps_workOrderId_type_key" ON "intervention_steps"("workOrderId", "type");

-- CreateIndex
CREATE INDEX "intervention_photos_interventionStepId_idx" ON "intervention_photos"("interventionStepId");

-- CreateIndex
CREATE UNIQUE INDEX "satisfaction_surveys_workOrderId_key" ON "satisfaction_surveys"("workOrderId");

-- CreateIndex
CREATE INDEX "satisfaction_surveys_clientId_idx" ON "satisfaction_surveys"("clientId");

-- AddForeignKey
ALTER TABLE "workshop_responses" ADD CONSTRAINT "workshop_responses_diagnosticRequestId_fkey" FOREIGN KEY ("diagnosticRequestId") REFERENCES "diagnostic_requests"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workshop_responses" ADD CONSTRAINT "workshop_responses_workshopId_fkey" FOREIGN KEY ("workshopId") REFERENCES "workshops"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "diagnostic_parts" ADD CONSTRAINT "diagnostic_parts_diagnosisId_fkey" FOREIGN KEY ("diagnosisId") REFERENCES "diagnoses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "intervention_steps" ADD CONSTRAINT "intervention_steps_workOrderId_fkey" FOREIGN KEY ("workOrderId") REFERENCES "work_orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "intervention_photos" ADD CONSTRAINT "intervention_photos_interventionStepId_fkey" FOREIGN KEY ("interventionStepId") REFERENCES "intervention_steps"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "satisfaction_surveys" ADD CONSTRAINT "satisfaction_surveys_workOrderId_fkey" FOREIGN KEY ("workOrderId") REFERENCES "work_orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "satisfaction_surveys" ADD CONSTRAINT "satisfaction_surveys_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
