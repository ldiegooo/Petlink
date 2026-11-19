// app.init() no abre puerto; se usa un valor válido para env.validation (PORT >= 1)
process.env.PORT = '3000';
process.env.NODE_ENV = 'test';

import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import * as mongoose from 'mongoose';
import { AppModule } from './../src/app.module';
import { PrismaService } from './../src/prisma/prisma.service';

const SYNTHETIC_E2E_DATABASE_URL =
  'postgresql://postgres:e2e_offline@127.0.0.1:5432/petlink_e2e_test?schema=public';

describe('AppController (e2e)', () => {
  let app: INestApplication;
  const originalDatabaseUrl = process.env.DATABASE_URL;

  beforeAll(() => {
    process.env.DATABASE_URL ??= SYNTHETIC_E2E_DATABASE_URL;
  });

  afterAll(() => {
    if (originalDatabaseUrl === undefined) {
      delete process.env.DATABASE_URL;
    } else {
      process.env.DATABASE_URL = originalDatabaseUrl;
    }
  });

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
    await app.init();
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
    await mongoose.disconnect();
  });

  it('/api/v1 (GET)', () => {
    const prismaService = app.get(PrismaService);
    expect(prismaService).toBeDefined();
    expect(prismaService.constructor).toBe(PrismaService);

    return request(app.getHttpServer())
      .get('/api/v1')
      .expect(200)
      .expect('Hello World!');
  });
});
