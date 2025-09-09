import { CardService } from '../card.service';
import { CARDS } from '../cards.enum';
import { Card } from '../card.model';

describe('CardService', () => {
  let cardService: CardService;

  beforeEach(() => {
    cardService = new CardService();
  });

  describe('getCardKeyById', () => {
    it('should return the card key when given a valid id', () => {
      const cardId = 1;
      const expectedKey = 'RED_0';
      const actualKey = cardService.getCardKeyById(cardId);

      expect(actualKey.getOrElse('')).toBe(expectedKey);
    });

    it('should return undefined when given an invalid id', () => {
      const cardId = 999;
      const actualKey = cardService.getCardKeyById(cardId);

      expect(actualKey.getOrElse('')).toEqual('');
    });
  });

  describe('getCardValueById', () => {
    it('should return the card value when given a valid id', () => {
      const cardId = 1;
      const expectedCard = CARDS.RED_0;
      const actualCard = cardService.getCardValueById(cardId);

      expect(actualCard.getOrElse(new Card(0, 0, null))).toEqual(expectedCard);
    });

    it('should return undefined when given an invalid id', () => {
      const cardId = 999;
      const actualCard = cardService.getCardValueById(cardId);

      expect(actualCard.getOrElse(new Card(0, 0, null))).toEqual(
        new Card(0, 0, null),
      );
    });
  });

  describe('shuffleCards', () => {
    it('should shuffle the cards array', () => {
      const initialDeck = Object.values(CARDS);
      const deckCopy = [...initialDeck];

      cardService.shuffleCards(initialDeck);

      expect(initialDeck).not.toEqual(deckCopy);
      expect(initialDeck.length).toBe(deckCopy.length);

      // Verify that all elements are present without duplicates
      deckCopy.forEach((card) => {
        expect(initialDeck).toContain(card);
      });
    });

    it('should handle an empty array', () => {
      const emptyDeck: Card[] = [];

      cardService.shuffleCards(emptyDeck);

      expect(emptyDeck).toEqual([]);
    });

    it('should handle an array with one card', () => {
      const singleCardDeck: Card[] = [CARDS.RED_0];

      cardService.shuffleCards(singleCardDeck);

      expect(singleCardDeck).toEqual([CARDS.RED_0]);
    });
  });

  describe('getDeck', () => {
    it('should return a shuffled deck of cards', () => {
      const deck = cardService.getDeck();
      const allCards = Object.values(CARDS);

      expect(deck).toBeDefined();
      expect(deck.length).toBe(allCards.length);

      // Verify that all cards are present in the deck
      allCards.forEach((card) => {
        expect(deck).toContain(card);
      });
    });

    it('should shuffle the deck', () => {
      const deck1 = cardService.getDeck();
      const deck2 = cardService.getDeck();

      expect(deck1).not.toEqual(deck2);
    });
  });
});
