import { Injectable, Logger } from '@nestjs/common';
import { UserService } from '../user/user.service';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { user as UserModel } from '@prisma/client';

type ValidatedUser = Omit<UserModel, 'password'>;

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  constructor(
    private readonly userService: UserService,
    private readonly jwtService: JwtService,
  ) {}

  async validateUser(
    name: string,
    pass: string,
  ): Promise<ValidatedUser | null> {
    const user = await this.userService.findByName(name);
    if (user && (await bcrypt.compare(pass, user.password))) {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { password, ...result } = user;
      return result;
    }
    return null;
  }

  login(user: ValidatedUser) {
    const payload = { name: user.name, sub: user.id };
    return {
      access_token: this.jwtService.sign(payload),
    };
  }

  extractTokenFromHeader(authHeader: string): string | null {
    if (authHeader?.startsWith('Bearer ')) {
      return authHeader.split(' ')[1];
    }
    return null;
  }

  validateToken(token: string) {
    try {
      this.jwtService.verify(token);
      return true;
    } catch (error) {
      this.logger.error(`Error validating token: ${error}`);
      return false;
    }
  }

  getUserIdFromToken(token: string): string | null {
    if (!token) return null;
    const payload: object = this.jwtService.decode(token);

    if (!payload || !('sub' in payload)) {
      return null;
    }

    return String(payload.sub);
  }

  getUserIdFromHeader(authHeader: string): string | null {
    const token = this.extractTokenFromHeader(authHeader);
    if (!token || !this.validateToken(token)) {
      return null;
    }

    return this.getUserIdFromToken(token);
  }
}
