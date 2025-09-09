import { Injectable, ExecutionContext, Logger } from '@nestjs/common';
import { TokenBlocklistService } from '../blocklist/token-blocklist.service';
import { WsException } from '@nestjs/websockets';
import { AuthService } from '../auth.service';

@Injectable()
export class JwtAuthGuardWebsocket {
  private readonly logger = new Logger(JwtAuthGuardWebsocket.name);

  constructor(
    private readonly tokenBlocklistService: TokenBlocklistService,
    private readonly authService: AuthService,
  ) {}

  canActivate(context: ExecutionContext) {
    const client = context.switchToWs().getClient();
    const authHeader = client.handshake.headers.authorization;
    const token = this.authService.extractTokenFromHeader(authHeader);

    if (!token) {
      return false;
    }

    if (
      this.authService.validateToken(token) &&
      !this.tokenBlocklistService.isBlocklisted(token)
    ) {
      return true;
    }
  }
}
