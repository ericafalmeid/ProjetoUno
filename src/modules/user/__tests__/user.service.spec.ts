import { Test, TestingModule } from '@nestjs/testing';
import { UserService } from '../user.service';
import { PrismaService } from '../../../database/prisma.service';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { CreateUserDto } from '../dto/create-user.dto';
import { UpdateUserDto } from '../dto/update-user.dto';
import * as bcrypt from 'bcrypt';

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
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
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
      mockPrismaService.user.findFirst.mockResolvedValue(null);
      mockPrismaService.user.create.mockResolvedValue(userRecord);

      const result = await service.create(createUserDto);

      expect(mockPrismaService.user.findFirst).toHaveBeenCalledWith({
        where: {
          OR: [{ email: createUserDto.email }, { name: createUserDto.name }],
        },
      });
      expect(mockPrismaService.user.create).toHaveBeenCalledWith({
        data: {
          ...createUserDto,
          password: 'hashedPassword',
        },
        select: userPublicSelect,
      });
      expect(result.user).toEqual(userRecord);
    });

    it('should throw a ConflictException if email already exists', async () => {
      mockPrismaService.user.findFirst.mockResolvedValue({
        ...userRecord,
        name: 'Another Name',
        email: createUserDto.email,
      });

      await expect(service.create(createUserDto)).rejects.toThrow(
        new ConflictException('A user with this email already exists.'),
      );
    });

    it('should throw a ConflictException if name already exists', async () => {
      mockPrismaService.user.findFirst.mockResolvedValue({
        ...userRecord,
        name: createUserDto.name,
        email: 'another-email@example.com',
      });

      await expect(service.create(createUserDto)).rejects.toThrow(
        new ConflictException('A user with this name already exists.'),
      );
    });
  });

  describe('findByName', () => {
    it('should retunr a user with password when found', async () => {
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
      mockPrismaService.user.findUnique.mockResolvedValue(user);

      const result = await service.findOne('1');

      expect(mockPrismaService.user.findUnique).toHaveBeenCalledWith({
        where: { id: '1' },
        select: userPublicSelect,
      });
      expect(result).toEqual(user);
    });

    it('should throw a NotFoundException if user is not found', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(null);

      await expect(service.findOne('1')).rejects.toThrow(NotFoundException);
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

    it('should update a user successfully', async () => {
      const updateUserDto: UpdateUserDto = { name: 'Updated Name' };
      const updatedUser = { ...user, ...updateUserDto };
      mockPrismaService.user.findUnique.mockResolvedValue(user);
      mockPrismaService.user.update.mockResolvedValue(updatedUser);

      await service.update(userId, updateUserDto);

      expect(mockPrismaService.user.update).toHaveBeenCalledWith({
        where: { id: userId },
        data: updateUserDto,
        select: userPublicSelect,
      });
    });

    it('should update a user successfully (with password)', async () => {
      const updateUserDto: UpdateUserDto = { password: 'new_password' };
      mockPrismaService.user.findUnique.mockResolvedValue(userId);

      await service.update(userId, updateUserDto);

      expect(bcrypt.hash).toHaveBeenCalledWith('new_password', 10);
      expect(mockPrismaService.user.update).toHaveBeenCalledWith({
        where: { id: userId },
        data: { password: 'hashedPassword' },
        select: userPublicSelect,
      });
    });

    it('should throw a NotFoundException if user to update is not found', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(null);

      await expect(service.update('1', {})).rejects.toThrow(NotFoundException);
    });
  });

  describe('remove', () => {
    it('should remove a user successfully', async () => {
      const user = { id: '1', name: 'Test User', email: 'test@example.com' };
      mockPrismaService.user.findUnique.mockResolvedValue(user);
      mockPrismaService.user.delete.mockResolvedValue(user);

      const result = await service.remove('1');

      expect(result).toEqual({ message: 'User deleted successfully' });
      expect(mockPrismaService.user.findUnique).toHaveBeenCalledWith({
        where: { id: '1' },
      });
      expect(mockPrismaService.user.delete).toHaveBeenCalledWith({
        where: { id: '1' },
      });
    });

    it('should throw a NotFoundException if user to remove is not found', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(null);

      await expect(service.remove('1')).rejects.toThrow(NotFoundException);
    });
  });
});
