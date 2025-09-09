import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { UserMatch } from './userMatch.model';
import { CreateUserMatchDto } from './dto/createUserMath.dto';

@Injectable()
export class UserMatchService {
  constructor(private readonly prisma: PrismaService) {}

  async createUserMatch(
    createUserMatchDto: CreateUserMatchDto,
  ): Promise<UserMatch> {
    return this.prisma.user_match.create({
      data: {
        ...createUserMatchDto,
      },
      include: {
        rounds: true,
      },
    });
  }

  async getUserMatchById(id: number): Promise<UserMatch> {
    const userMatch = await this.prisma.user_match.findUnique({
      where: { id },
      include: { rounds: true },
    });

    if (!userMatch) {
      throw new NotFoundException('User match not found');
    }

    return userMatch;
  }

  async existsorFail(id: number): Promise<void> {
    const exists = await this.prisma.user_match.findUnique({
      where: { id },
    });
    if (!exists) throw new NotFoundException('User match not found');
  }
}
