import { Test, TestingModule } from '@nestjs/testing';
import { TokenBlocklistService } from '../blocklist/token-blocklist.service';

describe('TokenBlocklistService', () => {
  let service: TokenBlocklistService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [TokenBlocklistService],
    }).compile();

    service = module.get<TokenBlocklistService>(TokenBlocklistService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should add a token to the blocklist', () => {
    const token = 'my-token';
    service.addToBlocklist(token);
    expect(service.isBlocklisted(token)).toBe(true);
  });

  it('should return false for a token not in the blocklist', () => {
    const token = 'another-token';
    expect(service.isBlocklisted(token)).toBe(false);
  });
});
