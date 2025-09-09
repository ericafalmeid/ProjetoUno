import { Test, TestingModule } from '@nestjs/testing';
import { MatchService } from '../match.service';
import { MatchRepository } from '../match.repository';
import { Match, MatchStatus, PlayDirection } from '../match.model';
import { CardService } from '../../card/card.service';
import { Card } from '../../card/card.model';

describe('MatchService - Extended Functionality', () => {
  let service: MatchService;
  let cardService: CardService;
  let matchRepository: MatchRepository;

  const mockCard: Card = {
    id: 1,
    color: 'RED',
    value: 5,
  };

  const createMockMatch = (): Match => {
    return JSON.parse(
      JSON.stringify({
        id: 'test-match',
        code: 'TEST123',
        status: MatchStatus.IN_PROGRESS,
        max_players: 4,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        players: [
          {
            userId: 'player1',
            hand: [mockCard],
            spokeUno: false,
            isOwner: true,
          },
          {
            userId: 'player2',
            hand: [{ ...mockCard, id: 2 }],
            spokeUno: false,
            isOwner: false,
          },
        ],
        deck: [mockCard, { ...mockCard, id: 3 }, { ...mockCard, id: 4 }],
        discardPile: [mockCard],
        currentPlayerIndex: 0,
        direction: PlayDirection.CLOCKWISE,
        lastPlayedCard: mockCard,
        drawStack: 0,
        hands: {},
      }),
    );
  };

  beforeEach(async () => {
    const mockMatch = createMockMatch();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MatchService,
        {
          provide: CardService,
          useValue: {
            getDeck: jest.fn().mockReturnValue(createMockMatch().deck),
            shuffleCards: jest.fn(),
          },
        },
        {
          provide: MatchRepository,
          useValue: {
            create: jest.fn().mockResolvedValue(mockMatch),
            findById: jest.fn().mockResolvedValue(mockMatch),
            update: jest.fn().mockResolvedValue(mockMatch),
            addPlayer: jest.fn().mockResolvedValue(undefined),
            removePlayer: jest.fn().mockResolvedValue(undefined),
          },
        },
      ],
    }).compile();

    service = module.get<MatchService>(MatchService);
    cardService = module.get<CardService>(CardService);
    matchRepository = module.get<MatchRepository>(MatchRepository);
  });

  describe('dealCardsToPlayers', () => {
    it('should distribute cards to players', () => {
      const players = ['Player1', 'Player2', 'Player3'];
      const cardsPerPlayer = 7;

      jest.spyOn(cardService, 'getDeck').mockReturnValue(
        Array(21)
          .fill(mockCard)
          .map((c, i) => ({ ...c, id: i })),
      );

      const result = service.dealCardsToPlayers(players, cardsPerPlayer);

      expect(result.message).toBe('Cards dealt successfully.');
      expect(result.players).toHaveProperty('Player1');
      expect(result.players).toHaveProperty('Player2');
      expect(result.players).toHaveProperty('Player3');
      expect(result.players.Player1).toHaveLength(cardsPerPlayer);
      expect(result.players.Player2).toHaveLength(cardsPerPlayer);
      expect(result.players.Player3).toHaveLength(cardsPerPlayer);
    });

    it('should handle empty players array', () => {
      const result = service.dealCardsToPlayers([], 7);
      expect(result.players).toEqual({});
    });

    it('should handle zero cards per player', () => {
      const players = ['Player1', 'Player2'];
      const result = service.dealCardsToPlayers(players, 0);

      expect(result.players.Player1).toHaveLength(0);
      expect(result.players.Player2).toHaveLength(0);
    });
  });

  describe('formatCardName', () => {
    it('should format regular number cards correctly', () => {
      const card: Card = { id: 1, color: 'RED', value: 5 };
      const result = service.formatCardName(card);
      expect(result).toBe('Red 5');
    });

    it('should format action cards correctly', () => {
      const skipCard: Card = { id: 2, color: 'BLUE', value: 11 };
      const result = service.formatCardName(skipCard);
      expect(result).toBe('Blue Skip');
    });

    it('should format wild cards correctly', () => {
      const wildCard: Card = { id: 3, color: null, value: 13 };
      const result = service.formatCardName(wildCard);
      expect(result).toBe('Wild');
    });

    it('should format wild draw four cards correctly', () => {
      const wildDrawFour: Card = { id: 4, color: null, value: 14 };
      const result = service.formatCardName(wildDrawFour);
      expect(result).toBe('Wild Draw Four');
    });
  });

  describe('challengeUno', () => {
    it('should successfully challenge player who forgot to say UNO', () => {
      const match = createMockMatch();
      match.players[0].hand = [mockCard];
      match.players[0].spokeUno = false;
      match.deck = [mockCard, mockCard, mockCard];

      const result = service.challengeUno(match, 'player2', 'player1');

      expect(result.message).toContain('Challenge successful');
      expect(result.message).toContain('player1 forgot to say UNO');
      expect(result.nextPlayer).toBeDefined();
      expect(match.players[0].hand).toHaveLength(3); // 1 + 2 penalidade cards
    });

    it('should fail challenge when player said UNO on time', () => {
      const match = createMockMatch();
      match.players[0].hand = [mockCard];
      match.players[0].spokeUno = true;

      expect(() => {
        service.challengeUno(match, 'player2', 'player1');
      }).toThrow('Challenge failed. player1 said UNO on time.');
    });

    it('should fail challenge when player has more than 1 card', () => {
      const match = createMockMatch();
      match.players[0].hand = [mockCard, mockCard]; // 2 cards
      match.players[0].spokeUno = false;

      expect(() => {
        service.challengeUno(match, 'player2', 'player1');
      }).toThrow('Challenge failed. player1 said UNO on time.');
    });

    it('should throw error when challenger not found', () => {
      const match = createMockMatch();
      expect(() => {
        service.challengeUno(match, 'nonexistent', 'player1');
      }).toThrow('Player not found');
    });

    it('should throw error when challenged player not found', () => {
      const match = createMockMatch();
      expect(() => {
        service.challengeUno(match, 'player1', 'nonexistent');
      }).toThrow('Player not found');
    });
  });

  describe('canPlayerDrawCard', () => {
    it('should allow drawing when player has no playable cards', () => {
      const match = createMockMatch();
      match.lastPlayedCard = { id: 99, color: 'BLUE', value: 3 };
      match.players[0].hand = [{ id: 3, color: 'RED', value: 5 }];
      match.drawStack = 0;

      const result = service.canPlayerDrawCard(match, 'player1');
      expect(result).toBe(true);
    });

    it('should not allow drawing when player has playable cards', () => {
      const match = createMockMatch();
      match.lastPlayedCard = { id: 99, color: 'RED', value: 3 };
      match.players[0].hand = [{ id: 3, color: 'RED', value: 5 }];
      match.drawStack = 0;

      const result = service.canPlayerDrawCard(match, 'player1');
      expect(result).toBe(false);
    });

    it('should allow drawing when there is draw stack penalty', () => {
      const match = createMockMatch();
      match.drawStack = 2;
      match.players[0].hand = [{ id: 3, color: 'RED', value: 5 }];

      const result = service.canPlayerDrawCard(match, 'player1');
      expect(result).toBe(true);
    });

    it('should return false when player not found', () => {
      const match = createMockMatch();
      const result = service.canPlayerDrawCard(match, 'nonexistent');
      expect(result).toBe(false);
    });
  });

  describe('calculateFinalScores', () => {
    it('should calculate scores correctly for different card types', () => {
      const match = createMockMatch();
      match.players = [
        {
          userId: 'player1',
          hand: [
            { id: 1, color: 'RED', value: 5 },
            { id: 2, color: 'BLUE', value: 11 },
          ],
          spokeUno: false,
          isOwner: true,
        },
        {
          userId: 'player2',
          hand: [
            { id: 3, color: null, value: 13 },
            { id: 4, color: 'YELLOW', value: 0 },
          ],
          spokeUno: false,
          isOwner: false,
        },
      ];

      const scores = service.calculateFinalScores(match);

      expect(scores.player1).toBe(25);
      expect(scores.player2).toBe(50);
    });

    it('should return zero scores for players with empty hands', () => {
      const match = createMockMatch();
      match.players = [
        {
          userId: 'player1',
          hand: [],
          spokeUno: false,
          isOwner: true,
        },
      ];

      const scores = service.calculateFinalScores(match);
      expect(scores.player1).toBe(0);
    });
  });

  describe('getGameHistory', () => {
    it('should return empty array for new match', () => {
      const history = service.getGameHistory('new-match');
      expect(history).toEqual([]);
    });

    it('should return game history after actions', () => {
      const match = createMockMatch();
      service.declareUno(match, 'player1');

      const history = service.getGameHistory('test-match');
      expect(history).toHaveLength(1);
      expect(history[0].player).toBe('player1');
      expect(history[0].action).toBe('Said UNO');
    });
  });

  describe('getCompleteGameStatus', () => {
    it('should return complete game status', async () => {
      const match = createMockMatch();
      jest.spyOn(service, 'findMatchById').mockResolvedValue(match);
      jest.spyOn(service, 'getGameHistory').mockReturnValue([]);

      const status = await service.getCompleteGameStatus('test-match');

      expect(status.currentPlayer).toBe('player1');
      expect(status.topCard).toBeDefined();
      expect(status.hands).toHaveProperty('player1');
      expect(status.hands).toHaveProperty('player2');
      expect(status.turnHistory).toEqual([]);
    });
  });

  describe('Integration with existing methods', () => {
    it('should maintain compatibility with existing playCard method', async () => {
      const match = createMockMatch();
      jest.spyOn(service, 'findMatchById').mockResolvedValue(match);
      jest.spyOn(matchRepository, 'update').mockResolvedValue(match);

      await expect(
        service.playCard(match, 'player1', 1),
      ).resolves.not.toThrow();
    });

    it('should maintain compatibility with existing drawCard method', () => {
      const match = createMockMatch();
      match.players[0].hand = [];
      match.deck = [mockCard];

      expect(() => service.drawCard(match, 'player1')).not.toThrow();
    });

    it('should maintain compatibility with existing declareUno method', () => {
      const match = createMockMatch();
      match.players[0].hand = [mockCard]; // Garante que o jogador tem 1 carta

      expect(() => service.declareUno(match, 'player1')).not.toThrow();
    });
  });
});
