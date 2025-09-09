import { Injectable } from '@nestjs/common';
import { CARDS } from './cards.enum';
import { Card } from './card.model';
import { Maybe } from 'src/common/maybe/maybe';
import { just } from 'src/common/maybe/just';
import { nothing } from 'src/common/maybe/nothing';

@Injectable()
export class CardService {
  public getCardKeyById(id: number): Maybe<string> {
    for (const [key, value] of Object.entries(CARDS)) {
      if (value.id == id) {
        return just(key);
      }
    }
    return nothing();
  }

  public getCardValueById(id: number): Maybe<Card> {
    for (const value of Object.values(CARDS)) {
      if (value.id == id) {
        return just(value);
      }
    }
    return nothing();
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
