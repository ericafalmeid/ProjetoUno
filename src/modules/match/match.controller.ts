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
} from '@nestjs/common';
import { MatchService } from './match.service';
import { Match, Player, Card } from './match.model';
import { CreateMatchDto } from './dto/create-match.dto';
import { AddPlayerDto } from './dto/add-player.dto';
import { PlayCardDto } from './dto/play-card.dto';
import { DrawCardDto } from './dto/draw-card.dto';
import { DeclareUnoDto } from './dto/declare-uno.dto';

class LeaveMatchDto {
  userId!: string;
}

@Controller('api/match')
export class MatchController {
  constructor(private readonly matchService: MatchService) {}

  /** Cria nova partida */
  @Post()
  @HttpCode(HttpStatus.CREATED)
  async createMatch(@Body() dto: CreateMatchDto): Promise<Match> {
    return this.matchService.createMatch(dto);
  }

  /** Adiciona jogador */
  @Post(':id/player')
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

  /** Inicia partida */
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

  /** Joga carta */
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

  /** Compra 1 carta (body { userId }) */
  @Post(':id/drawCard')
  @HttpCode(HttpStatus.NO_CONTENT)
  async drawCard(
    @Param('id') matchId: string,
    @Body() dto: DrawCardDto,
  ): Promise<void> {
    const match = await this.matchService.findMatchById(matchId);
    try {
      this.matchService.drawCard(match, dto.userId);
    } catch (e: any) {
      if (e instanceof NotFoundException) throw e;
      throw new BadRequestException(e.message);
    }
  }

  /** Declara UNO (body { userId }) */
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

  /** Sair do jogo (body { userId }) */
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

  /** Terminar jogo (retorna Match) */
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

  /** Status completo da partida */
  @Get(':id')
  async getMatch(@Param('id') matchId: string): Promise<Match> {
    return this.matchService.findMatchById(matchId);
  }

  /** Status básico da partida */
  @Get(':id/status')
  async getMatchStatus(@Param('id') matchId: string): Promise<Match> {
    return this.matchService.findMatchById(matchId);
  }

  /** Estado atual do jogo (topo, jogador da vez, etc.) */
  @Get(':id/state')
  async getState(@Param('id') matchId: string) {
    return this.matchService.getGameState(matchId);
  }

  /** Lista jogadores */
  @Get(':id/players')
  async listPlayers(@Param('id') matchId: string): Promise<Player[]> {
    const match = await this.matchService.findMatchById(matchId);
    return match.players;
  }

  /** Mão de um jogador específico */
  @Get(':id/hand/:userId')
  async getHand(
    @Param('id') matchId: string,
    @Param('userId') userId: string,
  ): Promise<Card[]> {
    const match = await this.matchService.findMatchById(matchId);
    const p = match.players.find(x => x.userId === userId);
    if (!p) throw new NotFoundException('Jogador não encontrado');
    return p.hand;
  }

  /** Cartas jogáveis (por usuário) */
  @Get(':id/playable/:userId')
  async getPlayable(
    @Param('id') matchId: string,
    @Param('userId') userId: string,
  ): Promise<Card[]> {
    const match = await this.matchService.findMatchById(matchId);
    return this.matchService.getPlayableCards(match, userId);
  }

  /** Verifica vez (true/false) */
  @Get(':id/isTurn/:userId')
  async isPlayerTurn(
    @Param('id') matchId: string,
    @Param('userId') userId: string,
  ): Promise<{ yourTurn: boolean }> {
    const match = await this.matchService.findMatchById(matchId);
    return { yourTurn: this.matchService.isPlayerTurn(match, userId) };
  }

  /** Jogador atual da vez */
  @Get(':id/currentPlayer')
  async getCurrentPlayer(@Param('id') matchId: string): Promise<Player> {
    const match = await this.matchService.findMatchById(matchId);
    return this.matchService.getCurrentPlayer(match);
  }

  /** Carta do topo da pilha de descarte */
  @Get(':id/topDiscard')
  async getTopDiscard(@Param('id') matchId: string): Promise<Card | null> {
    const match = await this.matchService.findMatchById(matchId);
    return this.matchService.getTopDiscardCard(match);
  }

  /** Cartas válidas para o jogador da vez */
  @Get(':id/current/validCards')
  async getCurrentValidCards(@Param('id') matchId: string): Promise<Card[]> {
    const match = await this.matchService.findMatchById(matchId);
    return this.matchService.getCurrentPlayerValidCards(match);
  }
}

