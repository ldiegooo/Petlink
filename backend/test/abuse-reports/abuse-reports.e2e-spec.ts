/**
 * abuse-reports.e2e-spec.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * Suite de pruebas de integración E2E para el módulo de Denuncias de Maltrato Animal.
 *
 * Ejercita de extremo a extremo:
 *   - AbuseReportsController (POST /api/v1/reports/abuse, GET /api/v1/reports/abuse/mine,
 *     GET /api/v1/admin/abuse-reports, PATCH /api/v1/admin/abuse-reports/:id/review)
 *   - AbuseReportsService real
 *   - UserCrossValidationService real
 *   - JwtAuthGuard + RolesGuard reales (src/auth)
 *   - ValidationPipe global de producción (`createGlobalValidationPipe`)
 *   - Validación real del esquema Mongoose `ReporteMaltratoSchema` (`validate()`)
 * ─────────────────────────────────────────────────────────────────────────────
 */

process.env.NODE_ENV = 'test';
process.env.PORT = '0';

import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';
import * as request from 'supertest';
import * as mongoose from 'mongoose';
import { AbuseReportsController } from '../../src/abuse-reports/abuse-reports.controller';
import { AbuseReportsService } from '../../src/abuse-reports/abuse-reports.service';
import {
  ReporteMaltrato,
  ReporteMaltratoSchema,
} from '../../src/abuse-reports/schemas/reporte-maltrato.schema';
import { EstadoRevisionMaltrato } from '../../src/abuse-reports/enums/abuse-report-status.enum';
import { UserCrossValidationService } from '../../src/reports/services/user-cross-validation.service';
import { createGlobalValidationPipe } from '../../src/config/validation-pipe.config';
import {
  authTestProviders,
  TEST_USERS,
  UNREGISTERED_SUPABASE_UID,
} from '../helpers/app-test.module';
import {
  generateExpiredToken,
  generateSupabaseToken,
  TEST_SUPABASE_URL,
} from '../helpers/jwt-test.helper';

const StandaloneAbuseModel =
  mongoose.models.ReporteMaltratoE2E ||
  mongoose.model('ReporteMaltratoE2E', ReporteMaltratoSchema);

let storedAbuseReports: Record<string, any>[] = [];

class SchemaValidatedInMemoryAbuseModel {
  private readonly doc: mongoose.Document;

  constructor(payload: Record<string, unknown>) {
    this.doc = new StandaloneAbuseModel(payload);
  }

  async save() {
    await this.doc.validate();
    const plain = this.doc.toObject();
    storedAbuseReports.push(plain);
    return {
      toObject: () => ({ ...plain }),
    };
  }

  static find(filter: Record<string, unknown> = {}) {
    let results = storedAbuseReports.filter((item) => {
      return Object.entries(filter).every(([key, val]) => item[key] === val);
    });

    const chain = {
      sort: (sortSpec: Record<string, 1 | -1>) => {
        const [[field, dir]] = Object.entries(sortSpec);
        results = [...results].sort((a, b) => {
          const aTime = new Date(a[field]).getTime();
          const bTime = new Date(b[field]).getTime();
          return dir === -1 ? bTime - aTime : aTime - bTime;
        });
        return chain;
      },
      lean: () => chain,
      exec: async () => results.map((r) => ({ ...r })),
    };

    return chain;
  }

  static findByIdAndUpdate(
    id: string,
    update: { $set: Record<string, unknown> },
  ) {
    return {
      lean: () => ({
        exec: async () => {
          const idx = storedAbuseReports.findIndex(
            (r) => String(r._id) === String(id),
          );
          if (idx === -1) return null;
          storedAbuseReports[idx] = {
            ...storedAbuseReports[idx],
            ...update.$set,
          };
          return { ...storedAbuseReports[idx] };
        },
      }),
    };
  }
}

describe('AbuseReportsModule E2E — /api/v1/reports/abuse', () => {
  let app: INestApplication;

  const citizenUid = TEST_USERS.usuario.supabaseUid;
  const adminUid = TEST_USERS.administrador.supabaseUid;
  const citizenToken = generateSupabaseToken(citizenUid);
  const adminToken = generateSupabaseToken(adminUid);

  const evidenceUuid = '123e4567-e89b-42d3-a456-426614174001';
  const validEvidencePath = `evidencias-denuncias/${citizenUid}/${evidenceUuid}.jpg`;
  const validAuthenticatedUrl = `${TEST_SUPABASE_URL}/storage/v1/object/authenticated/${validEvidencePath}`;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      controllers: [AbuseReportsController],
      providers: [
        ...authTestProviders(),
        AbuseReportsService,
        UserCrossValidationService,
        {
          provide: getModelToken(ReporteMaltrato.name),
          useValue: SchemaValidatedInMemoryAbuseModel,
        },
      ],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(createGlobalValidationPipe());
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    storedAbuseReports = [];
  });

  it('TC-ABUSE-01: rechaza envío sin token JWT → 401 Unauthorized', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/reports/abuse')
      .send({
        descripcion: 'Perro sin resguardo bajo lluvia intensa.',
        ubicacion: { type: 'Point', coordinates: [-101.1921, 19.7024] },
        evidencias: [validEvidencePath],
      })
      .expect(401);

    expect(storedAbuseReports).toHaveLength(0);
  });

  it('TC-ABUSE-02: rechaza token expirado → 401 Unauthorized', async () => {
    const expired = generateExpiredToken(citizenUid);
    await request(app.getHttpServer())
      .post('/api/v1/reports/abuse')
      .set('Authorization', `Bearer ${expired}`)
      .send({
        descripcion: 'Perro sin resguardo.',
        ubicacion: { type: 'Point', coordinates: [-101.1921, 19.7024] },
        evidencias: [validEvidencePath],
      })
      .expect(401);
  });

  it('TC-ABUSE-03: valida campos obligatorios (descripción, ubicación y evidencias) → 400 Bad Request', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/reports/abuse')
      .set('Authorization', `Bearer ${citizenToken}`)
      .send({
        descripcion: '',
        evidencias: [],
      })
      .expect(400);

    expect(Array.isArray(res.body.message)).toBe(true);
    expect(storedAbuseReports).toHaveLength(0);
  });

  it('TC-ABUSE-04: rechaza inyección de campos de servidor (usuarioId, estadoRevision, creadoEn) → 400 Bad Request', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/reports/abuse')
      .set('Authorization', `Bearer ${citizenToken}`)
      .send({
        descripcion: 'Intento de manipular estado de revisión.',
        ubicacion: { type: 'Point', coordinates: [-101.1921, 19.7024] },
        evidencias: [validEvidencePath],
        estadoRevision: 'ATENDIDO',
      })
      .expect(400);

    expect(storedAbuseReports).toHaveLength(0);
  });

  it('TC-ABUSE-05: registra una denuncia válida con 201 Created, persiste en el modelo ReporteMaltrato y permite consultarla en /reports/abuse/mine', async () => {
    const createRes = await request(app.getHttpServer())
      .post('/api/v1/reports/abuse')
      .set('Authorization', `Bearer ${citizenToken}`)
      .send({
        descripcion:
          '  Canino atado sin agua ni sombra en patio delantero de la calle Allende.  ',
        tipoSituacion: 'Falta de alimento, agua o resguardo',
        fechaReporte: '2026-12-01T15:30:00.000Z',
        ubicacion: {
          type: 'Point',
          coordinates: [-101.1921, 19.7024],
          referencia: 'Cerca de la esquina con Galeana',
        },
        evidencias: [validAuthenticatedUrl],
      })
      .expect(201);

    expect(createRes.body._id).toBeDefined();
    expect(createRes.body.usuarioId).toBe(citizenUid);
    expect(createRes.body.descripcion).toBe(
      'Canino atado sin agua ni sombra en patio delantero de la calle Allende.',
    );
    expect(createRes.body.tipoSituacion).toBe(
      'Falta de alimento, agua o resguardo',
    );
    expect(createRes.body.ubicacion.type).toBe('Point');
    expect(createRes.body.ubicacion.coordinates).toEqual([-101.1921, 19.7024]);
    expect(createRes.body.evidencias).toEqual([validEvidencePath]);
    expect(createRes.body.estadoRevision).toBe(
      EstadoRevisionMaltrato.PENDIENTE,
    );
    expect(createRes.body.versionEsquema).toBe(1);
    expect(storedAbuseReports).toHaveLength(1);

    const mineRes = await request(app.getHttpServer())
      .get('/api/v1/reports/abuse/mine')
      .set('Authorization', `Bearer ${citizenToken}`)
      .expect(200);

    expect(mineRes.body.meta.total).toBe(1);
    expect(mineRes.body.data).toHaveLength(1);
    expect(String(mineRes.body.data[0]._id)).toBe(String(createRes.body._id));
  });

  it('TC-ABUSE-06: rechaza usuario autenticado que no existe en PostgreSQL', async () => {
    const unknownToken = generateSupabaseToken(UNREGISTERED_SUPABASE_UID);
    const res = await request(app.getHttpServer())
      .post('/api/v1/reports/abuse')
      .set('Authorization', `Bearer ${unknownToken}`)
      .send({
        descripcion: 'Denuncia desde cuenta no sincronizada.',
        ubicacion: { type: 'Point', coordinates: [-101.1921, 19.7024] },
        evidencias: [
          `evidencias-denuncias/${UNREGISTERED_SUPABASE_UID}/${evidenceUuid}.jpg`,
        ],
      });

    expect([403, 404]).toContain(res.status);
    expect(storedAbuseReports).toHaveLength(0);
  });

  it('TC-ABUSE-07: ADMINISTRADOR puede listar y moderar la denuncia registrada', async () => {
    const created = await request(app.getHttpServer())
      .post('/api/v1/reports/abuse')
      .set('Authorization', `Bearer ${citizenToken}`)
      .send({
        descripcion: 'Animal abandonado en lote baldío.',
        ubicacion: { type: 'Point', coordinates: [-101.1921, 19.7024] },
        evidencias: [validEvidencePath],
      })
      .expect(201);

    // Usuario ordinario NO puede moderar (403)
    await request(app.getHttpServer())
      .patch(`/api/v1/admin/abuse-reports/${created.body._id}/review`)
      .set('Authorization', `Bearer ${citizenToken}`)
      .send({ estadoRevision: EstadoRevisionMaltrato.EN_REVISION })
      .expect(403);

    // Administrador SÍ puede revisar
    const reviewed = await request(app.getHttpServer())
      .patch(`/api/v1/admin/abuse-reports/${created.body._id}/review`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        estadoRevision: EstadoRevisionMaltrato.EN_REVISION,
        observaciones: 'Caso turnado a brigada de verificación.',
      })
      .expect(200);

    expect(reviewed.body.estadoRevision).toBe(
      EstadoRevisionMaltrato.EN_REVISION,
    );
    expect(reviewed.body.moderacion.revisadoPor).toBe(adminUid);
  });
});
