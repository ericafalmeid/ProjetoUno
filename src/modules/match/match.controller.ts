import {
  Controller,
  Post,
  Get,
  Body,
  Param,
  HttpCode,
  HttpStatus,
  BadRequestException,
  NotFoundException,
  UseGuards,
} from '@nestjs/common';
import { MatchService } from './match.service';
import { Match, Player, Card, MatchStatus } from './match.model';
import { CreateMatchDto } from './dto/create-match.dto';
import { AddPlayerDto } from './dto/add-player.dto';
import { PlayCardDto } from './dto/play-card.dto';
import { DrawCardDto } from './dto/draw-card.dto';
import { DeclareUnoDto } from './dto/declare-uno.dto';
import { ChallengeUnoDto } from './dto/challenge-uno.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

class LeaveMatchDto {
  userId!: string;
}

@Controller('api/match')
export class MatchController {
  constructor(private readonly matchService: MatchService) {}

  @UseGuards(JwtAuthGuard)
  @Post()
  @HttpCode(HttpStatus.CREATED)
  async createMatch(@Body() dto: CreateMatchDto): Promise<Match> {
    return this.matchService.createMatch(dto);
  }

  @Post(':id/player')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  async addPlayer(
    @Param('id') matchId: string,
    @Body() dto: AddPlayerDto,
  ): Promise<void> {
    const match = await this.matchService.findMatchById(matchId);
    try {
      await this.matchService.addPlayer(match, dto.userId, dto.isOwner);
    } catch (e: any) {
      if (e instanceof NotFoundException) throw e;
      throw new BadRequestException(e.message);
    }
  }

  @UseGuards(JwtAuthGuard)
  @Post(':id/start')
  @HttpCode(HttpStatus.NO_CONTENT)
  async startMatch(@Param('id') matchId: string): Promise<void> {
    const match = await this.matchService.findMatchById(matchId);
    try {
      await this.matchService.startMatch(match);
    } catch (e: any) {
      if (e instanceof NotFoundException) throw e;
      throw new BadRequestException(e.message);
    }
  }

  @UseGuards(JwtAuthGuard)
  @Post(':id/playCard')
  @HttpCode(HttpStatus.NO_CONTENT)
  async playCard(
    @Param('id') matchId: string,
    @Body() dto: PlayCardDto,
  ): Promise<void> {
    const match = await this.matchService.findMatchById(matchId);
    try {
      await this.matchService.playCard(
        match,
        dto.userId,
        dto.cardId,
        dto.chosenColor,
      );
    } catch (e: any) {
      if (e instanceof NotFoundException) throw e;
      throw new BadRequestException(e.message);
    }
  }

  @UseGuards(JwtAuthGuard)
  @Post(':id/drawCard')
  async drawCard(
    @Param('id') matchId: string,
    @Body() dto: DrawCardDto,
  ): Promise<Card[]> {
    const match = await this.matchService.findMatchById(matchId);
    try {
      return this.matchService.drawCard(match, dto.userId);
    } catch (e: any) {
      if (e instanceof NotFoundException) throw e;
      throw new BadRequestException(e.message);
    }
  }

  @UseGuards(JwtAuthGuard)
  @Post(':id/declareUno')
  @HttpCode(HttpStatus.NO_CONTENT)
  async declareUno(
    @Param('id') matchId: string,
    @Body() dto: DeclareUnoDto,
  ): Promise<void> {
    const match = await this.matchService.findMatchById(matchId);
    try {
      this.matchService.declareUno(match, dto.userId);
    } catch (e: any) {
      if (e instanceof NotFoundException) throw e;
      throw new BadRequestException(e.message);
    }
  }

  @UseGuards(JwtAuthGuard)
  @Post(':id/challenge-uno')
  @HttpCode(HttpStatus.OK)
  async challengeUno(
    @Param('id') matchId: string,
    @Body() dto: ChallengeUnoDto,
  ): Promise<{ message: string; nextPlayer?: string }> {
    try {
      const match = await this.matchService.findMatchById(matchId);
      return this.matchService.challengeUno(
        match,
        dto.challenger,
        dto.challengedPlayer,
      );
    } catch (e: any) {
      if (e instanceof NotFoundException) throw e;
      throw new BadRequestException({
        message: e.message,
      });
    }
  }

  @UseGuards(JwtAuthGuard)
  @Post(':id/leave')
  @HttpCode(HttpStatus.NO_CONTENT)
  async leaveMatch(
    @Param('id') matchId: string,
    @Body() dto: LeaveMatchDto,
  ): Promise<void> {
    try {
      await this.matchService.leaveMatch(matchId, dto.userId);
    } catch (e: any) {
      if (e instanceof NotFoundException) throw e;
      throw new BadRequestException(e.message);
    }
  }

  @UseGuards(JwtAuthGuard)
  @Post(':id/finish')
  @HttpCode(HttpStatus.OK)
  async finishMatch(@Param('id') matchId: string): Promise<Match> {
    try {
      return await this.matchService.finishMatch(matchId);
    } catch (e: any) {
      if (e instanceof NotFoundException) throw e;
      throw new BadRequestException(e.message);
    }
  }

  @UseGuards(JwtAuthGuard)
  @Get(':id')
  async getMatch(@Param('id') matchId: string): Promise<Match> {
    return this.matchService.findMatchById(matchId);
  }

  @UseGuards(JwtAuthGuard)
  @Get(':id/state')
  async getState(@Param('id') matchId: string) {
    return this.matchService.getGameState(matchId);
  }

  @UseGuards(JwtAuthGuard)
  @Get(':id/players')
  async listPlayers(@Param('id') matchId: string): Promise<Player[]> {
    const match = await this.matchService.findMatchById(matchId);
    return match.players;
  }

  @UseGuards(JwtAuthGuard)
  @Get(':id/hand/:userId')
  async getHand(
    @Param('id') matchId: string,
    @Param('userId') userId: string,
  ): Promise<Card[]> {
    const match = await this.matchService.findMatchById(matchId);
    const p = match.players.find((x) => x.userId === userId);
    if (!p) throw new NotFoundException('Jogador não encontrado');
    return p.hand;
  }

  @UseGuards(JwtAuthGuard)
  @Get(':id/isTurn/:userId')
  async isPlayerTurn(
    @Param('id') matchId: string,
    @Param('userId') userId: string,
  ): Promise<{ yourTurn: boolean }> {
    const match = await this.matchService.findMatchById(matchId);
    return { yourTurn: this.matchService.isPlayerTurn(match, userId) };
  }

  @UseGuards(JwtAuthGuard)
  @Get(':id/currentPlayer')
  async getCurrentPlayer(@Param('id') matchId: string): Promise<Player> {
    const match = await this.matchService.findMatchById(matchId);
    return this.matchService.getCurrentPlayer(match);
  }

  @UseGuards(JwtAuthGuard)
  @Get(':id/topDiscard')
  async getTopDiscard(@Param('id') matchId: string): Promise<Card | null> {
    const match = await this.matchService.findMatchById(matchId);
    return this.matchService.getTopDiscardCard(match);
  }

  @UseGuards(JwtAuthGuard)
  @Get(':id/current/validCards')
  async getCurrentValidCards(@Param('id') matchId: string): Promise<Card[]> {
    const match = await this.matchService.findMatchById(matchId);
    return this.matchService.getCurrentPlayerValidCards(match);
  }

  @UseGuards(JwtAuthGuard)
  @Get(':id/game-result')
  async getGameResult(@Param('id') matchId: string): Promise<{
    message: string;
    scores: Record<string, number>;
  }> {
    const match = await this.matchService.findMatchById(matchId);
    const scores = this.matchService.calculateFinalScores(match);

    if (match.status === MatchStatus.FINISHED) {
      const winner = match.players.find((p) => p.hand.length === 0);
      return {
        message: winner
          ? `${winner.userId} has won the game!`
          : 'Game finished!',
        scores,
      };
    }
    return {
      message: 'Current scores for the ongoing match.',
      scores,
    };
  }

  @UseGuards(JwtAuthGuard)
  @Get(':id/history')
  getGameHistory(@Param('id') matchId: string): {
    history: Array<{ player: string; action: string }>;
  } {
    const history = this.matchService.getGameHistory(matchId);
    return {
      history: history.map((action) => ({
        player: action.player,
        action: action.action,
      })),
    };
  }
}
