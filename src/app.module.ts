import { Module, MiddlewareConsumer, NestModule } from '@nestjs/common';
import { PrismaModule } from './database/prisma.module';
import { CardModule } from './modules/card/card.module';
import { UserModule } from './modules/user/user.module';
import { AuthModule } from './modules/auth/auth.module';
import { MatchModule } from './modules/match/match.module';
import { RoundModule } from './modules/round/round.module';
import { TrackingModule } from './modules/tracking/tracking.module';
import { UserMatch } from './modules/user_match/userMatch.module';
import { LRUCacheInterceptor } from './common/memorization/l-r-u-cache.interceptor';
import { TrackingMiddleware } from './modules/tracking/tracking.middleware';

@Module({
  imports: [
    PrismaModule,
    CardModule,
    UserModule,
    RoundModule,
    MatchModule,
    UserMatch,
    AuthModule,
    TrackingModule,
  ],
  controllers: [],
  providers: [
    {
      provide: 'APP_INTERCEPTOR',
      useClass: LRUCacheInterceptor,
    },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(TrackingMiddleware).forRoutes('*');
  }
}
