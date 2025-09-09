import { Test, TestingModule } from '@nestjs/testing';
import {
  INestApplication,
  ValidationPipe,
  NotFoundException,
} from '@nestjs/common';
import * as request from 'supertest';
import { MatchController } from '../match.controller';
import { MatchService } from '../match.service';
import { CreateMatchDto } from '../dto/create-match.dto';
import { AddPlayerDto } from '../dto/add-player.dto';
import { PlayCardDto } from '../dto/play-card.dto';
import { DrawCardDto } from '../dto/draw-card.dto';
import { DeclareUnoDto } from '../dto/declare-uno.dto';
import {
  Match,
  MatchStatus,
  PlayDirection,
  Player,
  Card,
} from '../match.model';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { TokenBlocklistService } from '../../auth/blocklist/token-blocklist.service';

describe('MatchController (e2e)', () => {
  let app: INestApplication;
  let service: Partial<Record<keyof MatchService, jest.Mock>>;
  const token = 'fake-jwt-token';
  const mockJwtAuthGuard = {
    canActivate: jest.fn(() => true),
  };

  beforeAll(async () => {
    service = {
      createMatch: jest.fn<Promise<Match>, [CreateMatchDto]>(),
      findMatchById: jest.fn<Promise<Match>, [string]>(),
      addPlayer: jest.fn<Promise<void>, [Match, string, boolean]>(),
      startMatch: jest.fn<Promise<void>, [Match]>(),
      playCard: jest.fn<Promise<void>, [Match, string, number, string?]>(),
      drawCard: jest.fn<void, [Match, string]>(),
      declareUno: jest.fn<void, [Match, string]>(),
      getPlayableCards: jest.fn<Card[], [Match, string]>(),
      isPlayerTurn: jest.fn<boolean, [Match, string]>(),
      leaveMatch: jest.fn<Promise<void>, [string, string]>(),
      finishMatch: jest.fn<Promise<Match>, [string]>(),
      getGameState: jest.fn<Promise<any>, [string]>(),
      getCurrentPlayer: jest.fn<Player, [Match]>(),
      getTopDiscardCard: jest.fn<Card | null, [Match]>(),
      getCurrentPlayerValidCards: jest.fn<Card[], [Match]>(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [MatchController],
      providers: [
        { provide: MatchService, useValue: service },
        {
          provide: TokenBlocklistService,
          useValue: { isBlocklisted: () => false },
        },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue(mockJwtAuthGuard)
      .compile();

    app = module.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
    await app.init();
  });

  afterAll(() => app.close());

  const dummyMatch: Match = {
    id: '1',
    code: 'ABC',
    password: 'p',
    status: MatchStatus.WAITING,
    max_players: 4,
    createdAt: new Date(),
    updatedAt: new Date(),
    players: [],
    deck: [],
    discardPile: [],
    currentPlayerIndex: 0,
    direction: PlayDirection.CLOCKWISE,
    drawStack: 0,
    hands: {},
  };

  const authHeader = `Bearer ${token}`;

  it('POST /api/match/:id/player → 404 quando service.addPlayer lança NotFound', () => {
    (service.findMatchById as jest.Mock).mockResolvedValue(dummyMatch);
    (service.addPlayer as jest.Mock).mockRejectedValue(
      new NotFoundException('nope'),
    );

    return request(app.getHttpServer())
      .post('/api/match/1/player')
      .set('Authorization', authHeader)
      .send({ userId: 'u', isOwner: false } as AddPlayerDto)
      .expect(404);
  });

  it('POST /api/match/:id/player → 400 quando service.addPlayer lança erro genérico', () => {
    (service.findMatchById as jest.Mock).mockResolvedValue(dummyMatch);
    (service.addPlayer as jest.Mock).mockRejectedValue(new Error('bad'));

    return request(app.getHttpServer())
      .post('/api/match/1/player')
      .set('Authorization', authHeader)
      .send({ userId: 'u', isOwner: false } as AddPlayerDto)
      .expect(400)
      .expect((res) => expect(res.body.message).toContain('bad'));
  });

  it('POST /api/match/:id/playCard → 404 quando service.playCard lança NotFound', () => {
    (service.findMatchById as jest.Mock).mockResolvedValue(dummyMatch);
    (service.playCard as jest.Mock).mockRejectedValue(
      new NotFoundException('nope'),
    );

    return request(app.getHttpServer())
      .post('/api/match/1/playCard')
      .set('Authorization', authHeader)
      .send({ userId: 'u', cardId: 5 } as PlayCardDto)
      .expect(404);
  });

  it('POST /api/match/:id/playCard → 400 quando service.playCard lança erro genérico', () => {
    (service.findMatchById as jest.Mock).mockResolvedValue(dummyMatch);
    (service.playCard as jest.Mock).mockRejectedValue(new Error('bad'));

    return request(app.getHttpServer())
      .post('/api/match/1/playCard')
      .set('Authorization', authHeader)
      .send({ userId: 'u', cardId: 5 } as PlayCardDto)
      .expect(400)
      .expect((res) => expect(res.body.message).toContain('bad'));
  });

  it('POST /api/match/:id/drawCard → 404 quando service.drawCard lança NotFound', () => {
    (service.findMatchById as jest.Mock).mockResolvedValue(dummyMatch);
    (service.drawCard as jest.Mock).mockImplementation(() => {
      throw new NotFoundException('nope');
    });

    return request(app.getHttpServer())
      .post('/api/match/1/drawCard')
      .set('Authorization', authHeader)
      .send({ userId: 'u' } as DrawCardDto)
      .expect(404);
  });

  it('POST /api/match/:id/drawCard → 400 quando service.drawCard lança erro genérico', () => {
    (service.findMatchById as jest.Mock).mockResolvedValue(dummyMatch);
    (service.drawCard as jest.Mock).mockImplementation(() => {
      throw new Error('bad');
    });

    return request(app.getHttpServer())
      .post('/api/match/1/drawCard')
      .set('Authorization', authHeader)
      .send({ userId: 'u' } as DrawCardDto)
      .expect(400)
      .expect((res) => expect(res.body.message).toContain('bad'));
  });

  it('POST /api/match/:id/declareUno → 404 quando service.declareUno lança NotFound', () => {
    (service.findMatchById as jest.Mock).mockResolvedValue(dummyMatch);
    (service.declareUno as jest.Mock).mockImplementation(() => {
      throw new NotFoundException('nope');
    });

    return request(app.getHttpServer())
      .post('/api/match/1/declareUno')
      .set('Authorization', authHeader)
      .send({ userId: 'u' } as DeclareUnoDto)
      .expect(404);
  });

  it('POST /api/match/:id/declareUno → 400 quando service.declareUno lança erro genérico', () => {
    (service.findMatchById as jest.Mock).mockResolvedValue(dummyMatch);
    (service.declareUno as jest.Mock).mockImplementation(() => {
      throw new Error('bad');
    });

    return request(app.getHttpServer())
      .post('/api/match/1/declareUno')
      .set('Authorization', authHeader)
      .send({ userId: 'u' } as DeclareUnoDto)
      .expect(400)
      .expect((res) => expect(res.body.message).toContain('bad'));
  });

  it('GET /api/match/:id/hand/:userId → 404 quando jogador não está na partida', () => {
    (service.findMatchById as jest.Mock).mockResolvedValue({
      ...dummyMatch,
      players: [],
    } as Match);

    return request(app.getHttpServer())
      .get('/api/match/1/hand/u')
      .set('Authorization', authHeader)
      .expect(404);
  });

  it('POST /api/match → 201', () => {
    (service.createMatch as jest.Mock).mockResolvedValue(dummyMatch);

    return request(app.getHttpServer())
      .post('/api/match')
      .set('Authorization', authHeader)
      .send({ password: 'p', max_players: 4 } as CreateMatchDto)
      .expect(201)
      .expect((res) =>
        expect(res.body).toMatchObject({ id: '1', password: 'p' }),
      );
  });

  it('POST /api/match/:id/player → 204', () => {
    (service.findMatchById as jest.Mock).mockResolvedValue(dummyMatch);
    (service.addPlayer as jest.Mock).mockResolvedValue(undefined);

    return request(app.getHttpServer())
      .post('/api/match/1/player')
      .set('Authorization', authHeader)
      .send({ userId: 'u', isOwner: false } as AddPlayerDto)
      .expect(204);
  });

  it('POST /api/match/:id/start → 400 on error', () => {
    (service.findMatchById as jest.Mock).mockResolvedValue(dummyMatch);
    (service.startMatch as jest.Mock).mockRejectedValue(
      new Error('Partida já foi iniciada'),
    );

    return request(app.getHttpServer())
      .post('/api/match/1/start')
      .set('Authorization', authHeader)
      .expect(400)
      .expect((res) =>
        expect(res.body.message).toContain('Partida já foi iniciada'),
      );
  });

  it('POST /api/match/:id/start → 204', () => {
    (service.findMatchById as jest.Mock).mockResolvedValue(dummyMatch);
    (service.startMatch as jest.Mock).mockResolvedValue(undefined);

    return request(app.getHttpServer())
      .post('/api/match/1/start')
      .set('Authorization', authHeader)
      .expect(204);
  });

  it('POST /api/match/:id/playCard → 204', () => {
    (service.findMatchById as jest.Mock).mockResolvedValue(dummyMatch);
    (service.playCard as jest.Mock).mockResolvedValue(undefined);

    return request(app.getHttpServer())
      .post('/api/match/1/playCard')
      .set('Authorization', authHeader)
      .send({ userId: 'u', cardId: 5, chosenColor: 'RED' } as PlayCardDto)
      .expect(204);
  });

  it('POST /api/match/:id/drawCard → 201 e retorna um array de cartas', () => {
    const mockCards: Card[] = [{ id: 1, value: 1, color: 'RED' }];
    (service.findMatchById as jest.Mock).mockResolvedValue(dummyMatch);
    (service.drawCard as jest.Mock).mockReturnValue(mockCards);

    return request(app.getHttpServer())
      .post('/api/match/1/drawCard')
      .set('Authorization', authHeader)
      .send({ userId: 'u' } as DrawCardDto)
      .expect(201)
      .expect((res) => {
        expect(res.body).toEqual(mockCards);
      });
  });

  it('POST /api/match/:id/declareUno → 204', () => {
    (service.findMatchById as jest.Mock).mockResolvedValue(dummyMatch);
    (service.declareUno as jest.Mock).mockImplementation(() => {});

    return request(app.getHttpServer())
      .post('/api/match/1/declareUno')
      .set('Authorization', authHeader)
      .send({ userId: 'u' } as DeclareUnoDto)
      .expect(204);
  });

  it('POST /api/match/:id/leave → 204', () => {
    (service.leaveMatch as jest.Mock).mockResolvedValue(undefined);

    return request(app.getHttpServer())
      .post('/api/match/1/leave')
      .set('Authorization', authHeader)
      .send({ userId: 'u' })
      .expect(204);
  });

  it('POST /api/match/:id/leave → 404 quando service.leaveMatch lança NotFound', () => {
    (service.leaveMatch as jest.Mock).mockRejectedValue(
      new NotFoundException('nope'),
    );

    return request(app.getHttpServer())
      .post('/api/match/1/leave')
      .set('Authorization', authHeader)
      .send({ userId: 'u' })
      .expect(404);
  });

  it('POST /api/match/:id/leave → 400 quando service.leaveMatch lança erro genérico', () => {
    (service.leaveMatch as jest.Mock).mockRejectedValue(new Error('bad'));

    return request(app.getHttpServer())
      .post('/api/match/1/leave')
      .set('Authorization', authHeader)
      .send({ userId: 'u' })
      .expect(400)
      .expect((res) => expect(res.body.message).toContain('bad'));
  });

  it('POST /api/match/:id/finish → 200 e retorna Match', () => {
    (service.finishMatch as jest.Mock).mockResolvedValue({
      ...dummyMatch,
      status: MatchStatus.FINISHED,
    } as Match);

    return request(app.getHttpServer())
      .post('/api/match/1/finish')
      .set('Authorization', authHeader)
      .expect(200)
      .expect((res) => expect(res.body.status).toBe(MatchStatus.FINISHED));
  });

  it('POST /api/match/:id/finish → 400 quando service.finishMatch lança erro', () => {
    (service.finishMatch as jest.Mock).mockRejectedValue(new Error('bad'));

    return request(app.getHttpServer())
      .post('/api/match/1/finish')
      .set('Authorization', authHeader)
      .expect(400)
      .expect((res) => expect(res.body.message).toContain('bad'));
  });

  it('GET /api/match/:id/state → 200 retorna game state', () => {
    const state = {
      id: '1',
      code: 'ABC',
      status: MatchStatus.IN_PROGRESS,
      players: 2,
      direction: PlayDirection.CLOCKWISE,
      drawStack: 1,
      topDiscard: { id: 9, color: 'RED' as 'RED', value: 5 },
      lastPlayedCard: { id: 9, color: 'RED' as 'RED', value: 5 },
    };
    (service.getGameState as jest.Mock).mockResolvedValue(state);

    return request(app.getHttpServer())
      .get('/api/match/1/state')
      .set('Authorization', authHeader)
      .expect(200)
      .expect((res) => expect(res.body).toMatchObject(state));
  });

  it('GET /api/match/:id/currentPlayer → 200', () => {
    const player: Player = {
      userId: 'u',
      hand: [],
      spokeUno: false,
      isOwner: false,
    };
    (service.findMatchById as jest.Mock).mockResolvedValue(dummyMatch);
    (service.getCurrentPlayer as jest.Mock).mockReturnValue(player);

    return request(app.getHttpServer())
      .get('/api/match/1/currentPlayer')
      .set('Authorization', authHeader)
      .expect(200, player);
  });

  it('GET /api/match/:id/topDiscard → 200', () => {
    const top: Card = { id: 7, color: 'GREEN' as 'GREEN', value: 2 };
    (service.findMatchById as jest.Mock).mockResolvedValue(dummyMatch);
    (service.getTopDiscardCard as jest.Mock).mockReturnValue(top);

    return request(app.getHttpServer())
      .get('/api/match/1/topDiscard')
      .set('Authorization', authHeader)
      .expect(200, top);
  });

  it('GET /api/match/:id/current/validCards → 200', () => {
    const valids: Card[] = [{ id: 3, color: 'YELLOW' as 'YELLOW', value: 9 }];
    (service.findMatchById as jest.Mock).mockResolvedValue(dummyMatch);
    (service.getCurrentPlayerValidCards as jest.Mock).mockReturnValue(valids);

    return request(app.getHttpServer())
      .get('/api/match/1/current/validCards')
      .set('Authorization', authHeader)
      .expect(200, valids);
  });

  it('GET /api/match/:id → 200 and payload matches', () => {
    (service.findMatchById as jest.Mock).mockResolvedValue(dummyMatch);

    return request(app.getHttpServer())
      .get('/api/match/1')
      .set('Authorization', authHeader)
      .expect(200)
      .expect((res) => {
        expect(res.body.id).toBe(dummyMatch.id);
        expect(res.body.code).toBe(dummyMatch.code);
        expect(res.body.password).toBe(dummyMatch.password);
        expect(res.body.status).toBe(dummyMatch.status);
        expect(res.body.max_players).toBe(dummyMatch.max_players);
        expect(res.body.createdAt).toBe(dummyMatch.createdAt.toISOString());
        expect(res.body.updatedAt).toBe(dummyMatch.updatedAt.toISOString());
        expect(res.body.players).toEqual(dummyMatch.players);
        expect(res.body.deck).toEqual(dummyMatch.deck);
        expect(res.body.discardPile).toEqual(dummyMatch.discardPile);
        expect(res.body.currentPlayerIndex).toBe(dummyMatch.currentPlayerIndex);
        expect(res.body.direction).toBe(dummyMatch.direction);
        expect(res.body.drawStack).toBe(dummyMatch.drawStack);
        expect(res.body.hands).toEqual(dummyMatch.hands);
      });
  });

  it('GET /api/match/:id/players → 200', () => {
    const players: Player[] = [
      { userId: 'u', hand: [], spokeUno: false, isOwner: false },
    ];
    (service.findMatchById as jest.Mock).mockResolvedValue({
      ...dummyMatch,
      players,
    } as Match);

    return request(app.getHttpServer())
      .get('/api/match/1/players')
      .set('Authorization', authHeader)
      .expect(200, players);
  });

  it('GET /api/match/:id/hand/:userId → 200', () => {
    const card: Card = { id: 1, color: 'RED' as 'RED', value: 5 };
    (service.findMatchById as jest.Mock).mockResolvedValue({
      ...dummyMatch,
      players: [{ userId: 'u', hand: [card], spokeUno: false, isOwner: false }],
    } as Match);

    return request(app.getHttpServer())
      .get('/api/match/1/hand/u')
      .set('Authorization', authHeader)
      .expect(200, [card]);
  });

  it('GET /api/match/:id/isTurn/:userId → 200', () => {
    (service.findMatchById as jest.Mock).mockResolvedValue(dummyMatch);
    (service.isPlayerTurn as jest.Mock).mockReturnValue(true);

    return request(app.getHttpServer())
      .get('/api/match/1/isTurn/u')
      .set('Authorization', authHeader)
      .expect(200, { yourTurn: true });
  });
});
