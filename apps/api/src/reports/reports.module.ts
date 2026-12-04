import { Module } from '@nestjs/common';
import { ReportsController } from './reports.controller';
import { ReportsService } from './reports.service';
import { ExcelGeneratorService, PdfGeneratorService } from './export';

@Module({
  controllers: [ReportsController],
  providers: [ReportsService, ExcelGeneratorService, PdfGeneratorService],
  exports: [ReportsService, ExcelGeneratorService, PdfGeneratorService],
})
export class ReportsModule {}
