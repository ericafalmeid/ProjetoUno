import { Module, MiddlewareConsumer, NestModule } from '@nestjs/common';
import { TrackingMiddleware } from './tracking.middleware';
import { TrackingController } from './tracking.controller';
import { TrackingService } from './tracking.service';

@Module({
  controllers: [TrackingController],
  providers: [TrackingService],
})
export class TrackingModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(TrackingMiddleware).forRoutes('*');
  }
}
