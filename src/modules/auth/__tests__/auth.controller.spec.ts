import { Test, TestingModule } from '@nestjs/testing';
import { AuthController } from '../auth.controller';
import { AuthService } from '../auth.service';
import { UnauthorizedException } from '@nestjs/common';
import { LoginDto } from '../dto/login.dto';
import { Request } from 'express';
import { TokenBlocklistService } from '../blocklist/token-blocklist.service';

const mockAuthService = {
  validateUser: jest.fn(),
  login: jest.fn(),
};

const mockTokenBlocklistService = {
  addToBlocklist: jest.fn(),
};

describe('AuthController', () => {
  let controller: AuthController;

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        { provide: AuthService, useValue: mockAuthService },
        { provide: TokenBlocklistService, useValue: mockTokenBlocklistService },
      ],
    }).compile();

    controller = module.get<AuthController>(AuthController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('login', () => {
    const loginDto: LoginDto = { name: 'testuser', password: 'password' };
    const userPayload = { id: '1', name: 'testuser' };
    const token = { access_token: 'test_token' };

    it('should return an access token on successful login', async () => {
      mockAuthService.validateUser.mockResolvedValue(userPayload);
      mockAuthService.login.mockReturnValue(token);

      const result = await controller.login(loginDto);

      expect(mockAuthService.validateUser).toHaveBeenCalledWith(
        loginDto.name,
        loginDto.password,
      );
      expect(mockAuthService.login).toHaveBeenCalledWith(userPayload);
      expect(result).toEqual(token);
    });

    it('should throw UnauthorizedException on failed login', async () => {
      mockAuthService.validateUser.mockResolvedValue(null);

      await expect(controller.login(loginDto)).rejects.toThrow(
        UnauthorizedException,
      );

      expect(mockAuthService.login).not.toHaveBeenCalled();
    });
  });

  describe('logout', () => {
    it('should add the token to the blocklist and return a success message', () => {
      const token = 'valid-jwt-token';
      const mockRequest = {
        headers: {
          authorization: `Bearer ${token}`,
        },
      } as Request;

      const result = controller.logout(mockRequest);

      expect(mockTokenBlocklistService.addToBlocklist).toHaveBeenCalledWith(
        token,
      );

      expect(result).toEqual({ message: 'User logged out successfully' });
    });

    it('should not call the blocklist service if no token is provided', () => {
      const mockRequest = {
        headers: {},
      } as Request;

      controller.logout(mockRequest);

      expect(mockTokenBlocklistService.addToBlocklist).not.toHaveBeenCalled();
    });
  });
});
