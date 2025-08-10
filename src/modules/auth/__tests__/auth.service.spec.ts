import { Test, TestingModule } from '@nestjs/testing';
import { AuthService } from '../auth.service';
import { UserService } from '../../user/user.service';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';

const mockUserService = {
  findByName: jest.fn(),
};

const mockJwtService = {
  sign: jest.fn(),
};

jest.mock('bcrypt', () => ({
  compare: jest.fn(),
}));

describe('AuthService', () => {
  let service: AuthService;

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: UserService, useValue: mockUserService },
        { provide: JwtService, useValue: mockJwtService },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('validateUser', () => {
    const userName = 'testuser';
    const userInDb = {
      id: '1',
      name: userName,
      email: 'test@test.com',
      password: 'hashedPassword',
    };

    it('should return user object on valid credentials', async () => {
      mockUserService.findByName.mockResolvedValue(userInDb);
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);

      const result = await service.validateUser(userName, 'correct_password');

      expect(mockUserService.findByName).toHaveBeenCalledWith(userName);
      expect(bcrypt.compare).toHaveBeenCalledWith(
        'correct_password',
        'hashedPassword',
      );
      expect(result).toEqual({
        id: '1',
        name: userName,
        email: 'test@test.com',
      });
    });

    it('should return null if user exists but password is wrong', async () => {
      mockUserService.findByName.mockResolvedValue(userInDb);
      (bcrypt.compare as jest.Mock).mockResolvedValue(false);

      const result = await service.validateUser(userName, 'wrong_password');

      expect(result).toBeNull();
    });

    it('should return null if user does not exist', async () => {
      mockUserService.findByName.mockResolvedValue(null);

      const result = await service.validateUser(
        'non_existent_user',
        'any_password',
      );

      expect(result).toBeNull();
      expect(bcrypt.compare).not.toHaveBeenCalled();
    });
  });

  describe('login', () => {
    it('should return an access token', () => {
      const user = {
        id: '1',
        name: 'testuser',
        email: 'test@test.com',
        created_at: new Date(),
        updated_at: new Date(),
      };
      const expectedToken = 'generated_jwt_token';
      mockJwtService.sign.mockReturnValue(expectedToken);

      const result = service.login(user);

      expect(mockJwtService.sign).toHaveBeenCalledWith({
        name: user.name,
        sub: user.id,
      });
      expect(result).toEqual({ access_token: expectedToken });
    });
  });
});
