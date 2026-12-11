import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsEnum,
  IsDateString,
  MaxLength,
  IsArray,
  ArrayMinSize,
  ArrayMaxSize,
} from 'class-validator';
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
  @MaxLength(200, { message: 'La descripción no puede exceder 200 caracteres' })
  description: string;

  @ApiProperty({
    enum: ServiceCategory,
    isArray: true,
    example: ['BRAKES', 'SUSPENSION'],
    description: 'Categorías del servicio solicitado (al menos una, máximo 8)',
  })
  @IsArray({ message: 'Las categorías de servicio deben ser un arreglo' })
  @ArrayMinSize(1, { message: 'Selecciona al menos un servicio' })
  @ArrayMaxSize(8, { message: 'No puedes seleccionar más de 8 categorías de servicio' })
  @IsEnum(ServiceCategory, { each: true, message: 'Categoría de servicio inválida' })
  serviceCategories: ServiceCategory[];

  @ApiProperty({
    required: false,
    example: 'Lunes a viernes de 8am a 5pm',
    description: 'Disponibilidad del cliente en texto libre',
  })
  @IsOptional()
  @IsString({ message: 'La disponibilidad debe ser texto' })
  @MaxLength(200, { message: 'La disponibilidad no puede exceder 200 caracteres' })
  availabilityText?: string;

  @ApiProperty({
    required: false,
    example: '2026-11-20T10:00:00.000Z',
    description: 'Fecha preferida para el diagnóstico (ISO 8601)',
  })
  @IsOptional()
  @IsDateString({}, { message: 'La fecha preferida debe ser una fecha ISO válida' })
  preferredDate?: string;

  @ApiProperty({
    required: false,
    type: [String],
    example: ['/uploads/diagnostics/abc.jpg'],
    description: 'URLs de fotos ya subidas (máximo 5)',
  })
  @IsOptional()
  @IsArray({ message: 'Las fotos deben ser un arreglo' })
  @ArrayMaxSize(5, { message: 'No puedes adjuntar más de 5 fotos' })
  @IsString({ each: true, message: 'Cada foto debe ser una URL en texto' })
  photoUrls?: string[];

  @ApiProperty({
    required: false,
    example: '/uploads/diagnostics/abc.mp4',
    description: 'URL del video ya subido (máximo 1)',
  })
  @IsOptional()
  @IsString({ message: 'El video debe ser una URL en texto' })
  videoUrl?: string;
}
