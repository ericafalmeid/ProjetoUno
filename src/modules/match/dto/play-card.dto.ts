import { IsString, IsNumber, IsOptional, IsIn } from 'class-validator';

export class PlayCardDto {
  @IsString()
  userId: string;

  @IsNumber()
  cardId: number;

  @IsOptional()
  @IsString()
  @IsIn(['RED', 'YELLOW', 'GREEN', 'BLUE'])
  chosenColor?: 'RED' | 'YELLOW' | 'GREEN' | 'BLUE';
}

