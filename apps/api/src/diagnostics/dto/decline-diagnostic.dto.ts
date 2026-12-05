import { IsString, IsNotEmpty, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class DeclineDiagnosticDto {
  @ApiProperty({
    example: 'No contamos con disponibilidad esta semana',
    description: 'Motivo por el que el taller rechaza la solicitud',
  })
  @IsString({ message: 'El motivo debe ser texto' })
  @IsNotEmpty({ message: 'El motivo del rechazo es obligatorio' })
  @MaxLength(500, { message: 'El motivo no puede exceder 500 caracteres' })
  reason: string;
}
