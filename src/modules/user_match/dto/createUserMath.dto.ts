import { IsBoolean, IsOptional, IsString } from 'class-validator';

export class CreateUserMatchDto {
  @IsString()
  user_id: string;

  @IsString()
  match_id: string;

  @IsBoolean()
  owner: boolean;

  @IsBoolean()
  @IsOptional()
  spoke_uno?: boolean;
}
