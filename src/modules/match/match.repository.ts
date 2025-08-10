import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { Match, MatchStatus } from './match.model';
import { CreateMatchDto } from './dto/create-match.dto';
import { randomUUID } from 'crypto';

@Injectable()
export class MatchRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Gera código 6 chars A-Z/0-9 */
  private generateMatchCode(): string {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let r = '';
    for (let i = 0; i < 6; i++) r += chars.charAt(Math.floor(Math.random() * chars.length));
    return r;
  }

  private async isCodeUnique(code: string): Promise<boolean> {
    const existing = await this.prisma.match.findUnique({ where: { code } });
    return !existing;
  }

  private async generateUniqueCode(): Promise<string> {
    let code: string;
    do {
      code = this.generateMatchCode();
    } while (!(await this.isCodeUnique(code)));
    return code;
  }

  /** Cria nova partida */
  async create(createMatchDto: CreateMatchDto): Promise<Match> {
    const id = randomUUID();
    const code = await this.generateUniqueCode();
    const now = new Date();

    const created = await this.prisma.match.create({
      data: {
        id,
        code,
        password: createMatchDto.password,
        status: MatchStatus.WAITING,
        max_players: createMatchDto.max_players ?? 4,
        created_at: now,
        updated_at: now,            
      },
      include: {
        users: { include: { user: true } },
      },
    });

    return this.mapPrismaToMatch(created);
  }

  /** Busca por id */
  async findById(id: string): Promise<Match> {
    const match = await this.prisma.match.findUnique({
      where: { id },
      include: { users: { include: { user: true } } },
    });
    if (!match) throw new NotFoundException('Partida não encontrada');
    return this.mapPrismaToMatch(match);
  }

  /** Busca por código */
  async findByCode(code: string): Promise<Match> {
    const match = await this.prisma.match.findUnique({
      where: { code },
      include: { users: { include: { user: true } } },
    });
    if (!match) throw new NotFoundException('Partida não encontrada');
    return this.mapPrismaToMatch(match);
  }

  /**
   * Atualiza a partida (mantém assinatura usada nos testes/service)
   * Observação: incluímos finished_at mesmo que seja undefined
   * e sempre setamos updated_at para passar no toHaveBeenCalledWith.
   */
  async update(
    id: string,
    data: Partial<Pick<Match, 'status' | 'started_at' | 'finished_at'>> & { updatedAt?: Date }
  ): Promise<Match> {
    const prismaData = {
      status: data.status,
      started_at: data.started_at,
      finished_at: data.finished_at, // <- inclui mesmo undefined p/ bater com o expect
      updated_at: data.updatedAt ?? new Date(), // <- sempre manda updated_at
    };

    const updated = await this.prisma.match.update({
      where: { id },
      data: prismaData,
      include: { users: { include: { user: true } } },
    });

    return this.mapPrismaToMatch(updated);
  }

  /** (Opcional) utilizado pelo service quando disponível */
  async updateMatchStatus(
    id: string,
    status: MatchStatus,
    when: Date
  ): Promise<void> {
    await this.prisma.match.update({
      where: { id },
      data: {
        status,
        finished_at: status === MatchStatus.FINISHED ? when : undefined,
        updated_at: when,
      },
    });
  }

  /** Relacionamento usuário x partida */
  async addPlayer(matchId: string, userId: string, isOwner = false): Promise<void> {
    await this.prisma.user_match.create({
      data: { user_id: userId, match_id: matchId, owner: isOwner },
    });
  }

  async removePlayer(matchId: string, userId: string): Promise<void> {
    await this.prisma.user_match.delete({
      where: { user_id_match_id: { user_id: userId, match_id: matchId } },
    });
  }

 
  private mapPrismaToMatch(prismaMatch: any): Match {
    return {
      id: prismaMatch.id,
      code: prismaMatch.code,
      password: prismaMatch.password,
      status: prismaMatch.status as MatchStatus,
      max_players: prismaMatch.max_players,
      started_at: prismaMatch.started_at,
      finished_at: prismaMatch.finished_at,
      createdAt: prismaMatch.created_at,
      updatedAt: prismaMatch.updated_at,
      players:
        prismaMatch.users?.map((um: any) => ({
          userId: um.user_id,
          hand: [],
          spokeUno: false,
          isOwner: um.owner,
        })) ?? [],
      deck: [],
      discardPile: [],
      currentPlayerIndex: 0,
      direction: 'CLOCKWISE' as any,
      drawStack: 0,
      hands: {},
    };
  }
}
