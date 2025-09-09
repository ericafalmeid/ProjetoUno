import { Injectable, NotFoundException } from '@nestjs/common';
import { Round } from '../round/round.model';
import { PrismaService } from '../../database/prisma.service';
import { CreateRoundDto } from './dto/round.model.dto';
import { UserMatchService } from '../user_match/userMatch.service';

@Injectable()
export class RoundService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly userMatchService: UserMatchService,
  ) {}

  async getHistoryByUserMatch(userMatchId: number): Promise<Round[]> {
    return this.prisma.round.findMany({
      where: { user_match_id: userMatchId },
      orderBy: { round: 'asc' },
    });
  }

  async createRound(createRound: CreateRoundDto): Promise<Round> {
    await this.userMatchService.existsorFail(createRound.user_match_id);

    return await this.prisma.round.create({
      data: {
        ...createRound,
      },
    });
  }
}
