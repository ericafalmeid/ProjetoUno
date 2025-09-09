import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import * as request from 'supertest';
import { AppModule } from '../../src/app.module';
import { PrismaService } from '../../src/database/prisma.service';
import { JwtAuthGuard } from '../../src/modules/auth/guards/jwt-auth.guard';

describe('UserController (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let createdUserId: string;

  const uniqueSuffix = Date.now(); // garante nomes e emails únicos
  const uniqueName = `John Doe ${uniqueSuffix}`;
  const uniqueEmail = `john${uniqueSuffix}@example.com`;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
    await app.init();

    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await prisma.$disconnect();
    await app.close();
  });

  it('/api/user (POST) - should create a user', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/user')
      .send({
        name: uniqueName,
        email: uniqueEmail,
        password: 'password123',
      })
      .expect(201);

    expect(response.body).toHaveProperty(
      'message',
      'User registered successfully',
    );
    expect(response.body.user).toHaveProperty('id');
    expect(response.body.user).toHaveProperty('name', uniqueName);
    createdUserId = response.body.user.id;
  });

  it('/api/user (GET) - should return all users', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/user')
      .expect(200);

    expect(response.body).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: uniqueName, email: uniqueEmail }),
      ]),
    );
  });

  it('/api/user/:id (GET) - should return a single user', async () => {
    const response = await request(app.getHttpServer())
      .get(`/api/user/${createdUserId}`)
      .expect(200);

    expect(response.body).toHaveProperty('id', createdUserId);
    expect(response.body).toHaveProperty('name', uniqueName);
  });

  it('/api/user/:id (PATCH) - should update a user', async () => {
    const newName = `Jane Doe ${uniqueSuffix}`;
    const response = await request(app.getHttpServer())
      .patch(`/api/user/${createdUserId}`)
      .send({ name: newName })
      .expect(200);

    expect(response.body).toHaveProperty('name', newName);
  });

  it('/api/user/:id (DELETE) - should delete a user', async () => {
    const response = await request(app.getHttpServer())
      .delete(`/api/user/${createdUserId}`)
      .expect(200);

    expect(response.body).toHaveProperty(
      'message',
      'User deleted successfully',
    );
  });

  it('/api/user/:id (GET) - should return 404 after deletion', async () => {
    await request(app.getHttpServer())
      .get(`/api/user/${createdUserId}`)
      .expect(404);
  });
});
