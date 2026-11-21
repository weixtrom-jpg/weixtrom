import { IsString, IsNotEmpty, IsOptional, MaxLength, IsUrl } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class UploadStepPhotoDto {
  @ApiProperty({ description: 'URL de la foto subida' })
  @IsString()
  @IsNotEmpty()
  @IsUrl()
  url: string;

  @ApiProperty({ required: false, description: 'Descripcion de la foto' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  caption?: string;
}
