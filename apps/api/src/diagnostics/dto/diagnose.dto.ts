import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsArray,
  IsInt,
  IsNumber,
  Min,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';

const stripHtml = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.replace(/<[^>]*>/g, '').trim() : value;

export class DiagnosticPartDto {
  @ApiProperty({ example: 'Balatas delanteras', description: 'Nombre del repuesto' })
  @IsString({ message: 'El nombre del repuesto debe ser texto' })
  @IsNotEmpty({ message: 'El nombre del repuesto es obligatorio' })
  @MaxLength(200, { message: 'El nombre del repuesto no puede exceder 200 caracteres' })
  name: string;

  @ApiProperty({ example: 2, description: 'Cantidad requerida', default: 1 })
  @IsOptional()
  @IsInt({ message: 'La cantidad debe ser un número entero' })
  @Min(1, { message: 'La cantidad mínima es 1' })
  quantity?: number;
}

export class DiagnosisServiceDto {
  @ApiProperty({ example: 'Cambio de balatas', description: 'Nombre del servicio identificado' })
  @IsString({ message: 'El nombre del servicio debe ser texto' })
  @IsNotEmpty({ message: 'El nombre del servicio es obligatorio' })
  @MaxLength(200, { message: 'El nombre del servicio no puede exceder 200 caracteres' })
  name: string;
}

export class DiagnoseDto {
  @ApiProperty({
    example: 'Se detectó desgaste en las balatas y disco de freno delantero izquierdo.',
    description: 'Hallazgos del diagnóstico',
  })
  @Transform(stripHtml)
  @IsString({ message: 'Los hallazgos deben ser texto' })
  @IsNotEmpty({ message: 'Los hallazgos son obligatorios' })
  @MaxLength(5000, { message: 'Los hallazgos no pueden exceder 5000 caracteres' })
  findings: string;

  @ApiProperty({
    required: false,
    example: 'Reemplazar balatas y rectificar disco.',
    description: 'Recomendación del taller',
  })
  @IsOptional()
  @Transform(stripHtml)
  @IsString({ message: 'La recomendación debe ser texto' })
  @MaxLength(2000, { message: 'La recomendación no puede exceder 2000 caracteres' })
  recommendation?: string;

  @ApiProperty({
    required: false,
    type: [DiagnosticPartDto],
    description: 'Repuestos necesarios identificados en el diagnóstico',
  })
  @IsOptional()
  @IsArray({ message: 'Los repuestos deben ser un arreglo' })
  @ValidateNested({ each: true })
  @Type(() => DiagnosticPartDto)
  parts?: DiagnosticPartDto[];

  @ApiProperty({
    required: false,
    example: 3.5,
    description: 'Horas estimadas para realizar el servicio',
  })
  @IsOptional()
  @IsNumber({}, { message: 'Las horas estimadas deben ser un número' })
  @Min(0, { message: 'Las horas estimadas no pueden ser negativas' })
  estimatedHours?: number;

  @ApiProperty({
    required: false,
    type: [DiagnosisServiceDto],
    description: 'Lista de servicios identificados en el diagnóstico',
  })
  @IsOptional()
  @IsArray({ message: 'Los servicios deben ser un arreglo' })
  @ValidateNested({ each: true })
  @Type(() => DiagnosisServiceDto)
  services?: DiagnosisServiceDto[];
}
