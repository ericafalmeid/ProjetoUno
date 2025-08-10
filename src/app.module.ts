import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './database/prisma.module';
import { CardModule } from './modules/card/card.module';
import { UserModule } from './modules/user/user.module';
import { AuthModule } from './modules/auth/auth.module';
import { MatchModule } from './modules/match/match.module';
import { RoundModule } from './modules/round/round.module';
import { UserMatch } from './modules/user_match/userMatch.module';

@Module({
  imports: [
    PrismaModule,
    CardModule,
    UserModule,
    RoundModule,
    MatchModule,
    UserMatch,
    AuthModule
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
