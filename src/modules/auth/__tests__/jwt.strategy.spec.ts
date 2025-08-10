import { Test, TestingModule } from '@nestjs/testing';
import { JwtStrategy } from '../strategies/jwt.strategy';

describe('JwtStrategy', () => {
  let strategy: JwtStrategy;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [JwtStrategy],
    }).compile();

    strategy = module.get<JwtStrategy>(JwtStrategy);
  });

  it('should be defined', () => {
    expect(strategy).toBeDefined();
  });

  describe('validate', () => {
    it('should return an object with userId and name from payload', () => {
      const payload = {
        sub: 'user-id-123@',
        name: 'testuser',
      };

      const result = strategy.validate(payload);

      expect(result).toEqual({
        sub: 'user-id-123@',
        name: 'testuser',
      });
    });
  });
});
