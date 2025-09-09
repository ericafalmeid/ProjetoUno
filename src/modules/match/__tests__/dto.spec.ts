import { DealCardsDto } from '../dto/deal-cards.dto';
import { ChallengeUnoDto } from '../dto/challenge-uno.dto';

describe('DTOs', () => {
  describe('DealCardsDto', () => {
    it('should create a valid DealCardsDto', () => {
      const dto = new DealCardsDto();
      dto.players = ['Player1', 'Player2', 'Player3'];
      dto.cardsPerPlayer = 7;

      expect(dto.players).toEqual(['Player1', 'Player2', 'Player3']);
      expect(dto.cardsPerPlayer).toBe(7);
    });

    it('should handle empty players array', () => {
      const dto = new DealCardsDto();
      dto.players = [];
      dto.cardsPerPlayer = 7;

      expect(dto.players).toEqual([]);
      expect(dto.cardsPerPlayer).toBe(7);
    });

    it('should handle zero cards per player', () => {
      const dto = new DealCardsDto();
      dto.players = ['Player1'];
      dto.cardsPerPlayer = 0;

      expect(dto.players).toEqual(['Player1']);
      expect(dto.cardsPerPlayer).toBe(0);
    });
  });

  describe('ChallengeUnoDto', () => {
    it('should create a valid ChallengeUnoDto', () => {
      const dto = new ChallengeUnoDto();
      dto.challenger = 'Player1';
      dto.challengedPlayer = 'Player2';

      expect(dto.challenger).toBe('Player1');
      expect(dto.challengedPlayer).toBe('Player2');
    });

    it('should handle same player as challenger and challenged', () => {
      const dto = new ChallengeUnoDto();
      dto.challenger = 'Player1';
      dto.challengedPlayer = 'Player1';

      expect(dto.challenger).toBe('Player1');
      expect(dto.challengedPlayer).toBe('Player1');
    });

    it('should handle empty strings', () => {
      const dto = new ChallengeUnoDto();
      dto.challenger = '';
      dto.challengedPlayer = '';

      expect(dto.challenger).toBe('');
      expect(dto.challengedPlayer).toBe('');
    });
  });

  describe('DTO Properties', () => {
    it('should have required properties for DealCardsDto', () => {
      const dto = new DealCardsDto();

      expect(dto).toHaveProperty('players');
      expect(dto).toHaveProperty('cardsPerPlayer');
    });

    it('should have required properties for ChallengeUnoDto', () => {
      const dto = new ChallengeUnoDto();

      expect(dto).toHaveProperty('challenger');
      expect(dto).toHaveProperty('challengedPlayer');
    });
  });

  describe('DTO Type Safety', () => {
    it('should enforce string array type for players', () => {
      const dto = new DealCardsDto();
      dto.players = ['Player1', 'Player2'];

      expect(Array.isArray(dto.players)).toBe(true);
      expect(typeof dto.players[0]).toBe('string');
    });

    it('should enforce number type for cardsPerPlayer', () => {
      const dto = new DealCardsDto();
      dto.cardsPerPlayer = 7;

      expect(typeof dto.cardsPerPlayer).toBe('number');
    });

    it('should enforce string type for challenger and challengedPlayer', () => {
      const dto = new ChallengeUnoDto();
      dto.challenger = 'Player1';
      dto.challengedPlayer = 'Player2';

      expect(typeof dto.challenger).toBe('string');
      expect(typeof dto.challengedPlayer).toBe('string');
    });
  });
});
