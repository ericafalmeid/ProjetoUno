import { IsOptional, IsString, IsNumber, Min, Max } from 'class-validator';

export class CreateMatchDto {
  @IsOptional()
  @IsString()
  password?: string;

  @IsOptional()
  @IsNumber()
  @Min(2)
  @Max(10)
  max_players?: number = 4;
}
