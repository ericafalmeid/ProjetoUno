import { Module } from '@nestjs/common';
import { Maybe } from './maybe';
import { just } from './just';
import { nothing } from './nothing';

@Module({
  imports: [],
  controllers: [],
  providers: [],
  exports: [Maybe, just, nothing],
})
export class MaybeModule {}
