import { Test, TestingModule } from '@nestjs/testing';
import { MatchRepository } from '../match.repository';
import { PrismaService } from '../../../database/prisma.service';
import { NotFoundException } from '@nestjs/common';
import { CreateMatchDto } from '../dto/create-match.dto';
import { MatchStatus } from '../match.model';

// simulamos o PrismaService completo apenas com o que precisamos, e forçamos o tipo
const mockPrismaService = {
  match: {
    findUnique: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
  },
  user_match: {
    create: jest.fn(),
    delete: jest.fn(),
  },
} as unknown as PrismaService;

// Mock do uuid
jest.mock('crypto', () => ({
  randomUUID: jest.fn(() => 'mocked-uuid'),
}));

describe('MatchRepository', () => {
  let repository: MatchRepository;
  let prisma: PrismaService;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MatchRepository,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    repository = module.get(MatchRepository);
    prisma = module.get(PrismaService);
  });

  it('should be defined', () => {
    expect(repository).toBeDefined();
  });

  // --- generateMatchCode (privado) e o formato do código
  it('generateMatchCode → retorna 6 chars alfanuméricos maiúsculos', () => {
    const code = (repository as any).generateMatchCode();
    expect(code).toMatch(/^[A-Z0-9]{6}$/);
  });

  describe('create', () => {
    const dto: CreateMatchDto = { password: 'test123', max_players: 4 };
    const prismaMatch: any = {
      id: 'mocked-uuid',
      code: 'ABC123',
      password: 'test123',
      status: 'WAITING',
      max_players: 4,
      created_at: new Date(),
      updated_at: new Date(),
      started_at: null,
      finished_at: null,
      users: [],
    };

    it('creates a new match', async () => {
      (prisma.match.findUnique as jest.Mock).mockResolvedValue(null);
      (prisma.match.create as jest.Mock).mockResolvedValue(prismaMatch);
      jest
        .spyOn(repository as any, 'generateMatchCode')
        .mockReturnValue('ABC123');

      const result = await repository.create(dto);

      expect(prisma.match.create).toHaveBeenCalledWith({
        data: {
          id: 'mocked-uuid',
          code: 'ABC123',
          password: 'test123',
          status: MatchStatus.WAITING,
          max_players: 4,
          created_at: expect.any(Date),
          updated_at: expect.any(Date),
        },
        include: { users: { include: { user: true } } },
      });
      expect(result.id).toBe('mocked-uuid');
      expect(result.code).toBe('ABC123');
      expect(result.status).toBe(MatchStatus.WAITING);
    });

    it('retries code if first is not unique', async () => {
      (prisma.match.findUnique as jest.Mock)
        .mockResolvedValueOnce(prismaMatch)
        .mockResolvedValueOnce(null);
      (prisma.match.create as jest.Mock).mockResolvedValue({
        ...prismaMatch,
        code: 'XYZ789',
      });
      jest
        .spyOn(repository as any, 'generateMatchCode')
        .mockReturnValueOnce('ABC123')
        .mockReturnValueOnce('XYZ789');

      const result = await repository.create(dto);

      expect(prisma.match.findUnique).toHaveBeenCalledTimes(2);
      expect(result.code).toBe('XYZ789');
    });

    // --- create: usa fallback de max_players quando não vier no DTO
    it('create → usa max_players=4 quando não informado no DTO', async () => {
      const prismaMatchNoMax: any = {
        id: 'mocked-uuid',
        code: 'ABC123',
        password: 'x',
        status: 'WAITING',
        max_players: 4,
        created_at: new Date(),
        updated_at: new Date(),
        started_at: null,
        finished_at: null,
        users: [],
      };

      (prisma.match.findUnique as jest.Mock).mockResolvedValue(null);
      (prisma.match.create as jest.Mock).mockResolvedValue(prismaMatchNoMax);
      jest
        .spyOn(repository as any, 'generateMatchCode')
        .mockReturnValue('ABC123');

      const result = await repository.create({
        password: 'x',
      } as CreateMatchDto);

      expect(prisma.match.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          max_players: 4,
        }),
        include: { users: { include: { user: true } } },
      });
      expect(result.max_players).toBe(4);
    });
  });

  describe('findById', () => {
    const prismaMatch: any = {
      id: 'test-id',
      code: 'ABC123',
      password: 'test123',
      status: 'WAITING',
      max_players: 4,
      created_at: new Date(),
      updated_at: new Date(),
      started_at: null,
      finished_at: null,
      users: [
        {
          user_id: 'user-1',
          owner: true,
          user: { id: 'user-1', name: 'Test' },
        },
      ],
    };

    it('returns a match if found', async () => {
      (prisma.match.findUnique as jest.Mock).mockResolvedValue(prismaMatch);
      const result = await repository.findById('test-id');

      expect(prisma.match.findUnique).toHaveBeenCalledWith({
        where: { id: 'test-id' },
        include: { users: { include: { user: true } } },
      });
      expect(result.players[0].userId).toBe('user-1');
      expect(result.players[0].isOwner).toBe(true);
    });

    it('throws NotFoundException if not found', async () => {
      (prisma.match.findUnique as jest.Mock).mockResolvedValue(null);
      await expect(repository.findById('nope')).rejects.toThrow(
        NotFoundException,
      );
    });

    // --- findById: quando prisma retorna users: undefined → players: []
    it('findById → mapeia players como [] quando users vem undefined', async () => {
      const prismaMatchNoUsers: any = {
        id: 'id-1',
        code: 'C0D3',
        password: 'p',
        status: 'WAITING',
        max_players: 4,
        created_at: new Date(),
        updated_at: new Date(),
        started_at: null,
        finished_at: null,
        // users: undefined
      };
      (prisma.match.findUnique as jest.Mock).mockResolvedValue(
        prismaMatchNoUsers,
      );

      const res = await repository.findById('id-1');
      expect(res.players).toEqual([]);
    });
  });

  describe('findByCode', () => {
    const prismaMatch: any = {
      id: 'test-id',
      code: 'ABC123',
      password: 'test123',
      status: 'WAITING',
      max_players: 4,
      created_at: new Date(),
      updated_at: new Date(),
      started_at: null,
      finished_at: null,
      users: [],
    };

    it('returns by code', async () => {
      (prisma.match.findUnique as jest.Mock).mockResolvedValue(prismaMatch);
      const result = await repository.findByCode('ABC123');

      expect(prisma.match.findUnique).toHaveBeenCalledWith({
        where: { code: 'ABC123' },
        include: { users: { include: { user: true } } },
      });
      expect(result.code).toBe('ABC123');
    });

    it('throws if not found by code', async () => {
      (prisma.match.findUnique as jest.Mock).mockResolvedValue(null);
      await expect(repository.findByCode('XXX')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('update', () => {
    const updated: any = {
      id: 'test-id',
      code: 'ABC123',
      password: 'test123',
      status: 'IN_PROGRESS',
      max_players: 4,
      created_at: new Date(),
      updated_at: new Date(),
      started_at: new Date(),
      finished_at: null,
      users: [],
    };

    it('updates a match', async () => {
      (prisma.match.update as jest.Mock).mockResolvedValue(updated);
      const data = {
        status: MatchStatus.IN_PROGRESS,
        started_at: updated.started_at,
      };
      const result = await repository.update('test-id', data);

      expect(prisma.match.update).toHaveBeenCalledWith({
        where: { id: 'test-id' },
        data: {
          status: MatchStatus.IN_PROGRESS,
          started_at: updated.started_at,
          finished_at: undefined,
          updated_at: expect.any(Date),
        },
        include: { users: { include: { user: true } } },
      });
      expect(result.status).toBe(MatchStatus.IN_PROGRESS);
    });
  });

  describe('addPlayer / removePlayer', () => {
    it('addPlayer calls prisma', async () => {
      await repository.addPlayer('m1', 'u1', false);
      expect(prisma.user_match.create as jest.Mock).toHaveBeenCalledWith({
        data: { user_id: 'u1', match_id: 'm1', owner: false },
      });
    });

    it('removePlayer calls prisma', async () => {
      await repository.removePlayer('m1', 'u1');
      expect(prisma.user_match.delete as jest.Mock).toHaveBeenCalledWith({
        where: { user_id_match_id: { user_id: 'u1', match_id: 'm1' } },
      });
    });
  });
});
