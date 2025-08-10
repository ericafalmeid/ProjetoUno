import { IsString, IsOptional, IsBoolean } from 'class-validator';

export class AddPlayerDto {
  @IsString()
  userId: string;

  @IsOptional()
  @IsBoolean()
  isOwner?: boolean = false;
}
