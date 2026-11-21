import { IsString, IsNotEmpty, IsOptional, IsEnum, IsDateString, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { ServiceCategory } from '@prisma/client';

const stripHtml = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.replace(/<[^>]*>/g, '').trim() : value;

export class CreateDiagnosticRequestDto {
  @ApiProperty({
    example: 'clxyz123abc',
    description: 'ID del vehículo a diagnosticar',
  })
  @IsString({ message: 'El vehicleId debe ser texto' })
  @IsNotEmpty({ message: 'El vehicleId es obligatorio' })
  vehicleId: string;

  @ApiProperty({
    example: 'El motor hace un ruido extraño al acelerar',
    description: 'Descripción del problema o síntoma',
  })
  @Transform(stripHtml)
  @IsString({ message: 'La descripción debe ser texto' })
  @IsNotEmpty({ message: 'La descripción es obligatoria' })
  @MaxLength(2000, { message: 'La descripción no puede exceder 2000 caracteres' })
  description: string;

  @ApiProperty({
    required: false,
    enum: ServiceCategory,
    example: 'BRAKES',
    description: 'Categoría del servicio solicitado',
  })
  @IsOptional()
  @IsEnum(ServiceCategory, { message: 'Categoría de servicio inválida' })
  serviceCategory?: ServiceCategory;

  @ApiProperty({
    required: false,
    example: 'Lunes a viernes de 8am a 5pm',
    description: 'Disponibilidad del cliente en texto libre',
  })
  @IsOptional()
  @IsString({ message: 'La disponibilidad debe ser texto' })
  @MaxLength(500, { message: 'La disponibilidad no puede exceder 500 caracteres' })
  availabilityText?: string;

  @ApiProperty({
    required: false,
    example: '2026-11-20T10:00:00.000Z',
    description: 'Fecha preferida para el diagnóstico (ISO 8601)',
  })
  @IsOptional()
  @IsDateString({}, { message: 'La fecha preferida debe ser una fecha ISO válida' })
  preferredDate?: string;
}
