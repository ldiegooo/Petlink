/**
 * report-photos.e2e-spec.ts
 * POST /api/v1/reports solo acepta fotos del Storage del proyecto
 * (bucket reportes-mascotas) dentro de la carpeta del propio usuario.
 */
process.env.NODE_ENV = 'test';

import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { ReportsController } from '../../src/reports/reports.controller';
import { ReportsService } from '../../src/reports/reports.service';
import { authTestProviders, TEST_USERS } from '../helpers/app-test.module';
import {
  generateSupabaseToken,
  TEST_SUPABASE_URL,
} from '../helpers/jwt-test.helper';

const BASE = `${TEST_SUPABASE_URL}/storage/v1/object/public/reportes-mascotas`;
const OWN = `${BASE}/${TEST_USERS.usuario.supabaseUid}`;
const FILE = '123e4567-e89b-42d3-a456-426614174000';

describe('Fotos de reportes (Supabase Storage)', () => {
  let app: INestApplication;
  const create = jest.fn(async (dto: any, uid: string) => ({
    _id: 'r1',
    usuarioId: uid,
    ...dto,
  }));
  const token = generateSupabaseToken(TEST_USERS.usuario.supabaseUid);
  const body = (fotos?: unknown) => ({
    tipoReporte: 'PERDIDA',
    mascota: { especie: 'Perro', ...(fotos !== undefined ? { fotos } : {}) },
    fechaEvento: '2026-11-10T12:00:00.000Z',
    ubicacion: { type: 'Point', coordinates: [-101.19, 19.7] },
  });
  const post = (fotos?: unknown) =>
    request(app.getHttpServer())
      .post('/api/v1/reports')
      .set('Authorization', `Bearer ${token}`)
      .send(body(fotos));

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [ReportsController],
      providers: [
        ...authTestProviders(),
        { provide: ReportsService, useValue: { create, findAll: jest.fn() } },
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => create.mockClear());

  it.each([
    ['jpg', `${OWN}/${FILE}.jpg`],
    ['png', `${OWN}/${FILE}.png`],
    ['webp', `${OWN}/${FILE}.webp`],
  ])(
    'FOTO-01: acepta foto propia (%s) y la guarda en el reporte',
    async (_e, url) => {
      const res = await post([url]).expect(201);
      expect(res.body.mascota.fotos).toEqual([url]);
      expect(create).toHaveBeenCalledTimes(1);
    },
  );

  it('FOTO-02: sin fotos sigue funcionando', async () => {
    await post().expect(201);
    await post([]).expect(201);
  });

  it.each([
    ['URL externa', 'https://example.com/perro.jpg'],
    [
      'carpeta de otro usuario',
      `${BASE}/${TEST_USERS.administrador.supabaseUid}/${FILE}.jpg`,
    ],
    [
      'otro bucket',
      `${TEST_SUPABASE_URL}/storage/v1/object/public/avatars/${TEST_USERS.usuario.supabaseUid}/${FILE}.jpg`,
    ],
    [
      'otro proyecto',
      `https://otroproyecto0000000.supabase.co/storage/v1/object/public/reportes-mascotas/${TEST_USERS.usuario.supabaseUid}/${FILE}.jpg`,
    ],
    [
      'path traversal',
      `${OWN}/../${TEST_USERS.administrador.supabaseUid}/${FILE}.jpg`,
    ],
    ['extensión no permitida', `${OWN}/${FILE}.svg`],
    ['javascript:', 'javascript:alert(1)'],
  ])('FOTO-03: rechaza %s → 400 sin guardar', async (_l, url) => {
    await post([url]).expect(400);
    expect(create).not.toHaveBeenCalled();
  });

  it('FOTO-04: más de 5 fotos → 400', async () => {
    const urls = Array.from({ length: 6 }, () => `${OWN}/${FILE}.jpg`);
    await post(urls).expect(400);
    expect(create).not.toHaveBeenCalled();
  });
});
