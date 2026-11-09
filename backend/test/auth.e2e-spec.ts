import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import * as bcrypt from 'bcryptjs';


describe('Auth Security & RBAC (e2e)', () => {
  let app: INestApplication<App>;
  let userToken: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('Session Kill (Redis Blacklist)', () => {
    it('Bước 1: Đăng nhập User lấy JWT (POST /api/v1/auth/login)', async () => {
      // First, create the user directly in DB
      const userModel = app.get<any>('UserModel');
      await userModel.deleteMany({ email: 'test.auth@pcms.com' });
      const passwordHash = await bcrypt.hash('Password@123', 10);
      await userModel.create({
        email: 'test.auth@pcms.com',
        passwordHash,
        fullName: 'Test User',
        role: 'STAFF',
      });

      const loginRes = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: 'test.auth@pcms.com', password: 'Password@123' })
        .expect(200);

      expect(loginRes.body.success).toBe(true);
      userToken = loginRes.body.data.tokens.accessToken;
      expect(userToken).toBeDefined();
    });

    it('Bước 2: Có thể truy cập API được bảo vệ bằng JWT hợp lệ (GET /api/v1/auth/sessions)', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/auth/sessions')
        .set('Authorization', `Bearer ${userToken}`)
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data).toBeDefined();
    });

    it('Bước 3: Vô hiệu hóa User (Kill Session) (POST /api/v1/auth/logout)', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/logout')
        .set('Authorization', `Bearer ${userToken}`)
        .expect(200);

      expect(res.body.success).toBe(true);
    });

    it('Bước 4: Dùng JWT cũ gọi API Protected -> Assert trả về 401 Unauthorized', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/auth/sessions')
        .set('Authorization', `Bearer ${userToken}`)
        .expect(401);
    });
  });
});
