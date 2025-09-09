import { Module } from '@nestjs/common';
import { UserMatchService } from './userMatch.service';

@Module({
  controllers: [],
  providers: [UserMatchService],
  exports: [UserMatchService],
})
export class UserMatch {}
