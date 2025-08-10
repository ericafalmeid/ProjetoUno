import { IsArray, IsInt, Min, IsNumber } from 'class-validator';

export class CreateRoundDto {
  @IsNumber()
  user_match_id: number;

  @IsArray()
  hand: number[];

  @IsInt()
  @Min(0)
  score: number;

  @IsInt()
  @Min(1)
  round: number;
}
