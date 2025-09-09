import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { RoundController } from '../../src/modules/round/round.controller';
import { RoundService } from '../../src/modules/round/round.service';
import { Round } from '../../src/modules/round/round.model';
import { JwtAuthGuard } from '../../src/modules/auth/guards/jwt-auth.guard';

describe('RoundController (e2e)', () => {
  let app: INestApplication;

  const mockUserMatchService = {
    existsorFail: jest.fn().mockResolvedValue(true),
  };
  const mockPrismaService = {
    round: {
      create: jest.fn(),
      findMany: jest.fn(),
    },
  };

  const mockRoundService = new RoundService(
    mockPrismaService as any,
    mockUserMatchService as any,
  );

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      controllers: [RoundController],
      providers: [{ provide: RoundService, useValue: mockRoundService }],
    })
      // sobrescreve JwtAuthGuard para sempre passar
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  const userMatchId = 1;
  const roundsMock: Round[] = [
    new Round(1, userMatchId, [1, 2, 3], 10, new Date(), new Date(), 1),
    new Round(2, userMatchId, [4, 5, 6], 15, new Date(), new Date(), 2),
  ];

  it('/rounds/create (POST) - should create a round successfully', async () => {
    mockPrismaService.round.create.mockResolvedValueOnce(roundsMock[0]);

    const createDto = {
      user_match_id: userMatchId,
      hand: [1, 2, 3],
      score: 10,
      round: 1,
    };

    const res = await request(app.getHttpServer())
      .post('/rounds/create')
      .send(createDto)
      .expect(201);

    expect(res.body.id).toBe(roundsMock[0].id);
    expect(mockUserMatchService.existsorFail).toHaveBeenCalledWith(
      createDto.user_match_id,
    );
  });

  it('/rounds/history/:userMatchId (GET) - should return round history', async () => {
    mockPrismaService.round.findMany.mockResolvedValueOnce(roundsMock);

    const res = await request(app.getHttpServer())
      .get(`/rounds/history/${userMatchId}`)
      .expect(200);

    expect(res.body).toHaveLength(roundsMock.length);
    expect(res.body[0].id).toBe(roundsMock[0].id);
  });
});
