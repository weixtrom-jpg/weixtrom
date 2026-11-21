import { IsString, IsNotEmpty } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class AssignTechnicianDto {
  @ApiProperty({ description: 'ID del tecnico a asignar' })
  @IsString()
  @IsNotEmpty()
  technicianId: string;
}
