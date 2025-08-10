import { Module } from '@nestjs/common';
import { MatchService } from './match.service';
import { MatchController } from './match.controller';
import { MatchRepository } from './match.repository';
import { CardModule } from '../card/card.module';
import { PrismaModule } from '../../database/prisma.module';

@Module({
  imports: [CardModule, PrismaModule],
  controllers: [MatchController],
  providers: [MatchService, MatchRepository],
  exports: [MatchService],
})
export class MatchModule {}
