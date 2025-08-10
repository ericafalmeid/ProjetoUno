import { Module } from '@nestjs/common';
import { UserMatchService } from './userMatch.service';
import { UserMatchController } from './userMatch.controller';

@Module({
  controllers: [UserMatchController],
  providers: [UserMatchService],
})
export class UserMatch {}
