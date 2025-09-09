import { Injectable, NotFoundException } from '@nestjs/common';
import { Card } from '../card/card.model';
import { CardService } from '../card/card.service';
import {
  Match,
  Player,
  MatchStatus,
  PlayDirection,
  CardEffect,
  GameAction,
} from './match.model';
import { MatchRepository } from './match.repository';
import { CreateMatchDto } from './dto/create-match.dto';

type ChosenColor = Exclude<Card['color'], null>;

@Injectable()
export class MatchService {
  private matches: Match[] = [];
  private gameHistory: Map<string, GameAction[]> = new Map();

  constructor(
    private readonly cardService: CardService,
    private readonly matchRepository: MatchRepository,
  ) {}

  public async createMatch(createMatchDto: CreateMatchDto): Promise<Match> {
    const match = await this.matchRepository.create(createMatchDto);
    this.matches.push(match);
    return match;
  }

  public async findMatchById(matchId: string): Promise<Match> {
    const cached = this.matches.find((m) => m.id === matchId);
    if (cached) return cached;

    const found = await this.matchRepository.findById(matchId);
    if (!found) throw new NotFoundException('Match not found');

    this.matches.push(found);
    return found;
  }

  public async addPlayer(
    match: Match,
    userId: string,
    isOwner = false,
  ): Promise<void> {
    if (match.status !== MatchStatus.WAITING) {
      throw new Error('Cannot add players to an ongoing match');
    }
    if (match.players.length >= match.max_players) {
      throw new Error('Match is already full');
    }
    if (match.players.some((p) => p.userId === userId)) {
      throw new Error('Player is already in the match');
    }

    await this.matchRepository.addPlayer(match.id, userId, isOwner);
    match.players.push({ userId, hand: [], spokeUno: false, isOwner });
    match.updatedAt = new Date();
  }

  public async startMatch(match: Match): Promise<void> {
    if (match.status !== MatchStatus.WAITING)
      throw new Error('Match has already started');
    if (match.players.length < 2)
      throw new Error('At least 2 players are needed to start the match');

    this.initializeGame(match);

    const startedAt = new Date();
    const updatedAt = new Date();

    await this.matchRepository.update(match.id, {
      status: MatchStatus.IN_PROGRESS,
      started_at: startedAt,
      updatedAt,
    });

    match.status = MatchStatus.IN_PROGRESS;
    match.started_at = startedAt;
    match.updatedAt = updatedAt;
  }

  private initializeGame(match: Match) {
    match.deck = this.cardService.getDeck();
    match.discardPile = [];
    match.players.forEach((p) => (p.hand = []));

    for (let i = 0; i < 7; i++) {
      for (const player of match.players) {
        const c = match.deck.pop();
        if (c) player.hand.push(c);
      }
    }

    let first = match.deck.pop()!;
    while (this.isWildCard(first) && match.deck.length > 0) {
      this.cardService.shuffleCards(match.deck);
      match.deck.unshift(first);
      first = match.deck.pop()!;
    }
    match.discardPile.push(first);
    match.lastPlayedCard = first;

    const effect = this.getCardEffect(first);
    if (effect.skipTurn || effect.reverseDirection || effect.drawCards) {
      this.applyCardEffect(match, effect, /*onStart*/ true);
    }

    match.currentPlayerIndex = 0;
    match.direction = PlayDirection.CLOCKWISE;
    match.drawStack = 0;
  }

  public canPlayCard(
    card: Card,
    lastPlayedCard: Card | null | undefined,
    chosenColor?: ChosenColor,
  ): boolean {
    if (this.isWildCard(card)) return true;
    if (!lastPlayedCard) return true;

    if (this.isWildCard(lastPlayedCard) && chosenColor) {
      return card.color === chosenColor;
    }
    return (
      card.color === lastPlayedCard.color || card.value === lastPlayedCard.value
    );
  }

  public isActionCard(card: Card): boolean {
    return [10, 11, 12, 13, 14].includes(card.value);
  }

  public getCardEffect(card: Card): CardEffect {
    const v = card.value;
    const effect: CardEffect = {};
    switch (v) {
      case 10:
        effect.skipTurn = true;
        effect.drawCards = 2;
        break; // +2 + Skip
      case 11:
        effect.skipTurn = true;
        break; // Skip
      case 12:
        effect.reverseDirection = true;
        break; // Reverse
      case 13:
        effect.chooseColor = true;
        break; // Wild
      case 14:
        effect.chooseColor = true;
        effect.drawCards = 4;
        effect.skipTurn = true;
        break; // Wild +4 + Skip
    }
    return effect;
  }

  private isWildCard(card: Card): boolean {
    return card.value === 13 || card.value === 14;
  }

  public async playCard(
    match: Match,
    userId: string,
    cardId: number,
    chosenColor?: ChosenColor,
  ): Promise<void> {
    if (match.status !== MatchStatus.IN_PROGRESS) {
      throw new Error('Match is not in progress');
    }
    const current = match.players[match.currentPlayerIndex];
    if (!current || current.userId !== userId) {
      throw new Error("It is not this player's turn");
    }

    const cardIdNum = Number(cardId);
    const card = current.hand.find((c) => Number(c.id) === cardIdNum);
    if (!card) throw new NotFoundException('Player does not have this card');

    if (!this.canPlayCard(card, match.lastPlayedCard, chosenColor)) {
      throw new Error('This card cannot be played');
    }

    if (this.isWildCard(card) && !chosenColor) {
      throw new Error('You must choose a color to play a wild card');
    }

    current.hand = current.hand.filter((c) => Number(c.id) !== cardIdNum);

    let toDiscard = card;
    const effect = this.getCardEffect(card);
    if (effect.chooseColor && chosenColor) {
      toDiscard = { ...card, color: chosenColor };
    }

    match.discardPile.push(toDiscard);
    match.lastPlayedCard = toDiscard;

    this.addToHistory(match.id, {
      player: userId,
      action: `Played ${this.formatCardName(toDiscard)}`,
      card: toDiscard,
      timestamp: new Date(),
    });

    if (current.hand.length === 0) {
      const finishedAt = new Date();
      this.calculateFinalScores(match);

      this.addToHistory(match.id, {
        player: userId,
        action: `Won the game!`,
        timestamp: finishedAt,
      });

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

    this.applyCardEffect(match, effect);
    this.advanceTurn(match);

    match.updatedAt = new Date();
    await this.matchRepository.update(match.id, { updatedAt: match.updatedAt });
  }

  public drawCard(match: Match, userId: string): Card[] {
    if (match.status !== MatchStatus.IN_PROGRESS) {
      throw new Error('Match is not in progress');
    }
    const current = match.players[match.currentPlayerIndex];
    if (!current || current.userId !== userId) {
      throw new Error("It is not this player's turn");
    }

    const drawnCards: Card[] = [];

    if (match.drawStack > 0) {
      for (let i = 0; i < match.drawStack; i++) {
        if (match.deck.length === 0) this.reshuffleFromDiscard(match);
        const c = match.deck.pop();
        if (c) {
          current.hand.push(c);
          drawnCards.push(c);
        }
      }

      this.addToHistory(match.id, {
        player: userId,
        action: `Drew ${match.drawStack} cards (penalty)`,
        timestamp: new Date(),
      });

      match.drawStack = 0;

      const hasPlayableCards = current.hand.some((c) =>
        this.canPlayCard(c, match.lastPlayedCard),
      );

      if (!hasPlayableCards) this.advanceTurn(match);

      match.updatedAt = new Date();
      return drawnCards;
    }

    if (match.deck.length === 0) this.reshuffleFromDiscard(match);
    const drawn = match.deck.pop();
    if (drawn) {
      drawnCards.push(drawn);

      current.hand.push(drawn);

      this.addToHistory(match.id, {
        player: userId,
        action: `Drew a card`,
        timestamp: new Date(),
      });

      const hasPlayableCards = current.hand.some((c) =>
        this.canPlayCard(c, match.lastPlayedCard),
      );

      if (!hasPlayableCards) this.advanceTurn(match);
    }

    match.updatedAt = new Date();
    return drawnCards;
  }

  private reshuffleFromDiscard(match: Match) {
    if (match.discardPile.length <= 1) return;
    const top = match.discardPile.pop()!;
    const pool = [...match.discardPile];
    this.cardService.shuffleCards(pool);
    match.deck = pool;
    match.discardPile = [top];
  }

  private applyCardEffect(match: Match, effect: CardEffect, onStart = false) {
    if (effect.reverseDirection) {
      match.direction =
        match.direction === PlayDirection.CLOCKWISE
          ? PlayDirection.COUNTER_CLOCKWISE
          : PlayDirection.CLOCKWISE;

      if (match.players.length === 2 && !onStart) {
        this.advanceTurn(match);
      }
    }

    if (effect.skipTurn && !onStart) {
      this.advanceTurn(match);
    }

    if (effect.drawCards && effect.drawCards > 0) {
      const nextPlayer = match.players[match.currentPlayerIndex];

      for (let i = 0; i < effect.drawCards; i++) {
        if (match.deck.length === 0) this.reshuffleFromDiscard(match);

        const drawCard = match.deck.pop();
        if (drawCard) {
          nextPlayer.hand.push(drawCard);
        }
      }

      match.players
        .filter((player) => player.userId === nextPlayer.userId)
        .forEach((player) => (player.hand = nextPlayer.hand));
    }
  }

  private advanceTurn(match: Match) {
    const step = match.direction === PlayDirection.CLOCKWISE ? 1 : -1;
    const len = match.players.length;
    match.currentPlayerIndex = (match.currentPlayerIndex + step + len) % len;
  }

  public declareUno(match: Match, userId: string): void {
    const player = match.players.find((p) => p.userId === userId);
    if (!player) throw new NotFoundException('Player not found');
    if (player.hand.length !== 1) {
      throw new Error('Player cannot declare UNO');
    }
    player.spokeUno = true;

    this.addToHistory(match.id, {
      player: userId,
      action: 'Said UNO',
      timestamp: new Date(),
    });

    match.updatedAt = new Date();
  }

  public getPlayableCards(match: Match, userId: string): Card[] {
    const player = match.players.find((p) => p.userId === userId);
    if (!player) return [];
    return player.hand.filter((c) =>
      this.canPlayCard(c, match.lastPlayedCard!),
    );
  }

  public isPlayerTurn(match: Match, userId: string): boolean {
    const current = match.players[match.currentPlayerIndex];
    return current.userId === userId;
  }

  public async leaveMatch(matchId: string, userId: string): Promise<Match> {
    const match = await this.findMatchById(matchId);
    await this.matchRepository.removePlayer(matchId, userId);

    const idx = match.players.findIndex((p) => p.userId === userId);
    if (idx !== -1) {
      match.players.splice(idx, 1);

      if (match.players.length === 0) {
        await this.finishMatch(matchId);
        return match;
      }

      if (idx === match.currentPlayerIndex) {
        match.currentPlayerIndex =
          match.currentPlayerIndex % match.players.length;
      } else if (idx < match.currentPlayerIndex) {
        match.currentPlayerIndex = Math.max(0, match.currentPlayerIndex - 1);
      }
    }

    match.updatedAt = new Date();
    return match;
  }

  public async finishMatch(matchId: string): Promise<Match> {
    const match = await this.findMatchById(matchId);
    const finishedAt = new Date();
    match.status = MatchStatus.FINISHED;
    match.finished_at = finishedAt;
    match.updatedAt = finishedAt;

    if ((this.matchRepository as any).updateMatchStatus) {
      await (this.matchRepository as any).updateMatchStatus(
        matchId,
        MatchStatus.FINISHED,
        finishedAt,
      );
    } else {
      await this.matchRepository.update(match.id, {
        status: match.status,
        finished_at: finishedAt,
        updatedAt: finishedAt,
      });
    }
    return match;
  }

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

  public dealCardsToPlayers(
    players: string[],
    cardsPerPlayer: number,
  ): { message: string; players: Record<string, string[]> } {
    const drawDeck = (): Card[] => [...this.cardService.getDeck()];
    let deck = drawDeck();

    const result: Record<string, string[]> = {};
    players.forEach((p) => (result[p] = []));

    if (players.length === 0 || cardsPerPlayer <= 0) {
      return { message: 'Cards dealt successfully.', players: result };
    }

    // distribui em rodadas para manter a ordem
    for (let r = 0; r < cardsPerPlayer; r++) {
      for (const p of players) {
        if (deck.length === 0) deck = drawDeck(); // repõe deck se acabar
        const c = deck.pop();
        if (c) result[p].push(this.formatCardName(c));
      }
    }

    return { message: 'Cards dealt successfully.', players: result };
  }

  public formatCardName(card: Card): string {
    const colorMap: Record<Exclude<Card['color'], null>, string> = {
      RED: 'Red',
      YELLOW: 'Yellow',
      GREEN: 'Green',
      BLUE: 'Blue',
    };

    const valueMap: Record<number, string> = {
      10: 'Draw Two',
      11: 'Skip',
      12: 'Reverse',
      13: 'Wild',
      14: 'Wild Draw Four',
    };

    // Wilds não exibem cor
    if (card.value === 13 || card.value === 14) {
      return valueMap[card.value];
    }

    const colorName = card.color ? colorMap[card.color] : null;
    const valueName = valueMap[card.value] ?? String(card.value);

    return colorName ? `${colorName} ${valueName}` : valueName;
  }

  public challengeUno(
    match: Match,
    challenger: string,
    challengedPlayer: string,
  ): {
    message: string;
    nextPlayer?: string;
  } {
    const challengedPlayerObj = match.players.find(
      (p) => p.userId === challengedPlayer,
    );
    const challengerObj = match.players.find((p) => p.userId === challenger);

    if (!challengedPlayerObj || !challengerObj) {
      throw new Error('Player not found');
    }

    if (
      challengedPlayerObj.hand.length === 1 &&
      !challengedPlayerObj.spokeUno
    ) {
      if (match.deck.length < 2) {
        this.reshuffleFromDiscard(match);
      }

      for (let i = 0; i < 2; i++) {
        const card = match.deck.pop();
        if (card) {
          challengedPlayerObj.hand.push(card);
        }
      }

      this.addToHistory(match.id, {
        player: challenger,
        action: `Challenged ${challengedPlayer} for not saying UNO - Challenge successful`,
        timestamp: new Date(),
      });

      const nextPlayer = match.players[match.currentPlayerIndex];

      match.updatedAt = new Date();

      return {
        message: `Challenge successful. ${challengedPlayer} forgot to say UNO and draws 2 cards.`,
        nextPlayer: nextPlayer.userId,
      };
    } else {
      this.addToHistory(match.id, {
        player: challenger,
        action: `Challenged ${challengedPlayer} for not saying UNO - Challenge failed`,
        timestamp: new Date(),
      });

      throw new Error(
        `Challenge failed. ${challengedPlayer} said UNO on time.`,
      );
    }
  }

  private addToHistory(matchId: string, action: GameAction): void {
    if (!this.gameHistory.has(matchId)) {
      this.gameHistory.set(matchId, []);
    }
    this.gameHistory.get(matchId)!.push(action);
  }

  public getGameHistory(matchId: string): GameAction[] {
    return this.gameHistory.get(matchId) || [];
  }

  public canPlayerDrawCard(match: Match, userId: string): boolean {
    const player = match.players.find((p) => p.userId === userId);
    if (!player) return false;

    if (match.drawStack > 0) return true;

    const playableCards = player.hand.filter((card) =>
      this.canPlayCard(card, match.lastPlayedCard!),
    );

    return playableCards.length === 0;
  }

  public async getCompleteGameStatus(matchId: string): Promise<{
    currentPlayer: string;
    topCard: string;
    hands: Record<string, string[]>;
    turnHistory: Array<{ player: string; action: string }>;
  }> {
    const match = await this.findMatchById(matchId);
    const history = this.getGameHistory(matchId);

    const hands: Record<string, string[]> = {};
    match.players.forEach((player) => {
      hands[player.userId] = player.hand.map((card) =>
        this.formatCardName(card),
      );
    });

    const turnHistory = history.map((action) => ({
      player: action.player,
      action: action.action,
    }));

    const currentPlayer = match.players[match.currentPlayerIndex];
    const topCard = match.lastPlayedCard
      ? this.formatCardName(match.lastPlayedCard)
      : '';

    return {
      currentPlayer: currentPlayer.userId,
      topCard,
      hands,
      turnHistory,
    };
  }

  public calculateFinalScores(match: Match): Record<string, number> {
    const scores: Record<string, number> = {};

    match.players.forEach((player) => {
      let score = 0;
      player.hand.forEach((card) => {
        if (card.value <= 9) {
          score += card.value;
        } else if (card.value <= 12) {
          score += 20; // Skip, Reverse, Draw Two valem 20
        } else {
          score += 50; // Wild cards valem 50
        }
      });
      scores[player.userId] = score;
    });

    return scores;
  }

  public getCurrentPlayer(match: Match): Player {
    return match.players[match.currentPlayerIndex];
  }

  public getTopDiscardCard(match: Match): Card | null {
    if (!match.discardPile || match.discardPile.length === 0) return null;
    return match.discardPile[match.discardPile.length - 1];
  }

  public getCurrentPlayerValidCards(match: Match): Card[] {
    const current = this.getCurrentPlayer(match);
    return this.getPlayableCards(match, current.userId);
  }
}
