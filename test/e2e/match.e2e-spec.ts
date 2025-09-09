import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, HttpStatus, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../../src/app.module';

describe('MatchController (e2e)', () => {
  let app: INestApplication;

  let player1Id: string;
  let player2Id: string;
  let player1Token: string;
  let player2Token: string;
  let matchId: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
    await app.init();

    const player1Res = await request(app.getHttpServer())
      .post('/api/user')
      .send({
        name: 'playtest1',
        email: 'playtest1@example.com',
        password: 'password1',
      });

    const player2Res = await request(app.getHttpServer())
      .post('/api/user')
      .send({
        name: 'playtest2',
        email: 'playtest2@example.com',
        password: 'password2',
      });

    player1Id = player1Res.body.user.id;
    player2Id = player2Res.body.user.id;

    const login1 = await request(app.getHttpServer())
      .post('/api/login')
      .send({ name: 'playtest1', password: 'password1' });
    player1Token = login1.body.access_token;

    const login2 = await request(app.getHttpServer())
      .post('/api/login')
      .send({ name: 'playtest2', password: 'password2' });
    player2Token = login2.body.access_token;
  });

  afterAll(async () => {
    await request(app.getHttpServer())
      .delete(`/api/user/${player1Id}`)
      .set('Authorization', `Bearer ${player1Token}`);
    await request(app.getHttpServer())
      .delete(`/api/user/${player2Id}`)
      .set('Authorization', `Bearer ${player2Token}`);

    await app.close();
  });

  it('should create a new match', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/match')
      .set('Authorization', `Bearer ${player1Token}`)
      .send({ max_players: 4 });

    expect(res.status).toBe(HttpStatus.CREATED);
    expect(res.body).toHaveProperty('id');
    expect(res.body.status).toBe('WAITING');

    matchId = res.body.id;
  });

  it('should add player1 to the match', async () => {
    await request(app.getHttpServer())
      .post(`/api/match/${matchId}/player`)
      .set('Authorization', `Bearer ${player1Token}`)
      .send({ userId: player1Id, isOwner: true })
      .expect(HttpStatus.NO_CONTENT);
  });

  it('should add player2 to the match', async () => {
    await request(app.getHttpServer())
      .post(`/api/match/${matchId}/player`)
      .set('Authorization', `Bearer ${player2Token}`)
      .send({ userId: player2Id, isOwner: false })
      .expect(HttpStatus.NO_CONTENT);
  });

  it('should start the match', async () => {
    await request(app.getHttpServer())
      .post(`/api/match/${matchId}/start`)
      .set('Authorization', `Bearer ${player1Token}`)
      .send()
      .expect(HttpStatus.NO_CONTENT);
  });

  it('should get the match state', async () => {
    const res = await request(app.getHttpServer())
      .get(`/api/match/${matchId}/state`)
      .set('Authorization', `Bearer ${player1Token}`)
      .send();

    expect(res.status).toBe(HttpStatus.OK);
    expect(res.body).toHaveProperty('currentPlayer');
    expect(res.body.currentPlayer).toHaveProperty('userId');
    expect(res.body.currentPlayer.hand.length).toBe(7);
  });
});
