import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { InterventionStepType } from '@prisma/client';

export class CreateInterventionStepDto {
  @ApiProperty({ enum: InterventionStepType })
  @IsEnum(InterventionStepType)
  type: InterventionStepType;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;
}
