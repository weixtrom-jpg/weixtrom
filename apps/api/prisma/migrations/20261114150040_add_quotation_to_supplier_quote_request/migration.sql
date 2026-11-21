-- AlterTable
ALTER TABLE "supplier_quote_requests" ADD COLUMN     "quotationId" TEXT;

-- CreateIndex
CREATE INDEX "supplier_quote_requests_quotationId_idx" ON "supplier_quote_requests"("quotationId");

-- AddForeignKey
ALTER TABLE "supplier_quote_requests" ADD CONSTRAINT "supplier_quote_requests_quotationId_fkey" FOREIGN KEY ("quotationId") REFERENCES "quotations"("id") ON DELETE SET NULL ON UPDATE CASCADE;
