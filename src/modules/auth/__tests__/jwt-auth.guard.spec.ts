import { Test, TestingModule } from '@nestjs/testing';
import { JwtAuthGuard } from '../guards/jwt-auth.guard';
import { TokenBlocklistService } from '../blocklist/token-blocklist.service';
import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { createMock } from '@golevelup/ts-jest';

describe('JwtAuthGuard', () => {
  let guard: JwtAuthGuard;
  let tokenBlocklistService: TokenBlocklistService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [JwtAuthGuard, TokenBlocklistService],
    }).compile();

    guard = module.get<JwtAuthGuard>(JwtAuthGuard);
    tokenBlocklistService = module.get<TokenBlocklistService>(
      TokenBlocklistService,
    );
  });

  it('should be defined', () => {
    expect(guard).toBeDefined();
  });

  it('should throw UnauthorizedException if token is blocklisted', () => {
    const token = 'blocklisted-token';
    tokenBlocklistService.addToBlocklist(token);

    const mockContext: ExecutionContext = createMock<ExecutionContext>();
    (mockContext.switchToHttp as jest.Mock).mockReturnValue({
      getRequest: () => ({
        headers: {
          authorization: `Bearer ${token}`,
        },
      }),
    });

    expect(() => guard.canActivate(mockContext)).toThrow(UnauthorizedException);
  });

  it('should return true if token is valid and not blocklisted', async () => {
    const token = 'valid-token';

    const mockContext: ExecutionContext = createMock<ExecutionContext>({
      switchToHttp: () => ({
        getRequest: () => ({
          headers: {
            authorization: `Bearer ${token}`,
          },
        }),
      }),
    });

    const canActivateParentSpy = jest
      .spyOn(Object.getPrototypeOf(guard), 'canActivate')
      .mockResolvedValue(true);

    const result = await guard.canActivate(mockContext);

    expect(result).toBe(true);
    expect(canActivateParentSpy).toHaveBeenCalled();
  });

  it('should proceed to standard JWT validation if no token is provided', async () => {
    const mockContext: ExecutionContext = createMock<ExecutionContext>({
      switchToHttp: () => ({
        getRequest: () => ({
          headers: {},
        }),
      }),
    });

    const canActivateParentSpy = jest
      .spyOn(Object.getPrototypeOf(guard), 'canActivate')
      .mockResolvedValue(true);

    await guard.canActivate(mockContext);

    expect(canActivateParentSpy).toHaveBeenCalled();
  });
});
