import { Test, TestingModule } from '@nestjs/testing';
import { CardModule } from '../card.module';
import { CardService } from '../card.service';

describe('CardModule', () => {
  let cardModule: CardModule;

  beforeEach(() => {
    cardModule = new CardModule();
  });

  it('should be defined', () => {
    expect(cardModule).toBeDefined();
  });

  it('should compile the module', async () => {
    const module: TestingModule = await Test.createTestingModule({
      imports: [CardModule],
    }).compile();

    expect(module).toBeDefined();
  });

  it('should provide CardService', async () => {
    const module: TestingModule = await Test.createTestingModule({
      imports: [CardModule],
    }).compile();

    const cardService = module.get<CardService>(CardService);
    expect(cardService).toBeDefined();
  });
});
