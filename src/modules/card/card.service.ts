import { Injectable } from '@nestjs/common';
import { CARDS } from './cards.enum';
import { Card } from './card.model';

@Injectable()
export class CardService {
  public getCardKeyById(id: number): string | undefined {
    for (const [key, value] of Object.entries(CARDS)) {
      if (value.id == id) {
        return key;
      }
    }
  }

  public getCardValueById(id: number): Card | undefined {
    for (const value of Object.values(CARDS)) {
      if (value.id == id) {
        return value;
      }
    }
  }

  public shuffleCards(cards: Card[]): void {
    for (let i = cards.length - 1; i >= 1; i--) {
      let j = Math.floor(Math.random() * (i + 1));

      let auxiliary = cards[i];
      cards[i] = cards[j];
      cards[j] = auxiliary;
    }
  }

  public getDeck(): Card[] {
    const deck: Card[] = Object.values(CARDS);

    this.shuffleCards(deck);

    return deck;
  }
}
