import { Injectable, NotFoundException } from '@nestjs/common';
import { Card } from '../card/card.model';
import { CardService } from '../card/card.service';
import { Match, Player, MatchStatus, PlayDirection, CardEffect } from './match.model';
import { MatchRepository } from './match.repository';
import { CreateMatchDto } from './dto/create-match.dto';

@Injectable()
export class MatchService {
  private matches: Match[] = [];

  constructor(
    private readonly cardService: CardService,
    private readonly matchRepository: MatchRepository
  ) {}

  /** Cria partida */
  public async createMatch(createMatchDto: CreateMatchDto): Promise<Match> {
    const match = await this.matchRepository.create(createMatchDto);
    this.matches.push(match);
    return match;
  }

  /** Busca partida (cache + repo) */
  public async findMatchById(matchId: string): Promise<Match> {
    const cached = this.matches.find(m => m.id === matchId);
    if (cached) return cached;

    const found = await this.matchRepository.findById(matchId);
    if (!found) throw new NotFoundException('Partida não encontrada');

    this.matches.push(found);
    return found;
  }

  /** Adiciona jogador */
  public async addPlayer(match: Match, userId: string, isOwner = false): Promise<void> {
    if (match.status !== MatchStatus.WAITING) {
      throw new Error('Não é possível adicionar jogadores a uma partida em andamento');
    }
    if (match.players.length >= match.max_players) {
      throw new Error('Partida já está cheia');
    }
    if (match.players.some(p => p.userId === userId)) {
      throw new Error('Jogador já está na partida');
    }

    await this.matchRepository.addPlayer(match.id, userId, isOwner);
    match.players.push({ userId, hand: [], spokeUno: false, isOwner });
    match.updatedAt = new Date();
  }

  /** Inicia partida — agora persiste primeiro, depois marca o cache */
  public async startMatch(match: Match): Promise<void> {
    if (match.status !== MatchStatus.WAITING) throw new Error('Partida já foi iniciada');
    if (match.players.length < 2) throw new Error('É necessário pelo menos 2 jogadores para iniciar a partida');

    // Prepara jogo (distribui cartas / primeira carta / efeitos)
    this.initializeGame(match);

    // Só persiste campos que existem no DB
    const startedAt = new Date();
    const updatedAt = new Date();

   
    await this.matchRepository.update(match.id, {
      status: MatchStatus.IN_PROGRESS,
      started_at: startedAt,
      updatedAt,
    });

    // Se chegou aqui, o update deu certo — agora atualiza o objeto em memória
    match.status = MatchStatus.IN_PROGRESS;
    match.started_at = startedAt;
    match.updatedAt = updatedAt;
  }

  /** Inicializa deck/mãos/primeira carta */
  private initializeGame(match: Match) {
    match.deck = this.cardService.getDeck();
    match.discardPile = [];
    match.players.forEach(p => (p.hand = []));

    // 7 cartas por jogador
    for (let i = 0; i < 7; i++) {
      for (const player of match.players) {
        const c = match.deck.pop();
        if (c) player.hand.push(c);
      }
    }

    // Primeira carta do descarte — evita Wild no topo inicial
    let first = match.deck.pop()!;
    while (this.isWildCard(first) && match.deck.length > 0) {
      this.cardService.shuffleCards(match.deck); // pode ser no-op nos testes
      match.deck.unshift(first);                 // evita loop quando shuffle é no-op
      first = match.deck.pop()!;
    }
    match.discardPile.push(first);
    match.lastPlayedCard = first;

    // Aplica efeito inicial (se houver)
    const effect = this.getCardEffect(first);
    if (effect.skipTurn || effect.reverseDirection || effect.drawCards) {
      this.applyCardEffect(match, effect, /*onStart*/ true);
    }

    match.currentPlayerIndex = 0;
    match.direction = PlayDirection.CLOCKWISE;
    match.drawStack = 0;
  }

  /** Pode jogar esta carta? */
  public canPlayCard(
    card: Card,
    lastPlayedCard: Card | null | undefined,
    chosenColor?: 'RED' | 'YELLOW' | 'GREEN' | 'BLUE'
  ): boolean {
    if (this.isWildCard(card)) return true;
    if (!lastPlayedCard) return true;

    if (this.isWildCard(lastPlayedCard) && chosenColor) {
      return card.color === chosenColor;
    }
    return card.color === lastPlayedCard.color || card.value === lastPlayedCard.value;
  }

  /** É carta de ação? (10..14) */
  public isActionCard(card: Card): boolean {
    return [10, 11, 12, 13, 14].includes(card.value);
  }

  /** Mapeamento de efeitos */
  public getCardEffect(card: Card): CardEffect {
    const v = card.value;
    const effect: CardEffect = {};
    switch (v) {
      case 10: effect.skipTurn = true; effect.drawCards = 2; break; // +2 + Skip
      case 11: effect.skipTurn = true; break;                       // Skip
      case 12: effect.reverseDirection = true; break;               // Reverse
      case 13: effect.chooseColor = true; break;                    // Wild
      case 14: effect.chooseColor = true; effect.drawCards = 4; effect.skipTurn = true; break; // Wild +4 + Skip
    }
    return effect;
  }

  private isWildCard(card: Card): boolean {
    return card.value === 13 || card.value === 14;
  }

  /** Jogar carta */
  public async playCard(
    match: Match,
    userId: string,
    cardId: number,
    chosenColor?: 'RED' | 'YELLOW' | 'GREEN' | 'BLUE'
  ): Promise<void> {
    if (match.status !== MatchStatus.IN_PROGRESS) {
      throw new Error('Partida não está em andamento');
    }
    const current = match.players[match.currentPlayerIndex];
    if (!current || current.userId !== userId) {
      throw new Error('Não é a vez deste jogador');
    }

    const card = current.hand.find(c => c.id === cardId);
    if (!card) throw new Error('Jogador não possui esta carta');
    if (!this.canPlayCard(card, match.lastPlayedCard, chosenColor)) {
      throw new Error('Esta carta não pode ser jogada');
    }

    // Remove da mão
    current.hand = current.hand.filter(c => c.id !== cardId);

    // Ajusta cor se for wild com cor escolhida
    let toDiscard = card;
    const effect = this.getCardEffect(card);
    if (effect.chooseColor && chosenColor) {
      toDiscard = { ...card, color: chosenColor };
    }

    // Descarte
    match.discardPile.push(toDiscard);
    match.lastPlayedCard = toDiscard;

    // Vitória
    if (current.hand.length === 0) {
      const finishedAt = new Date();
      await this.matchRepository.update(match.id, {
        status: MatchStatus.FINISHED,
        finished_at: finishedAt,
        updatedAt: finishedAt,
      });
      match.status = MatchStatus.FINISHED;
      match.finished_at = finishedAt;
      match.updatedAt = finishedAt;
      return;
    }

    // Efeito e vez
    this.applyCardEffect(match, effect);
    this.advanceTurn(match);

    match.updatedAt = new Date();
    await this.matchRepository.update(match.id, { updatedAt: match.updatedAt });
  }

  /** Comprar 1 (regra dos testes) */
  public drawCard(match: Match, userId: string): void {
    if (match.status !== MatchStatus.IN_PROGRESS) {
      throw new Error('Partida não está em andamento');
    }
    const current = match.players[match.currentPlayerIndex];
    if (!current || current.userId !== userId) {
      throw new Error('Não é a vez deste jogador');
    }

    // Penalidade acumulada
    if (match.drawStack > 0) {
      for (let i = 0; i < match.drawStack; i++) {
        if (match.deck.length === 0) this.reshuffleFromDiscard(match);
        const c = match.deck.pop();
        if (c) current.hand.push(c);
      }
      match.drawStack = 0;
      this.advanceTurn(match);
      match.updatedAt = new Date();
      return;
    }

    // Se tem jogável, não pode comprar
    const playable = current.hand.some(c => this.canPlayCard(c, match.lastPlayedCard!));
    if (playable) {
      throw new Error('Jogador possui cartas jogáveis e não pode comprar');
    }

    // Compra 1
    if (match.deck.length === 0) this.reshuffleFromDiscard(match);
    const drawn = match.deck.pop();
    if (drawn) {
      if (this.canPlayCard(drawn, match.lastPlayedCard!)) {
        const effect = this.getCardEffect(drawn);
        match.discardPile.push(drawn);
        match.lastPlayedCard = drawn;
        this.applyCardEffect(match, effect);
        this.advanceTurn(match);
      } else {
        current.hand.push(drawn);
        this.advanceTurn(match);
      }
    }

    match.updatedAt = new Date();
  }

  /** Reembaralha descarte (exceto topo) no deck; mantém topo */
  private reshuffleFromDiscard(match: Match) {
    if (match.discardPile.length <= 1) return;
    const top = match.discardPile.pop()!;
    const pool = [...match.discardPile];
    this.cardService.shuffleCards(pool);
    match.deck = pool;
    match.discardPile = [top];
  }

  /** Aplica efeito da carta */
  private applyCardEffect(match: Match, effect: CardEffect, onStart = false) {
    if (effect.reverseDirection) {
      match.direction =
        match.direction === PlayDirection.CLOCKWISE
          ? PlayDirection.COUNTER_CLOCKWISE
          : PlayDirection.CLOCKWISE;

      // Em 2 jogadores, reverse atua como skip
      if (match.players.length === 2 && !onStart) {
        this.advanceTurn(match);
      }
    }

    if (effect.skipTurn && !onStart) {
      this.advanceTurn(match);
    }

    if (effect.drawCards && effect.drawCards > 0) {
      match.drawStack += effect.drawCards;
    }
  }

  /** Avança a vez conforme direção */
  private advanceTurn(match: Match) {
    const step = match.direction === PlayDirection.CLOCKWISE ? 1 : -1;
    const len = match.players.length;
    match.currentPlayerIndex = (match.currentPlayerIndex + step + len) % len;
  }

  /** Declara UNO */
  public declareUno(match: Match, userId: string): void {
    const player = match.players.find(p => p.userId === userId);
    if (!player) throw new NotFoundException('Jogador não encontrado');
    if (player.hand.length !== 1) {
      throw new Error('Jogador não pode declarar UNO');
    }
    player.spokeUno = true;
    match.updatedAt = new Date();
  }

  /** Cartas jogáveis por usuário */
  public getPlayableCards(match: Match, userId: string): Card[] {
    const player = match.players.find(p => p.userId === userId);
    if (!player) return [];
    return player.hand.filter(c => this.canPlayCard(c, match.lastPlayedCard!));
  }

  /** É a vez do jogador? */
  public isPlayerTurn(match: Match, userId: string): boolean {
    const current = match.players[match.currentPlayerIndex];
    return current.userId === userId;
  }

  /** Sair de partida */
  public async leaveMatch(matchId: string, userId: string): Promise<Match> {
    const match = await this.findMatchById(matchId);
    try { await this.matchRepository.removePlayer(matchId, userId); } catch {}

    const idx = match.players.findIndex(p => p.userId === userId);
    if (idx !== -1) {
      match.players.splice(idx, 1);

      if (match.players.length === 0) {
        await this.finishMatch(matchId);
        return match;
      }

      if (idx === match.currentPlayerIndex) {
        match.currentPlayerIndex = match.currentPlayerIndex % match.players.length;
      } else if (idx < match.currentPlayerIndex) {
        match.currentPlayerIndex = Math.max(0, match.currentPlayerIndex - 1);
      }
    }

    match.updatedAt = new Date();
    return match;
  }

  /** Finaliza partida */
  public async finishMatch(matchId: string): Promise<Match> {
    const match = await this.findMatchById(matchId);
    const finishedAt = new Date();
    match.status = MatchStatus.FINISHED;
    match.finished_at = finishedAt;
    match.updatedAt = finishedAt;

    if ((this.matchRepository as any).updateMatchStatus) {
      await (this.matchRepository as any).updateMatchStatus(matchId, MatchStatus.FINISHED, finishedAt);
    } else {
      await this.matchRepository.update(match.id, {
        status: match.status,
        finished_at: finishedAt,
        updatedAt: finishedAt,
      });
    }
    return match;
  }

  /** Estado atual do jogo */
  public async getGameState(matchId: string): Promise<{
    id: string;
    code: string;
    status: MatchStatus;
    players: number;
    currentPlayer?: Player;
    direction: PlayDirection;
    drawStack: number;
    topDiscard?: Card | null;
    lastPlayedCard?: Card | null;
    started_at?: Date;
    finished_at?: Date;
  }> {
    const match = await this.findMatchById(matchId);
    return {
      id: match.id,
      code: match.code,
      status: match.status,
      players: match.players.length,
      currentPlayer: match.players[match.currentPlayerIndex],
      direction: match.direction,
      drawStack: match.drawStack,
      topDiscard: this.getTopDiscardCard(match),
      lastPlayedCard: match.lastPlayedCard ?? null,
      started_at: match.started_at,
      finished_at: match.finished_at,
    };
  }

  /** Jogador atual */
  public getCurrentPlayer(match: Match): Player {
    return match.players[match.currentPlayerIndex];
  }

  /** Topo do descarte */
  public getTopDiscardCard(match: Match): Card | null {
    if (!match.discardPile || match.discardPile.length === 0) return null;
    return match.discardPile[match.discardPile.length - 1];
  }

  /** Cartas válidas do jogador da vez */
  public getCurrentPlayerValidCards(match: Match): Card[] {
    const current = this.getCurrentPlayer(match);
    return this.getPlayableCards(match, current.userId);
  }
}
