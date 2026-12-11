import { IsString, IsOptional, IsDateString, IsDecimal, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class RespondDiagnosticDto {
  @ApiProperty({
    description: 'Precio estimado que propone el taller',
    example: '150000.00',
  })
  @IsDecimal({ decimal_digits: '0,2' }, { message: 'El precio estimado debe tener máximo 2 decimales' })
  estimatedPrice: string;

  @ApiProperty({
    example: '2026-11-20T10:00:00.000Z',
    description: 'Fecha propuesta por el taller (ISO 8601)',
  })
  @IsDateString({}, { message: 'La fecha propuesta debe ser una fecha ISO válida' })
  proposedDate: string;

  @ApiProperty({
    required: false,
    example: '8:00 AM - 10:00 AM',
    description: 'Franja horaria propuesta',
  })
  @IsOptional()
  @IsString({ message: 'La franja horaria debe ser texto' })
  @MaxLength(100, { message: 'La franja horaria no puede exceder 100 caracteres' })
  proposedTime?: string;

  @ApiProperty({
    required: false,
    example: 'Podemos atenderlo en la mañana',
    description: 'Comentario adicional del taller',
  })
  @IsOptional()
  @IsString({ message: 'El comentario debe ser texto' })
  @MaxLength(1000, { message: 'El comentario no puede exceder 1000 caracteres' })
  comment?: string;
}
