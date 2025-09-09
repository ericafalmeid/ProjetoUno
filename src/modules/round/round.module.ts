import { Module } from '@nestjs/common';
import { RoundService } from './round.service';
import { RoundController } from './round.controller';
import { UserMatch } from '../user_match/userMatch.module';

@Module({
  imports: [UserMatch],
  controllers: [RoundController],
  providers: [RoundService],
})
export class RoundModule {}
