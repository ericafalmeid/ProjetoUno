import { Controller, Get, Param, Post, Body, UseGuards } from '@nestjs/common';
import { RoundService } from './round.service';
import { CreateRoundDto } from './dto/round.model.dto';
import { Round } from './round.model';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@Controller('rounds')
export class RoundController {
  constructor(private readonly roundService: RoundService) {}

  @UseGuards(JwtAuthGuard)
  @Get('history/:userMatchId')
  async getHistory(
    @Param('userMatchId') userMatchId: number,
  ): Promise<Round[]> {
    return this.roundService.getHistoryByUserMatch(Number(userMatchId));
  }

  @UseGuards(JwtAuthGuard)
  @Post('/create')
  async createRound(@Body() roundData: CreateRoundDto): Promise<Round> {
    return this.roundService.createRound(roundData);
  }
}
