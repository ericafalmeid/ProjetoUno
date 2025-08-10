import { Test, TestingModule } from '@nestjs/testing';
import { MatchModule } from '../match.module';
import { MatchService } from '../match.service';
import { MatchController } from '../match.controller';
import { MatchRepository } from '../match.repository';
import { CardModule } from '../../card/card.module';
import { PrismaModule } from '../../../database/prisma.module';

describe('MatchModule', () => {
  let module: TestingModule;

  beforeEach(async () => {
    module = await Test.createTestingModule({
      imports: [MatchModule],
    }).compile();
  });

  afterEach(async () => {
    if (module) {
      await module.close();
    }
  });

  it('should be defined', () => {
    expect(module).toBeDefined();
  });

  it('should have MatchController', () => {
    const controller = module.get<MatchController>(MatchController);
    expect(controller).toBeDefined();
  });

  it('should have MatchService', () => {
    const service = module.get<MatchService>(MatchService);
    expect(service).toBeDefined();
  });

  it('should have MatchRepository', () => {
    const repository = module.get<MatchRepository>(MatchRepository);
    expect(repository).toBeDefined();
  });

  it('should export MatchService', () => {
    const service = module.get<MatchService>(MatchService);
    expect(service).toBeDefined();
  });
});
