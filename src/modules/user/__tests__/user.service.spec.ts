import { Test, TestingModule } from '@nestjs/testing';
import { UserService } from '../user.service';
import { PrismaService } from '../../../database/prisma.service';
import { UserPasswordService } from '../UserPassword.service';
import { UserValidatorService } from '../UserValidator.service';
import { CreateUserDto } from '../dto/create-user.dto';
import { UpdateUserDto } from '../dto/update-user.dto';

jest.mock('bcrypt', () => ({
  hash: jest.fn().mockResolvedValue('hashedPassword'),
}));

const mockPrismaService = {
  user: {
    findFirst: jest.fn(),
    findUnique: jest.fn(),
    create: jest.fn(),
    findMany: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  },
};

const mockUserPasswordService = {
  hash: jest.fn().mockResolvedValue('hashedPassword'),
  compare: jest.fn(),
};

const mockUserValidatorService = {
  ensureUniqueEmailAndName: jest.fn(),
  existsOrFail: jest.fn(),
};

describe('UserService', () => {
  let service: UserService;

  const userPublicSelect = {
    id: true,
    name: true,
    email: true,
    created_at: true,
    updated_at: true,
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UserService,
        { provide: PrismaService, useValue: mockPrismaService },
        { provide: UserPasswordService, useValue: mockUserPasswordService },
        { provide: UserValidatorService, useValue: mockUserValidatorService },
      ],
    }).compile();

    service = module.get<UserService>(UserService);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    const createUserDto: CreateUserDto = {
      name: 'Test User',
      email: 'test@example.com',
      password: 'password',
    };

    const userRecord = {
      id: '1',
      name: 'Test User',
      email: 'test@example.com',
      created_at: new Date(),
      updated_at: new Date(),
    };

    it('should create a new user successfully', async () => {
      mockUserValidatorService.ensureUniqueEmailAndName.mockResolvedValue(
        undefined,
      );
      mockUserPasswordService.hash.mockResolvedValue('hashedPassword');
      mockPrismaService.user.create.mockResolvedValue(userRecord);

      const result = await service.create(createUserDto);

      expect(
        mockUserValidatorService.ensureUniqueEmailAndName,
      ).toHaveBeenCalledWith(createUserDto.email, createUserDto.name);
      expect(mockUserPasswordService.hash).toHaveBeenCalledWith('password');
      expect(mockPrismaService.user.create).toHaveBeenCalledWith({
        data: { ...createUserDto, password: 'hashedPassword' },
        select: userPublicSelect,
      });
      expect(result).toEqual({
        message: 'User registered successfully',
        user: userRecord,
      });
    });
  });

  describe('findByName', () => {
    it('should return a user with password when found', async () => {
      const userName = 'Test User';
      const user = {
        id: '1',
        name: userName,
        email: 'test@example.com',
        password: 'hashedPassword',
        created_at: new Date(),
        updated_at: new Date(),
      };

      mockPrismaService.user.findUnique.mockResolvedValue(user);

      const result = await service.findByName(userName);

      expect(mockPrismaService.user.findUnique).toHaveBeenCalledWith({
        where: { name: userName },
      });
      expect(result).toEqual(user);
    });
  });

  describe('findAll', () => {
    it('should return an array of users', async () => {
      const users = [
        { id: '1', name: 'User 1', email: 'user1@example.com' },
        { id: '2', name: 'User 2', email: 'user2@example.com' },
      ];
      mockPrismaService.user.findMany.mockResolvedValue(users);

      const result = await service.findAll();

      expect(mockPrismaService.user.findMany).toHaveBeenCalledWith({
        select: userPublicSelect,
      });
      expect(result).toEqual(users);
    });
  });

  describe('findOne', () => {
    it('should return a single user', async () => {
      const user = { id: '1', name: 'Test User', email: 'test@example.com' };
      mockUserValidatorService.existsOrFail.mockResolvedValue(user);

      const result = await service.findOne('1');

      expect(mockUserValidatorService.existsOrFail).toHaveBeenCalledWith('1');
      expect(result).toEqual(user);
    });
  });

  describe('update', () => {
    const userId = '1';
    const user = {
      id: userId,
      name: 'Test User',
      email: 'test@example.com',
      password: 'password',
      created_at: new Date(),
      updated_at: new Date(),
    };

    it('should update a user successfully (with password)', async () => {
      const updateUserDto: UpdateUserDto = { password: 'new_password' };
      mockUserValidatorService.existsOrFail.mockResolvedValue(user);
      mockUserPasswordService.hash.mockResolvedValue('hashedPassword');
      mockPrismaService.user.update.mockResolvedValue({
        ...user,
        ...updateUserDto,
      });

      await service.update(userId, updateUserDto);

      expect(mockUserPasswordService.hash).toHaveBeenCalledWith('new_password');
      expect(mockPrismaService.user.update).toHaveBeenCalledWith({
        where: { id: userId },
        data: { password: 'hashedPassword' },
        select: userPublicSelect,
      });
    });
  });

  describe('remove', () => {
    it('should remove a user successfully', async () => {
      const user = { id: '1', name: 'Test User', email: 'test@example.com' };
      mockUserValidatorService.existsOrFail.mockResolvedValue(user);
      mockPrismaService.user.delete.mockResolvedValue(user);

      const result = await service.remove('1');

      expect(mockUserValidatorService.existsOrFail).toHaveBeenCalledWith('1');
      expect(mockPrismaService.user.delete).toHaveBeenCalledWith({
        where: { id: '1' },
      });
      expect(result).toEqual({ message: 'User deleted successfully' });
    });
  });
});
