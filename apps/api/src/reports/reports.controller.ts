import { Controller, Get, Query, UseGuards, Res, StreamableFile } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import type { Response } from 'express';
import { Role } from '@prisma/client';
import { ReportsService } from './reports.service';
import { ExcelGeneratorService, PdfGeneratorService } from './export';
import { ReportQueryDto, ExportReportQueryDto } from './dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@ApiTags('Reports')
@Controller('reports')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.SUPER_ADMIN, Role.WORKSHOP_ADMIN, Role.SUPPLIER_ADMIN)
@ApiBearerAuth()
export class ReportsController {
  constructor(
    private reports: ReportsService,
    private excelGenerator: ExcelGeneratorService,
    private pdfGenerator: PdfGeneratorService,
  ) {}

  @Get('summary')
  @ApiOperation({ summary: 'Reporte gerencial resumen (scope por rol)' })
  getSummary(
    @CurrentUser('id') userId: string,
    @CurrentUser('role') role: Role,
    @Query() query: ReportQueryDto,
  ) {
    return this.reports.getSummary(userId, role, query);
  }

  @Get('summary/export')
  @ApiOperation({ summary: 'Exportar reporte gerencial resumen (xlsx/pdf)' })
  async exportSummary(
    @CurrentUser('id') userId: string,
    @CurrentUser('role') role: Role,
    @Query() query: ExportReportQueryDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    const doc = await this.reports.exportSummary(userId, role, query);

    const dateSuffix = new Date().toISOString().slice(0, 10);
    const buffer =
      query.format === 'xlsx'
        ? await this.excelGenerator.generate(doc)
        : await this.pdfGenerator.generate(doc);

    const contentType =
      query.format === 'xlsx'
        ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        : 'application/pdf';

    res.set({
      'Content-Type': contentType,
      'Content-Disposition': `attachment; filename="reporte-resumen-${dateSuffix}.${query.format}"`,
    });

    return new StreamableFile(buffer);
  }
}
