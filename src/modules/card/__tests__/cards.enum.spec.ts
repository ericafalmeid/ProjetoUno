import { CARDS } from '../cards.enum';
import { Card } from '../card.model';

describe('CARDS Enum', () => {
  it('should have keys of type CardKey', () => {
    const cardKeys = Object.keys(CARDS);
    cardKeys.forEach((key) => {
      expect(typeof key).toBe('string');
    });
  });

  it('should have values of type Card', () => {
    Object.values(CARDS).forEach((card) => {
      expect(card).toBeInstanceOf(Card);
    });
  });

  it('should have unique card IDs', () => {
    const cardIds = Object.values(CARDS).map((card) => card.id);
    const uniqueCardIds = [...new Set(cardIds)];
    expect(cardIds.length).toBe(uniqueCardIds.length);
  });

  it('should have valid card values', () => {
    Object.values(CARDS).forEach((card) => {
      expect(card.id).toBeGreaterThan(0);
      expect(card.value).toBeGreaterThanOrEqual(0);
      expect(card.value).toBeLessThanOrEqual(14);
      expect(['RED', 'YELLOW', 'GREEN', 'BLUE', null]).toContain(card.color);
    });
  });

  it('should have all the colored cards', () => {
    const colors = ['RED', 'YELLOW', 'GREEN', 'BLUE'];
    const values = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]; // 10=DrawTwo, 11=Skip, 12=Reverse

    colors.forEach((color) => {
      values.forEach((value) => {
        const cardKeyA = `${color}_${value === 10 ? 'DRAW_TWO' : value === 11 ? 'SKIP' : value === 12 ? 'REVERSE' : value}_A`;
        const cardKeyB = `${color}_${value === 10 ? 'DRAW_TWO' : value === 11 ? 'SKIP' : value === 12 ? 'REVERSE' : value}_B`;

        if (value === 0) {
          const cardKey = `${color}_0`;
          expect(CARDS[cardKey]).toBeInstanceOf(Card);
        } else {
          expect(CARDS[cardKeyA]).toBeInstanceOf(Card);
          expect(CARDS[cardKeyB]).toBeInstanceOf(Card);
        }
      });
    });
  });

  it('should have all the wild cards', () => {
    const wildCardKeys = ['WILD_A', 'WILD_B', 'WILD_C', 'WILD_D'];
    wildCardKeys.forEach((key) => {
      expect(CARDS[key]).toBeInstanceOf(Card);
    });

    const wildDrawFourKeys = [
      'WILD_DRAW_FOUR_A',
      'WILD_DRAW_FOUR_B',
      'WILD_DRAW_FOUR_C',
      'WILD_DRAW_FOUR_D',
    ];
    wildDrawFourKeys.forEach((key) => {
      expect(CARDS[key]).toBeInstanceOf(Card);
    });
  });
});
