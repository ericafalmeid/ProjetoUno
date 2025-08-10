import { IsString } from 'class-validator';

export class DrawCardDto {
  @IsString()
  userId: string;
}

