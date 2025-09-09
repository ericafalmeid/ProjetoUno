import {
  WebSocketGateway,
  SubscribeMessage,
  WebSocketServer,
  OnGatewayConnection,
  OnGatewayDisconnect,
  MessageBody,
  ConnectedSocket,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { MatchService } from './match.service';
import { Logger, UseGuards, UsePipes, ValidationPipe } from '@nestjs/common';
import { ParseJsonPipe } from '../../common/pipes/parse-json.pipe';
import { UserService } from '../user/user.service';
import { PlayCardDto } from './dto/play-card.dto';
import { JwtAuthGuardWebsocket } from '../auth/guards/jwt-auth-websocket.guard';
import { AuthService } from '../auth/auth.service';
import { CardService } from '../card/card.service';
import { Card, Match, MatchStatus } from './match.model';

@WebSocketGateway({
  cors: {
    origin: '*',
  },
})
@UseGuards(JwtAuthGuardWebsocket)
@UsePipes(new ParseJsonPipe(), new ValidationPipe())
export class MatchGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(MatchGateway.name);

  private readonly GAME_UPDATE_EVENT = 'gameUpdate';
  private readonly GAME_ERROR_EVENT = 'gameError';
  private readonly PLAYER_HAND_EVENT = 'playerHand';

  private readonly connectedUsers = new Map<string, string>();

  constructor(
    private readonly matchService: MatchService,
    private readonly userService: UserService,
    private readonly authService: AuthService,
    private readonly cardService: CardService,
  ) {}

  async handleConnection(client: Socket) {
    const userId = this.authService.getUserIdFromHeader(
      client.handshake.headers.authorization as string,
    );

    if (!userId) {
      this.disconnectClient(client);
      return;
    }

    this.connectedUsers.set(userId, client.id);

    this.logger.log(`Connected client: ${client.id}, user id: ${userId}`);

    const matchId = client.handshake.query.matchId as string;
    await this.addClientToRoom(matchId, client);

    const match = await this.matchService.findMatchById(matchId);
    if (
      match.status === MatchStatus.IN_PROGRESS &&
      match.players[match.currentPlayerIndex]?.userId === userId
    ) {
      this.sendNextPlayerHandStatus(match);
    }
  }

  private disconnectClient(client: Socket): void {
    this.logger.warn(
      `Client '${client.id}' logged in without userId. Disconnecting..`,
    );
    client.disconnect();
  }

  async handleDisconnect(client: Socket) {
    let userIdToRemove: string | null = null;

    for (const [userId, socketId] of this.connectedUsers.entries()) {
      if (socketId === client.id) {
        userIdToRemove = userId;
        break;
      }
    }

    if (userIdToRemove) {
      this.connectedUsers.delete(userIdToRemove);

      const matchId = client.handshake.query.matchId as string;
      await this.removeClientFromRoom(matchId, client);
    }

    this.logger.log(`Client disconnected: ${client.id}`);
  }

  private broadcastMessage(event: string, matchId: string, message: object) {
    this.server.to(matchId).emit(event, message);
    this.logger.log(`Game update broadcast to the room: '${matchId}'.`);
  }

  private sendUnicastMessage(userId: string, event: string, message: object) {
    const clientId = this.connectedUsers.get(userId);

    if (!clientId) {
      this.logger.warn(`Client not found for user id: ${userId}`);
      return;
    }

    this.server.to(clientId).emit(event, message);
    this.logger.log(
      `Message sent to the client id: '${clientId}' for user id: ${userId}.`,
    );
  }

  private async addClientToRoom(
    roomId: string,
    @ConnectedSocket() client: Socket,
  ) {
    await client.join(roomId);
    this.logger.log(`Client '${client.id}' entered the room '${roomId}'.`);
  }

  private async removeClientFromRoom(
    roomId: string,
    @ConnectedSocket() client: Socket,
  ) {
    await client.leave(roomId);
    this.logger.log(`Client '${client.id}' left the room '${roomId}'.`);
  }

  sendNextPlayerHandStatus(match: Match): void {
    const validCards = this.matchService.getCurrentPlayerValidCards(match);
    validCards.forEach((card) => {
      card['name'] = this.cardService
        .getCardKeyById(card.id)
        .getOrElse('UNKNOWN');
    });

    const nextPlayerId = match.players[match.currentPlayerIndex].userId;
    const playerHand = match.players.find(
      (player) => player.userId === nextPlayerId,
    )?.hand;
    playerHand?.forEach((card) => {
      card['name'] = this.cardService
        .getCardKeyById(card.id)
        .getOrElse('UNKNOWN');
    });

    const message = {
      playableCards: validCards,
      hand: playerHand,
    };
    this.sendUnicastMessage(nextPlayerId, this.PLAYER_HAND_EVENT, message);
  }

  @SubscribeMessage('joinMatch')
  async handleJoinMatch(
    @MessageBody() message: { isOwner?: boolean },
    @ConnectedSocket() client: Socket,
  ) {
    const userId = this.authService.getUserIdFromHeader(
      client.handshake.headers.authorization as string,
    ) as string;
    const matchId = client.handshake.query.matchId as string;

    const match = await this.matchService.findMatchById(matchId);
    const player = await this.userService.findOne(userId);

    let isOwner: boolean = false;
    if (message.isOwner) {
      isOwner = message.isOwner;
    }

    await this.matchService.addPlayer(match, player.id, isOwner);

    const returnMessage = {
      message: `Player '${player.name}' joined the match.`,
      maximumNumberOfPlayers: match.max_players,
      currentNumberOfPlayers: match.players.length,
      canTheMatchStart: match.players.length >= 2,
    };
    this.broadcastMessage(this.GAME_UPDATE_EVENT, matchId, returnMessage);
  }

  @SubscribeMessage('startMatch')
  async handleStartMatch(@ConnectedSocket() client: Socket) {
    const matchId = client.handshake.query.matchId as string;
    const match = await this.matchService.findMatchById(matchId);
    await this.matchService.startMatch(match);

    const player = await this.userService.findOne(
      match.players[match.currentPlayerIndex].userId,
    );

    const initialCard = match.lastPlayedCard;
    if (initialCard !== null && initialCard !== undefined) {
      initialCard['name'] = this.cardService
        .getCardKeyById(initialCard.id)
        .getOrElse('UNKNOWN');
    }

    const returnMessage = {
      message: `The match has started at ${match.started_at?.toTimeString()}.`,
      initialCard: initialCard,
      currentPlayer: player.name,
    };
    this.broadcastMessage(this.GAME_UPDATE_EVENT, matchId, returnMessage);
    this.sendNextPlayerHandStatus(match);
  }

  @SubscribeMessage('playCard')
  async handlePlayCard(
    @MessageBody() message: Omit<PlayCardDto, 'userId'>,
    @ConnectedSocket() client: Socket,
  ) {
    const userId = this.authService.getUserIdFromHeader(
      client.handshake.headers.authorization as string,
    ) as string;
    const matchId = client.handshake.query.matchId as string;

    const match = await this.matchService.findMatchById(matchId);
    const player = await this.userService.findOne(userId);
    const cardKey = this.cardService.getCardKeyById(message.cardId);

    if (!cardKey) {
      this.sendUnicastMessage(player.id, this.GAME_ERROR_EVENT, {
        message: 'Invalid card id.',
      });
      return;
    }
    try {
      await this.matchService.playCard(
        match,
        player.id,
        message.cardId,
        message.chosenColor,
      );
    } catch (error: any) {
      let message: string;

      if (error instanceof Error) {
        message = error.message;
      } else {
        message = String(error);
      }

      this.sendUnicastMessage(player.id, this.GAME_ERROR_EVENT, {
        message: message,
      });

      return;
    }

    const nextPlayer = await this.userService.findOne(
      match.players[match.currentPlayerIndex].userId,
    );

    const playedCard = this.cardService
      .getCardValueById(message.cardId)
      .getOrElse({ id: 0, value: 0, color: 'RED' });
    const isWild = playedCard.value === 13 || playedCard.value === 14;

    const returnMessage = {
      message: `The ${player.name} played the card '${cardKey.getOrElse('UNKNOWN')}'.`,
      lastPlayedCard: match.lastPlayedCard,
      chosenColor: isWild ? message.chosenColor : undefined,
      nextPlayer: nextPlayer.name,
    };

    this.broadcastMessage(this.GAME_UPDATE_EVENT, matchId, returnMessage);
    this.sendNextPlayerHandStatus(match);
  }

  @SubscribeMessage('drawCard')
  async handleDrawCard(@ConnectedSocket() client: Socket) {
    const userId = this.authService.getUserIdFromHeader(
      client.handshake.headers.authorization as string,
    ) as string;
    const matchId = client.handshake.query.matchId as string;

    const player = await this.userService.findOne(userId);
    let match = await this.matchService.findMatchById(matchId);
    const drewCard: Card[] = this.matchService.drawCard(match, userId);

    drewCard.forEach((card) => {
      card['name'] = this.cardService
        .getCardKeyById(card.id)
        .getOrElse('UNKNOWN');
    });

    let nextPlayer = player;
    if (match.players[match.currentPlayerIndex].userId !== player.id) {
      nextPlayer = await this.userService.findOne(
        match.players[match.currentPlayerIndex].userId,
      );
    }

    this.broadcastMessage(this.GAME_UPDATE_EVENT, matchId, {
      message: `The ${player.name} drew a card.`,
      nextPlayer: nextPlayer.name,
    });

    match = await this.matchService.findMatchById(matchId);

    this.sendUnicastMessage(userId, this.PLAYER_HAND_EVENT, {
      message: `You drew the card.`,
      drewCard: drewCard,
      hand: match.players.find((player) => player.userId === userId)?.hand,
    });

    this.sendNextPlayerHandStatus(match);
  }

  @SubscribeMessage('declareUno')
  async handleDeclareUno(@ConnectedSocket() client: Socket) {
    const userId = this.authService.getUserIdFromHeader(
      client.handshake.headers.authorization as string,
    ) as string;
    const matchId = client.handshake.query.matchId as string;

    const player = await this.userService.findOne(userId);
    const match = await this.matchService.findMatchById(matchId);

    try {
      this.matchService.declareUno(match, userId);

      this.broadcastMessage(this.GAME_UPDATE_EVENT, matchId, {
        message: `The ${player.name} declared UNO!`,
      });
    } catch (error: any) {
      let message: string;

      if (error instanceof Error) {
        message = error.message;
      } else {
        message = String(error);
      }

      this.sendUnicastMessage(userId, this.GAME_ERROR_EVENT, {
        message: message,
      });

      return;
    }
  }

  @SubscribeMessage('challengeUno')
  async handleChallengeUno(
    @MessageBody() message: { challengedPlayerId: string },
    @ConnectedSocket() client: Socket,
  ) {
    const userId = this.authService.getUserIdFromHeader(
      client.handshake.headers.authorization as string,
    ) as string;
    const matchId = client.handshake.query.matchId as string;

    const match = await this.matchService.findMatchById(matchId);
    const challenger = await this.userService.findOne(userId);
    const challengedPlayer = await this.userService.findOne(
      message.challengedPlayerId,
    );

    try {
      this.matchService.challengeUno(match, userId, message.challengedPlayerId);

      this.broadcastMessage(this.GAME_UPDATE_EVENT, matchId, {
        message: `The ${challenger.name} challenged the ${challengedPlayer.name} to UNO.`,
      });
    } catch (error: any) {
      let message: string;

      if (error instanceof Error) {
        message = error.message;
      } else {
        message = String(error);
      }

      this.sendUnicastMessage(userId, this.GAME_ERROR_EVENT, {
        message: message,
      });
    }
  }
}
