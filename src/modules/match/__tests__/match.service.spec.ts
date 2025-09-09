import { NotFoundException } from '@nestjs/common';
import { MatchService } from '../match.service';
import { MatchRepository } from '../match.repository';
import { CardService } from '../../card/card.service';
import { Card } from '../../card/card.model';
import { Match, MatchStatus, PlayDirection, CardEffect } from '../match.model';

describe('MatchService (unit)', () => {
  let service: MatchService;
  let repo: jest.Mocked<MatchRepository>;
  let cardSvc: jest.Mocked<CardService>;

  beforeEach(() => {
    repo = {
      create: jest.fn(),
      findById: jest.fn(),
      update: jest.fn(),
      addPlayer: jest.fn(),
      removePlayer: jest.fn(),
    } as any;

    cardSvc = {
      getDeck: jest.fn(),
      shuffleCards: jest.fn(),
    } as any;

    service = new MatchService(cardSvc as any, repo as any);
    jest.clearAllMocks();
  });

  const makeMatch = (partial: Partial<Match> = {}): Match =>
    ({
      id: 'm',
      code: 'CODE',
      password: 'p',
      status: MatchStatus.WAITING,
      max_players: 4,
      createdAt: new Date(),
      updatedAt: new Date(),
      players: [],
      deck: [],
      discardPile: [],
      currentPlayerIndex: 0,
      direction: PlayDirection.CLOCKWISE,
      drawStack: 0,
      hands: {},
      ...partial,
    }) as Match;

  it('createMatch → calls repo and adds to cache', async () => {
    const created = makeMatch({ id: '1' });
    repo.create.mockResolvedValue(created);

    const res = await service.createMatch({
      password: 'p',
      max_players: 4,
    } as any);
    expect(res).toBe(created);

    const cached = await service.findMatchById('1');
    expect(cached).toBe(created);
    expect(repo.findById).not.toHaveBeenCalled();
  });

  it('findMatchById → fetches from repo when not in cache and caches', async () => {
    const fetched = makeMatch({ id: '2' });
    repo.findById.mockResolvedValue(fetched);

    const res = await service.findMatchById('2');
    expect(res).toBe(fetched);

    // segunda chamada vem do cache
    const again = await service.findMatchById('2');
    expect(again).toBe(fetched);
    expect(repo.findById).toHaveBeenCalledTimes(1);
  });

  it('findMatchById → lança NotFoundException quando repo retorna vazio', async () => {
    repo.findById.mockResolvedValue(undefined as any);
    await expect(service.findMatchById('404')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('addPlayer → adiciona quando há vaga e status WAITING', async () => {
    const m = makeMatch({ players: [], status: MatchStatus.WAITING, id: 'm' });
    await service.addPlayer(m, 'u1', true);
    expect(repo.addPlayer).toHaveBeenCalledWith('m', 'u1', true);
    expect(m.players).toHaveLength(1);
    expect(m.players[0]).toMatchObject({
      userId: 'u1',
      isOwner: true,
      hand: [],
      spokeUno: false,
    });
  });

  it('addPlayer → lança quando partida cheia', async () => {
    const m = makeMatch({
      players: [
        { userId: 'a', hand: [], spokeUno: false, isOwner: false },
        { userId: 'b', hand: [], spokeUno: false, isOwner: false },
        { userId: 'c', hand: [], spokeUno: false, isOwner: false },
        { userId: 'd', hand: [], spokeUno: false, isOwner: false },
      ],
      max_players: 4,
    });
    await expect(service.addPlayer(m, 'x', false)).rejects.toThrow(
      'Match is already full',
    );
  });

  it('addPlayer → lança quando status não é WAITING', async () => {
    const m = makeMatch({ status: MatchStatus.IN_PROGRESS });
    await expect(service.addPlayer(m, 'x', false)).rejects.toThrow(
      'Cannot add players to an ongoing match',
    );
  });

  //startMatch (indireta cobre initializeGame)
  it('startMatch → sucesso (≥2 jogadores), distribui 7 e atualiza repo', async () => {
    // deck grande com valores não-wild no topo final
    const deck: Card[] = Array.from({ length: 108 }, (_, i) => ({
      id: i,
      color: (i % 4 === 0
        ? 'RED'
        : i % 4 === 1
          ? 'BLUE'
          : i % 4 === 2
            ? 'GREEN'
            : 'YELLOW') as any,
      value: i % 15,
    })) as any;

    const m = makeMatch({
      status: MatchStatus.WAITING,
      players: [
        { userId: 'a', hand: [], spokeUno: false, isOwner: true },
        { userId: 'b', hand: [], spokeUno: false, isOwner: false },
      ],
    });

    cardSvc.getDeck.mockReturnValue(deck.slice());
    repo.update.mockResolvedValue(m);

    await service.startMatch(m);

    expect(m.status).toBe(MatchStatus.IN_PROGRESS);
    expect(m.discardPile.length).toBe(1);
    expect(m.players.every((p) => p.hand.length === 7)).toBe(true);
    expect(m.currentPlayerIndex).toBe(0);
    expect(m.direction).toBe(PlayDirection.CLOCKWISE);
    expect(repo.update).toHaveBeenCalledWith(
      'm',
      expect.objectContaining({
        status: MatchStatus.IN_PROGRESS,
        started_at: expect.any(Date),
      }),
    );
  });

  it('startMatch → lança se <2 jogadores', async () => {
    const m = makeMatch({
      status: MatchStatus.WAITING,
      players: [{ userId: 'a', hand: [], spokeUno: false, isOwner: true }],
    });
    await expect(service.startMatch(m)).rejects.toThrow(
      'At least 2 players are needed to start the match',
    );
  });

  it('startMatch → lança se já iniciada', async () => {
    const m = makeMatch({
      status: MatchStatus.IN_PROGRESS,
      players: [
        { userId: 'a', hand: [], spokeUno: false, isOwner: true },
        { userId: 'b', hand: [], spokeUno: false, isOwner: false },
      ],
    });
    await expect(service.startMatch(m)).rejects.toThrow(
      'Match has already started',
    );
  });

  it('startMatch/initializeGame → ignora primeira carta WILD e chama shuffleCards', async () => {
    const m = makeMatch({
      status: MatchStatus.WAITING,
      players: [
        { userId: 'a', hand: [], spokeUno: false, isOwner: true },
        { userId: 'b', hand: [], spokeUno: false, isOwner: false },
      ],
    });

    // deck de 16 cartas: 14 distribuídas, sobram [firstNonWild, wild]; pop() pega wild primeiro
    const firstNonWild: Card = { id: 1, color: 'RED' as any, value: 5 };
    const wild: Card = { id: 2, color: null as any, value: 13 };
    const fillers: Card[] = Array.from({ length: 14 }, (_, i) => ({
      id: 100 + i,
      color: 'BLUE' as any,
      value: 1,
    })) as any;
    const deck: Card[] = [firstNonWild, wild, ...fillers];
    cardSvc.getDeck.mockReturnValue(deck);
    cardSvc.shuffleCards.mockImplementation(() => {}); // no-op p/ determinismo
    repo.update.mockResolvedValue(m);

    await service.startMatch(m);

    expect(cardSvc.shuffleCards).toHaveBeenCalled(); // entrou no while
    expect(m.lastPlayedCard?.value).not.toBe(13); // primeira carta efetiva não é wild
  });

  it('startMatch/initializeGame → chama applyCardEffect quando primeira carta tem efeito', async () => {
    const m = makeMatch({
      status: MatchStatus.WAITING,
      players: [
        { userId: 'a', hand: [], spokeUno: false, isOwner: true },
        { userId: 'b', hand: [], spokeUno: false, isOwner: false },
      ],
    });

    const effectCard: Card = { id: 9, color: 'GREEN' as any, value: 11 }; // Skip
    const fillers: Card[] = Array.from({ length: 14 }, (_, i) => ({
      id: 200 + i,
      color: 'RED' as any,
      value: 1,
    })) as any;
    const deck: Card[] = [
      { id: 0, color: 'YELLOW' as any, value: 3 },
      effectCard,
      ...fillers,
    ];
    cardSvc.getDeck.mockReturnValue(deck);
    repo.update.mockResolvedValue(m);

    const spy = jest.spyOn<any, any>(service as any, 'applyCardEffect');

    await service.startMatch(m);

    expect(spy).toHaveBeenCalled(); // efeito da primeira carta foi aplicado
  });

  it('canPlayCard → aceita wild, mesma cor, mesmo valor e chosenColor quando last foi wild', () => {
    const last: Card = { id: 2, color: 'RED' as any, value: 5 };
    const wild: Card = { id: 1, color: null, value: 13 };

    expect(service.canPlayCard(wild, last)).toBe(true);
    expect(
      service.canPlayCard(
        { id: 3, color: 'RED' as any, value: 9 } as Card,
        last,
      ),
    ).toBe(true);
    expect(
      service.canPlayCard(
        { id: 4, color: 'BLUE' as any, value: 5 } as Card,
        last,
      ),
    ).toBe(true);
    expect(
      service.canPlayCard(
        { id: 5, color: 'GREEN' as any, value: 3 } as Card,
        last,
      ),
    ).toBe(false);

    // last foi wild + chosenColor define restrição
    const lastWild: Card = { id: 6, color: null, value: 13 };
    expect(
      service.canPlayCard(
        { id: 7, color: 'BLUE' as any, value: 1 } as Card,
        lastWild,
        'BLUE',
      ),
    ).toBe(true);
    expect(
      service.canPlayCard(
        { id: 8, color: 'RED' as any, value: 1 } as Card,
        lastWild,
        'BLUE',
      ),
    ).toBe(false);
  });

  it('isActionCard / getCardEffect', () => {
    expect(
      service.isActionCard({ id: 10, color: 'RED' as any, value: 10 } as Card),
    ).toBe(true);
    expect(
      service.isActionCard({ id: 5, color: 'RED' as any, value: 5 } as Card),
    ).toBe(false);

    const eff = (v: number) =>
      service.getCardEffect({ id: v, color: 'RED' as any, value: v } as Card);
    expect(eff(10)).toMatchObject({ drawCards: 2, skipTurn: true });
    expect(eff(11)).toMatchObject({ skipTurn: true });
    expect(eff(12)).toMatchObject({ reverseDirection: true });
    expect(eff(13)).toMatchObject({ chooseColor: true });
    expect(eff(14)).toMatchObject({
      drawCards: 4,
      skipTurn: true,
      chooseColor: true,
    });
  });

  // applyCardEffect (acesso "privado")
  it('applyCardEffect → não deve acumula compra, pula e reverte direção', () => {
    const m = makeMatch({
      status: MatchStatus.IN_PROGRESS,
      players: [
        { userId: 'a', hand: [], spokeUno: false, isOwner: true },
        { userId: 'b', hand: [], spokeUno: false, isOwner: false },
        { userId: 'c', hand: [], spokeUno: false, isOwner: false },
      ],
      currentPlayerIndex: 0,
      direction: PlayDirection.CLOCKWISE,
      drawStack: 0,
    });

    (service as any).applyCardEffect(m, {
      drawCards: 2,
      skipTurn: true,
    } as CardEffect);
    expect(m.drawStack).toBe(0);
    expect(m.currentPlayerIndex).toBe(1);

    (service as any).applyCardEffect(m, {
      reverseDirection: true,
    } as CardEffect);
    expect(m.direction).toBe(PlayDirection.COUNTER_CLOCKWISE);

    m.players = m.players.slice(0, 2);
    (service as any).applyCardEffect(m, {
      reverseDirection: true,
    } as CardEffect);
    expect(m.currentPlayerIndex).toBe(0); // estava 1 e "skip" em 2 jogadores
  });

  //playCard
  describe('playCard', () => {
    let m: Match;
    beforeEach(() => {
      m = makeMatch({
        status: MatchStatus.IN_PROGRESS,
        players: [
          {
            userId: 'u1',
            hand: [{ id: 7, color: 'RED' as any, value: 5 } as Card],
            spokeUno: false,
            isOwner: true,
          },
          { userId: 'u2', hand: [], spokeUno: false, isOwner: false },
        ],
        lastPlayedCard: { id: 1, color: 'GREEN' as any, value: 5 } as Card,
        discardPile: [],
        currentPlayerIndex: 0,
      });
      repo.update.mockResolvedValue(m);
    });

    it('erro se partida não IN_PROGRESS', async () => {
      m.status = MatchStatus.WAITING;
      await expect(service.playCard(m, 'u1', 7)).rejects.toThrow(
        'Match is not in progress',
      );
    });

    it('erro se não é a vez', async () => {
      await expect(service.playCard(m, 'u2', 7)).rejects.toThrow(
        "It is not this player's turn",
      );
    });

    it('erro se carta não está na mão', async () => {
      await expect(service.playCard(m, 'u1', 999)).rejects.toThrow(
        'Player does not have this card',
      );
    });

    it('erro se carta não pode ser jogada', async () => {
      m.lastPlayedCard = { id: 2, color: 'BLUE' as any, value: 9 } as Card;
      m.players[0].hand = [{ id: 9, color: 'RED' as any, value: 5 } as Card];
      await expect(service.playCard(m, 'u1', 9)).rejects.toThrow(
        'This card cannot be played',
      );
    });

    it('vence quando última carta', async () => {
      m.players[0].hand = [{ id: 8, color: 'RED' as any, value: 5 } as Card];
      await service.playCard(m, 'u1', 8);
      expect(m.status).toBe(MatchStatus.FINISHED);
      expect(repo.update).toHaveBeenCalledWith(
        'm',
        expect.objectContaining({ status: MatchStatus.FINISHED }),
      );
    });

    it('wild com chosenColor atualiza lastPlayedCard.color e passa a vez', async () => {
      // Mantém pelo menos 1 carta na mão após jogar o Wild
      m.players[0].hand = [
        { id: 99, color: null, value: 13 } as Card, // WILD
        { id: 100, color: 'GREEN' as any, value: 2 } as Card, // outra carta
      ];
      await service.playCard(m, 'u1', 99, 'BLUE');
      expect(m.lastPlayedCard?.value).toBe(13);
      expect(m.lastPlayedCard?.color).toBe('BLUE');
      expect(m.currentPlayerIndex).toBe(1);
      expect(m.status).toBe(MatchStatus.IN_PROGRESS);
    });

    it('fluxo normal remove carta, descarta e passa a vez', async () => {
      m.players[0].hand = [
        { id: 9, color: 'RED' as any, value: 5 } as Card,
        { id: 10, color: 'BLUE' as any, value: 2 } as Card,
      ];
      await service.playCard(m, 'u1', 9);
      expect(m.discardPile.at(-1)?.id).toBe(9);
      expect(m.currentPlayerIndex).toBe(1);
    });
  });

  describe('drawCard', () => {
    it('compra todas as cartas acumuladas em drawStack e passa a vez', () => {
      const m = makeMatch({
        status: MatchStatus.IN_PROGRESS,
        players: [
          { userId: 'u1', hand: [], spokeUno: false, isOwner: true },
          { userId: 'u2', hand: [], spokeUno: false, isOwner: false },
        ],
        currentPlayerIndex: 0,
        drawStack: 2,
        deck: [
          { id: 1, color: 'RED' as any, value: 1 } as Card,
          { id: 2, color: 'BLUE' as any, value: 2 } as Card,
        ],
        discardPile: [],
      });

      service.drawCard(m, 'u1');
      expect(m.players[0].hand.length).toBe(2);
      expect(m.drawStack).toBe(0);
      expect(m.currentPlayerIndex).toBe(0);
    });

    it('Não deve lança erro se jogador tem cartas jogáveis', () => {
      const m = makeMatch({
        status: MatchStatus.IN_PROGRESS,
        players: [
          {
            userId: 'u1',
            hand: [{ id: 3, color: 'GREEN' as any, value: 3 } as Card],
            spokeUno: false,
            isOwner: true,
          },
        ],
        currentPlayerIndex: 0,
        drawStack: 0,
        lastPlayedCard: { id: 4, color: 'GREEN' as any, value: 5 } as Card,
      });
      expect(() => service.drawCard(m, 'u1')).not.toThrow();
    });

    it('compra 1, não deve joga imediatamente se for jogável e passa a vez', () => {
      const m = makeMatch({
        status: MatchStatus.IN_PROGRESS,
        players: [
          { userId: 'u1', hand: [], spokeUno: false, isOwner: true },
          { userId: 'u2', hand: [], spokeUno: false, isOwner: false },
        ],
        currentPlayerIndex: 0,
        drawStack: 0,
        deck: [{ id: 5, color: 'RED' as any, value: 9 } as Card],
        lastPlayedCard: { id: 6, color: 'RED' as any, value: 1 } as Card,
        discardPile: [{ id: 6, color: 'RED' as any, value: 1 } as Card],
      });

      service.drawCard(m, 'u1');

      // carta foi jogada (não ficou na mão)
      expect(m.players[0].hand.length).toBe(1);
      expect(m.discardPile.at(-1)?.id).toBe(6);
      expect(m.currentPlayerIndex).toBe(0);
    });

    it('reembaralha discardPile quando deck vazio e compra 1 carta', () => {
      const m = makeMatch({
        status: MatchStatus.IN_PROGRESS,
        players: [
          { userId: 'u1', hand: [], spokeUno: false, isOwner: true },
          { userId: 'u2', hand: [], spokeUno: false, isOwner: false },
        ],
        currentPlayerIndex: 0,
        drawStack: 0,
        deck: [],
        discardPile: [
          { id: 10, color: 'YELLOW' as any, value: 3 } as Card,
          { id: 11, color: 'GREEN' as any, value: 4 } as Card, // topo
        ],
        lastPlayedCard: { id: 11, color: 'GREEN' as any, value: 4 } as Card,
      });

      cardSvc.shuffleCards.mockImplementation(() => {});
      service.drawCard(m, 'u1');

      expect(m.players[0].hand.length).toBe(1);
      expect(m.currentPlayerIndex).toBe(1);
      // última carta deve permanecer no descarte
      expect(m.discardPile).toHaveLength(1);
      expect(m.discardPile[0].id).toBe(11);
    });

    it('drawCard → deck vazio e discardPile <= 1 (não há o que comprar) não muda a vez', () => {
      const m = makeMatch({
        status: MatchStatus.IN_PROGRESS,
        players: [
          { userId: 'u1', hand: [], spokeUno: false, isOwner: true },
          { userId: 'u2', hand: [], spokeUno: false, isOwner: false },
        ],
        currentPlayerIndex: 0,
        drawStack: 0,
        deck: [],
        discardPile: [{ id: 50, color: 'BLUE' as any, value: 7 } as Card], // <= 1
        lastPlayedCard: { id: 50, color: 'BLUE' as any, value: 7 } as Card,
      });

      const before = m.updatedAt;
      service.drawCard(m, 'u1');

      expect(m.players[0].hand.length).toBe(0);
      expect(m.currentPlayerIndex).toBe(0); // não passou a vez
      expect(m.updatedAt.getTime()).toBeGreaterThanOrEqual(before.getTime());
    });
  });

  it('declareUno → marca spokeUno quando hand.length === 1; lança caso contrário e quando jogador não existe', () => {
    const m = makeMatch({
      players: [
        {
          userId: 'u1',
          hand: [{ id: 5, color: 'BLUE' as any, value: 2 } as Card],
          spokeUno: false,
          isOwner: true,
        },
      ],
    });
    service.declareUno(m, 'u1');
    expect(m.players[0].spokeUno).toBe(true);

    m.players[0].hand = [];
    expect(() => service.declareUno(m, 'u1')).toThrow(
      'Player cannot declare UNO',
    );

    expect(() => service.declareUno(m, 'x')).toThrow(NotFoundException);
  });

  it('getPlayableCards → filtra corretamente', () => {
    const m = makeMatch({
      players: [
        {
          userId: 'u1',
          hand: [
            { id: 1, color: 'RED' as any, value: 9 } as Card,
            { id: 2, color: 'BLUE' as any, value: 3 } as Card,
          ],
          spokeUno: false,
          isOwner: true,
        },
      ],
      lastPlayedCard: { id: 3, color: 'RED' as any, value: 5 } as Card,
    });
    const cards = service.getPlayableCards(m, 'u1');
    expect(cards).toHaveLength(1);
    expect(cards[0].color).toBe('RED');
  });

  it('getPlayableCards → retorna [] quando jogador não existe', () => {
    const m = makeMatch({
      players: [
        { userId: 'someone', hand: [], spokeUno: false, isOwner: false },
      ],
      lastPlayedCard: { id: 1, color: 'RED' as any, value: 1 } as Card,
    });
    const res = service.getPlayableCards(m, 'nope');
    expect(res).toEqual([]);
  });

  it('isPlayerTurn → true/false conforme índice', () => {
    const m = makeMatch({
      players: [
        { userId: 'u1', hand: [], spokeUno: false, isOwner: true },
        { userId: 'u2', hand: [], spokeUno: false, isOwner: false },
      ],
      currentPlayerIndex: 1,
    });
    expect(service.isPlayerTurn(m, 'u2')).toBe(true);
    expect(service.isPlayerTurn(m, 'u1')).toBe(false);
  });

  it('addPlayer → lança quando jogador já está na partida', async () => {
    const m = makeMatch({
      status: MatchStatus.WAITING,
      id: 'm',
      players: [{ userId: 'u1', hand: [], spokeUno: false, isOwner: false }],
    });
    await expect(service.addPlayer(m, 'u1', false)).rejects.toThrow(
      'Player is already in the match',
    );
  });

  it('canPlayCard → retorna true quando não existe lastPlayedCard', () => {
    const card: Card = { id: 1, color: 'RED' as any, value: 3 } as Card;
    expect(service.canPlayCard(card, undefined)).toBe(true);
    expect(service.canPlayCard(card, null as any)).toBe(true);
  });

  describe('leaveMatch', () => {
    it('remove jogador atual e ajusta currentPlayerIndex', async () => {
      const m = makeMatch({
        id: 'm1',
        status: MatchStatus.IN_PROGRESS,
        players: [
          { userId: 'a', hand: [], spokeUno: false, isOwner: false },
          { userId: 'b', hand: [], spokeUno: false, isOwner: false },
          { userId: 'c', hand: [], spokeUno: false, isOwner: false },
        ],
        currentPlayerIndex: 1, // "b" é o atual
      });
      // cacheia
      (service as any).matches.push(m);

      repo.removePlayer.mockResolvedValue(undefined as any);

      const updated = await service.leaveMatch('m1', 'b');
      expect(updated.players.map((p) => p.userId)).toEqual(['a', 'c']);
      expect(updated.currentPlayerIndex).toBe(1);
    });

    it('remove jogador antes do atual e decrementa currentPlayerIndex', async () => {
      const m = makeMatch({
        id: 'm2',
        status: MatchStatus.IN_PROGRESS,
        players: [
          { userId: 'a', hand: [], spokeUno: false, isOwner: false },
          { userId: 'b', hand: [], spokeUno: false, isOwner: false },
          { userId: 'c', hand: [], spokeUno: false, isOwner: false },
        ],
        currentPlayerIndex: 2,
      });
      (service as any).matches.push(m);
      repo.removePlayer.mockResolvedValue(undefined as any);

      const updated = await service.leaveMatch('m2', 'a');
      expect(updated.players.map((p) => p.userId)).toEqual(['b', 'c']);
      // saiu antes do atual: 2 -> 1
      expect(updated.currentPlayerIndex).toBe(1);
    });

    it('último jogador sai → chama finishMatch', async () => {
      const m = makeMatch({
        id: 'm3',
        status: MatchStatus.IN_PROGRESS,
        players: [{ userId: 'solo', hand: [], spokeUno: false, isOwner: true }],
      });
      (service as any).matches.push(m);
      repo.removePlayer.mockResolvedValue(undefined as any);

      const spyFinish = jest.spyOn(service, 'finishMatch').mockResolvedValue(m);
      const updated = await service.leaveMatch('m3', 'solo');

      expect(spyFinish).toHaveBeenCalledWith('m3');
      expect(updated.players.length).toBe(0);
    });
  });

  describe('finishMatch', () => {
    it('usa repo.update quando updateMatchStatus não existe', async () => {
      const m = makeMatch({ id: 'mf', status: MatchStatus.IN_PROGRESS });
      (service as any).matches.push(m);

      repo.update.mockResolvedValue(m);
      const res = await service.finishMatch('mf');

      expect(res.status).toBe(MatchStatus.FINISHED);
      expect(repo.update).toHaveBeenCalledWith(
        'mf',
        expect.objectContaining({
          status: MatchStatus.FINISHED,
          finished_at: expect.any(Date),
        }),
      );
    });

    it('usa repo.updateMatchStatus quando disponível', async () => {
      const m = makeMatch({ id: 'mf2', status: MatchStatus.IN_PROGRESS });
      (service as any).matches.push(m);

      (service as any).matchRepository.updateMatchStatus = jest
        .fn()
        .mockResolvedValue(undefined);

      const res = await service.finishMatch('mf2');
      expect(res.status).toBe(MatchStatus.FINISHED);
      expect(
        (service as any).matchRepository.updateMatchStatus,
      ).toHaveBeenCalledWith('mf2', MatchStatus.FINISHED, expect.any(Date));
    });
  });

  it('getGameState → retorna payload com topo do descarte e jogador atual', async () => {
    const m = makeMatch({
      id: 'ms',
      status: MatchStatus.IN_PROGRESS,
      players: [
        { userId: 'p1', hand: [], spokeUno: false, isOwner: true },
        { userId: 'p2', hand: [], spokeUno: false, isOwner: false },
      ],
      currentPlayerIndex: 1,
      discardPile: [{ id: 10, color: 'GREEN' as any, value: 7 } as Card],
      lastPlayedCard: { id: 10, color: 'GREEN' as any, value: 7 } as Card,
      direction: PlayDirection.CLOCKWISE,
      drawStack: 3,
    });
    (service as any).matches.push(m);

    const state = await service.getGameState('ms');
    expect(state.currentPlayer?.userId).toBe('p2');
    expect(state.topDiscard?.id).toBe(10);
    expect(state.direction).toBe(PlayDirection.CLOCKWISE);
    expect(state.drawStack).toBe(3);
  });

  it('getCurrentPlayer → retorna jogador da vez', () => {
    const m = makeMatch({
      players: [
        { userId: 'x', hand: [], spokeUno: false, isOwner: false },
        { userId: 'y', hand: [], spokeUno: false, isOwner: false },
      ],
      currentPlayerIndex: 1,
    });
    expect(service.getCurrentPlayer(m).userId).toBe('y');
  });

  it('getTopDiscardCard → null quando descarte vazio e carta quando existe', () => {
    const m1 = makeMatch({ discardPile: [] });
    expect(service.getTopDiscardCard(m1)).toBeNull();

    const m2 = makeMatch({
      discardPile: [{ id: 1, color: 'RED' as any, value: 3 } as Card],
    });
    expect(service.getTopDiscardCard(m2)?.id).toBe(1);
  });

  it('getCurrentPlayerValidCards → filtra com base no jogador atual', () => {
    const m = makeMatch({
      players: [
        {
          userId: 'p1',
          hand: [
            { id: 1, color: 'RED' as any, value: 3 } as Card,
            { id: 2, color: 'BLUE' as any, value: 9 } as Card,
          ],
          spokeUno: false,
          isOwner: true,
        },
        { userId: 'p2', hand: [], spokeUno: false, isOwner: false },
      ],
      currentPlayerIndex: 0,
      lastPlayedCard: { id: 99, color: 'RED' as any, value: 5 } as Card,
    });

    const valids = service.getCurrentPlayerValidCards(m);
    expect(valids.map((c) => c.id)).toEqual([1]);
  });
});
