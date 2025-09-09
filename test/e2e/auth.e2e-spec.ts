import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import * as request from 'supertest';
import { AppModule } from '../../src/app.module';
import { PrismaService } from '../../src/database/prisma.service';
import * as bcrypt from 'bcrypt';

describe('AuthController - Login (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
    await app.init();

    prisma = app.get(PrismaService);

    await prisma.user.deleteMany();

    const passwordHash = await bcrypt.hash('password123', 10);
    await prisma.user.create({
      data: {
        name: 'John Doe',
        email: 'john@example.com',
        password: passwordHash,
      },
    });
  });

  afterAll(async () => {
    await prisma.$disconnect();
    await app.close();
  });

  it('/api/login (POST) - should login successfully', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/login')
      .send({
        name: 'John Doe',
        password: 'password123',
      })
      .expect(200);

    expect(response.body).toHaveProperty('access_token');
    expect(typeof response.body.access_token).toBe('string');
  });

  it('/api/login (POST) - should fail with wrong password', async () => {
    await request(app.getHttpServer())
      .post('/api/login')
      .send({
        name: 'John Doe',
        password: 'wrongpassword',
      })
      .expect(401);
  });

  it('/api/login (POST) - should fail with non-existing user', async () => {
    await request(app.getHttpServer())
      .post('/api/login')
      .send({
        name: 'NonExist',
        password: 'password123',
      })
      .expect(401);
  });
});
