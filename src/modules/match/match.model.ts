import { Card } from '../card/card.model';

export interface Match {
  hands: any;
  id: string;
  code: string;
  password?: string;
  status: MatchStatus;
  max_players: number;
  started_at?: Date;
  finished_at?: Date;
  createdAt: Date;
  updatedAt: Date;
  players: Player[];
  deck: Card[];
  discardPile: Card[];
  currentPlayerIndex: number;
  direction: PlayDirection;
  lastPlayedCard?: Card;
  drawStack: number;
}

export interface Player {
  userId: string;
  hand: Card[];
  spokeUno: boolean;
  isOwner: boolean;
}

export enum MatchStatus {
  WAITING = 'WAITING',
  IN_PROGRESS = 'IN_PROGRESS',
  FINISHED = 'FINISHED',
  CANCELED = 'CANCELED',
}

export enum PlayDirection {
  CLOCKWISE = 'CLOCKWISE',
  COUNTER_CLOCKWISE = 'COUNTER_CLOCKWISE',
}

export interface CardEffect {
  drawCards?: number;
  skipTurn?: boolean;
  reverseDirection?: boolean;
  chooseColor?: boolean;
}

export interface GameAction {
  player: string;
  action: string;
  card?: Card;
  timestamp: Date;
}

export { Card };
