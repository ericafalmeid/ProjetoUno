import { Module } from '@nestjs/common';
import { CardService } from './card.service';

@Module({
  imports: [],
  controllers: [],
  providers: [CardService],
  exports: [CardService],
})
export class CardModule {}
