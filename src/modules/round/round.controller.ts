import { Controller, Get, Param, Post, Body } from '@nestjs/common';
import { RoundService } from './round.service';
import { CreateRoundDto } from './dto/round.model.dto';
import { Round } from './round.model';

@Controller('rounds')
export class RoundController {
  constructor(private readonly roundService: RoundService) {}

  @Get('history/:userMatchId')
  async getHistory(
    @Param('userMatchId') userMatchId: number,
  ): Promise<Round[]> {
    return this.roundService.getHistoryByUserMatch(Number(userMatchId));
  }

  @Post('/create')
  async createRound(@Body() roundData: CreateRoundDto): Promise<Round> {
    return this.roundService.createRound(roundData);
  }
}
