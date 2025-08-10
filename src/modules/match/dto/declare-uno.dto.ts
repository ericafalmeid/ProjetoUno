import { IsString } from 'class-validator';

export class DeclareUnoDto {
  @IsString()
  userId: string;
}

