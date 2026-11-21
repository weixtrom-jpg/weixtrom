import { IsString, IsNotEmpty } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class SelectWorkshopDto {
  @ApiProperty({
    example: 'clxyz123abc',
    description: 'ID de la respuesta del taller seleccionado',
  })
  @IsString({ message: 'El workshopResponseId debe ser texto' })
  @IsNotEmpty({ message: 'El workshopResponseId es obligatorio' })
  workshopResponseId: string;
}
