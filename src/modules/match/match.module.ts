import { Module } from '@nestjs/common';
import { MatchService } from './match.service';
import { MatchController } from './match.controller';
import { MatchRepository } from './match.repository';
import { CardModule } from '../card/card.module';
import { PrismaModule } from '../../database/prisma.module';
import { MatchGateway } from './match.gateway';
import { UserModule } from '../user/user.module';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [CardModule, PrismaModule, UserModule, AuthModule],
  controllers: [MatchController],
  providers: [MatchService, MatchRepository, MatchGateway],
  exports: [MatchService],
})
export class MatchModule {}
