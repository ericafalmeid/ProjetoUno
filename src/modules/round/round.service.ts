import { Injectable, NotFoundException } from '@nestjs/common';
import { Round } from '../round/round.model';
import { PrismaService } from '../../database/prisma.service';
import { CreateRoundDto } from './dto/round.model.dto';

@Injectable()
export class RoundService {
  constructor(private readonly prisma: PrismaService) {}

  async getHistoryByUserMatch(userMatchId: number): Promise<Round[]> {
    return this.prisma.round.findMany({
      where: { user_match_id: userMatchId },
      orderBy: { round: 'asc' },
    });
  }

  async createRound(createRound: CreateRoundDto): Promise<Round> {
    const userMatchExists = await this.prisma.user_match.findUnique({
      where: { id: createRound.user_match_id },
    });

    if (!userMatchExists) {
      throw new NotFoundException('User match not found');
    }

    return await this.prisma.round.create({
      data: {
        ...createRound,
      },
    });
  }
}
