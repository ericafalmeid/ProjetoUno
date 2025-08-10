import { Test, TestingModule } from '@nestjs/testing';
import { UserMatchService } from '../userMatch.service';
import { PrismaService } from '../../../database/prisma.service';
import { NotFoundException } from '@nestjs/common';

describe('UserMatchService', () => {
  let service: UserMatchService;

  const mockPrisma = {
    user_match: {
      create: jest.fn(),
      findUnique: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UserMatchService,
        {
          provide: PrismaService,
          useValue: mockPrisma,
        },
      ],
    }).compile();

    service = module.get<UserMatchService>(UserMatchService);

    jest.clearAllMocks();
  });

  it('should create a user match', async () => {
    const createDto = {
      user_id: 'user1',
      match_id: 'match1',
      owner: true,
      spoke_uno: true,
    };

    const expectedResult = { id: 1, ...createDto, rounds: [] };

    mockPrisma.user_match.create.mockResolvedValue(expectedResult);

    const result = await service.createUserMatch(createDto);

    expect(mockPrisma.user_match.create).toHaveBeenCalledWith({
      data: createDto,
      include: { rounds: true },
    });
    expect(result).toEqual(expectedResult);
  });

  it('should get a user match by id', async () => {
    const expectedResult = {
      id: 1,
      user_id: 'user1',
      match_id: 'match1',
      owner: true,
      spoke_uno: true,
      rounds: [],
    };

    mockPrisma.user_match.findUnique.mockResolvedValue(expectedResult);

    const result = await service.getUserMatchById(1);

    expect(mockPrisma.user_match.findUnique).toHaveBeenCalledWith({
      where: { id: 1 },
      include: { rounds: true },
    });
    expect(result).toEqual(expectedResult);
  });

  it('should throw NotFoundException if user match not found', async () => {
    mockPrisma.user_match.findUnique.mockResolvedValue(null);

    await expect(service.getUserMatchById(999)).rejects.toThrow(
      NotFoundException,
    );
  });
});
