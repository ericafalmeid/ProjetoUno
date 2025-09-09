import { Test, TestingModule } from '@nestjs/testing';
import { Round } from '../round.model';
import { CreateRoundDto } from '../dto/round.model.dto';
import { RoundService } from '../round.service';
import { PrismaService } from '../../../database/prisma.service';
import { UserMatchService } from '../../user_match/userMatch.service';

describe('RoundService', () => {
  let service: RoundService;

  const prismaMock = {
    round: {
      findMany: jest.fn(),
      create: jest.fn(),
    },
    user_match: {
      findUnique: jest.fn(),
    },
  };

  const userMatchServiceMock = {
    existsorFail: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RoundService,
        { provide: PrismaService, useValue: prismaMock },
        { provide: UserMatchService, useValue: userMatchServiceMock },
      ],
    }).compile();

    service = module.get<RoundService>(RoundService);
  });

  it('should return the history for a user match', async () => {
    const userMatchId = 123;

    const rounds: Round[] = [
      new Round(1, userMatchId, [1, 2, 3, 4], 10, new Date(), new Date(), 1),
      new Round(2, userMatchId, [1, 2, 3, 4], 20, new Date(), new Date(), 2),
    ];

    prismaMock.round.findMany.mockResolvedValue(rounds);

    const result = await service.getHistoryByUserMatch(userMatchId);

    expect(result).toEqual(rounds);
    expect(prismaMock.round.findMany).toHaveBeenCalledWith({
      where: { user_match_id: userMatchId },
      orderBy: { round: 'asc' },
    });
  });

  it('should create a new round', async () => {
    const roundData: CreateRoundDto = {
      user_match_id: 123,
      hand: [1, 2, 3, 4],
      score: 15,
      round: 1,
    };

    const savedEntity: Round = {
      id: 1,
      ...roundData,
      created_at: new Date(),
      updated_at: new Date(),
    };

    userMatchServiceMock.existsorFail.mockResolvedValue(undefined); // 🔹 Mock do UserMatchService
    prismaMock.round.create.mockResolvedValue(savedEntity);

    const result = await service.createRound(roundData);

    expect(result).toEqual(savedEntity);
    expect(prismaMock.round.create).toHaveBeenCalledWith({
      data: roundData,
    });
  });
});
