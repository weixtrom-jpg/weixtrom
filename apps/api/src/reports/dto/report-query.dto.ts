import { IsOptional, IsDateString, IsString, IsIn } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class ReportQueryDto {
  @ApiPropertyOptional({ description: 'Fecha inicio del rango (ISO 8601)' })
  @IsOptional()
  @IsDateString({}, { message: 'Fecha inicio debe ser ISO 8601 válida' })
  from?: string;

  @ApiPropertyOptional({ description: 'Fecha fin del rango (ISO 8601)' })
  @IsOptional()
  @IsDateString({}, { message: 'Fecha fin debe ser ISO 8601 válida' })
  to?: string;

  // WX-092/093/094: estos dos campos existen únicamente para que el
  // ValidationPipe (whitelist + forbidNonWhitelisted) no rechace la request
  // cuando un WORKSHOP_ADMIN/SUPPLIER_ADMIN manda estos query params.
  // El service NUNCA los lee para decidir el scope: el workshopId/supplierId
  // real siempre se deriva del usuario autenticado (JWT). Ver
  // ReportsService.getSummary — un intento de escalamiento queda ignorado,
  // nunca en 400 ni en 500.
  @ApiPropertyOptional({
    description: 'Ignorado para WORKSHOP_ADMIN/SUPPLIER_ADMIN — el scope se deriva del JWT',
  })
  @IsOptional()
  @IsString()
  workshopId?: string;

  @ApiPropertyOptional({
    description: 'Ignorado para WORKSHOP_ADMIN/SUPPLIER_ADMIN — el scope se deriva del JWT',
  })
  @IsOptional()
  @IsString()
  supplierId?: string;
}

export class ExportReportQueryDto extends ReportQueryDto {
  @ApiPropertyOptional({ enum: ['xlsx', 'pdf'], description: 'Formato de exportación' })
  @IsIn(['xlsx', 'pdf'], { message: 'El formato debe ser "xlsx" o "pdf"' })
  format: 'xlsx' | 'pdf';
}
