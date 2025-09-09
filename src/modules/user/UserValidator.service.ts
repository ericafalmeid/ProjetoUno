import {
  Injectable,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../../database/prisma.service';

@Injectable()
export class UserValidatorService {
  constructor(private readonly prisma: PrismaService) {}

  async ensureUniqueEmailAndName(email: string, name: string) {
    const existingUser = await this.prisma.user.findFirst({
      where: { OR: [{ email }, { name }] },
    });

    if (existingUser) {
      if (existingUser.email === email) {
        throw new ConflictException('A user with this email already exists.');
      }
      if (existingUser.name === name) {
        throw new ConflictException('A user with this name already exists.');
      }
    }
  }

  async existsOrFail(id: string) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }
}
