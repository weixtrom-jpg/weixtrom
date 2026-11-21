import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { InterventionStepStatus } from '@prisma/client';

export class UpdateInterventionStepDto {
  @ApiProperty({ enum: InterventionStepStatus })
  @IsEnum(InterventionStepStatus)
  status: InterventionStepStatus;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;
}
