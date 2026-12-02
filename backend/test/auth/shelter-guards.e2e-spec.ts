/**
 * shelter-guards.e2e-spec.ts
 * ─────────────────────────────────────────────────────────────
 * Suite E2E: Guards de permisos locales de refugio (`ShelterOwnerGuard`
 * y `ShelterAffiliateGuard`) junto con `@ShelterIdSource`.
 * TAREA-S3-04 (ACT-F06-04 / RB-02, RB-04, RB-19, RB-20, RB-22, ERS Sec. 2.3)
 * ─────────────────────────────────────────────────────────────
 */

process.env.NODE_ENV = 'test';

import {
  Body,
  Controller,
  Get,
  INestApplication,
  Param,
  Post,
  UseGuards,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { JwtAuthGuard } from '../../src/auth/jwt-auth.guard';
import { ShelterOwnerGuard } from '../../src/auth/shelter-owner.guard';
import { ShelterAffiliateGuard } from '../../src/auth/shelter-affiliate.guard';
import { ShelterIdSource } from '../../src/auth/shelter-id-source.decorator';
import {
  TEST_USERS,
  authTestProviders,
  createPrismaMock,
} from '../helpers/app-test.module';
import { generateSupabaseToken } from '../helpers/jwt-test.helper';

/**
 * Controlador de prueba aislado para ejercitar `ShelterOwnerGuard` y
 * `ShelterAffiliateGuard` con distintas fuentes de `@ShelterIdSource`
 * sin añadir endpoints de negocio fuera del alcance.
 */
@Controller('test-shelter-guards')
class ShelterGuardsTestController {
  @Get(':shelterId/owner-default')
  @UseGuards(JwtAuthGuard, ShelterOwnerGuard)
  ownerByDefaultParam(@Param('shelterId') shelterId: string) {
    return { status: 'ok', mode: 'owner-default', shelterId };
  }

  @Get(':id/owner-custom-param')
  @UseGuards(JwtAuthGuard, ShelterOwnerGuard)
  @ShelterIdSource('params', 'id')
  ownerByCustomParam(@Param('id') id: string) {
    return { status: 'ok', mode: 'owner-custom-param', shelterId: id };
  }

  @Post('owner-body')
  @UseGuards(JwtAuthGuard, ShelterOwnerGuard)
  @ShelterIdSource('body', 'shelterId')
  ownerByBody(@Body() body: { shelterId?: string }) {
    return { status: 'ok', mode: 'owner-body', shelterId: body.shelterId };
  }

  @Get(':shelterId/affiliate')
  @UseGuards(JwtAuthGuard, ShelterAffiliateGuard)
  affiliateByParam(@Param('shelterId') shelterId: string) {
    return { status: 'ok', mode: 'affiliate', shelterId };
  }
}

describe('ShelterOwnerGuard & ShelterAffiliateGuard E2E (TAREA-S3-04)', () => {
  let app: INestApplication;
  let prisma: ReturnType<typeof createPrismaMock>;

  const bearer = (t: string) => ({ Authorization: `Bearer ${t}` });
  const tokenOwner = generateSupabaseToken(TEST_USERS.usuario.supabaseUid);
  const tokenRescatista = generateSupabaseToken(
    TEST_USERS.rescatista.supabaseUid,
  );
  const tokenAdmin = generateSupabaseToken(
    TEST_USERS.administrador.supabaseUid,
  );

  const SHELTER_APPROVED_ID = '33333333-3333-4333-8333-333333333301';
  const SHELTER_SUSPENDED_ID = '33333333-3333-4333-8333-333333333302';
  const UNKNOWN_SHELTER_ID = '33333333-3333-4333-8333-333333333399';

  beforeEach(async () => {
    prisma = createPrismaMock();

    const now = new Date();
    prisma.shelters.push(
      {
        id: SHELTER_APPROVED_ID,
        ownerId: TEST_USERS.usuario.id,
        name: 'Refugio Aprobado',
        description: 'Refugio activo',
        address: 'Morelia Centro',
        city: 'Morelia',
        state: 'Michoacán',
        contactEmail: 'aprobado@refugio.mx',
        contactPhone: '4431112233',
        websiteUrl: null,
        evidencePaths: [],
        status: 'APROBADO',
        verifiedAt: now,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: SHELTER_SUSPENDED_ID,
        ownerId: TEST_USERS.usuario.id,
        name: 'Refugio Suspendido',
        description: 'Refugio bajo suspensión',
        address: 'Morelia Sur',
        city: 'Morelia',
        state: 'Michoacán',
        contactEmail: 'suspendido@refugio.mx',
        contactPhone: '4431112244',
        websiteUrl: null,
        evidencePaths: [],
        status: 'SUSPENDIDO',
        verifiedAt: now,
        createdAt: now,
        updatedAt: now,
      },
    );

    const moduleRef = await Test.createTestingModule({
      controllers: [ShelterGuardsTestController],
      providers: [...authTestProviders(prisma)],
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

  afterEach(async () => {
    await app.close();
  });

  // ─── A. ShelterOwnerGuard ──────────────────────────────────────────────────

  it('SG-01: ShelterOwnerGuard permite acceso (200) al Responsable Principal (con rol USUARIO) por params.shelterId, params.id y body.shelterId', async () => {
    await request(app.getHttpServer())
      .get(`/api/v1/test-shelter-guards/${SHELTER_APPROVED_ID}/owner-default`)
      .set(bearer(tokenOwner))
      .expect(200);

    await request(app.getHttpServer())
      .get(
        `/api/v1/test-shelter-guards/${SHELTER_APPROVED_ID}/owner-custom-param`,
      )
      .set(bearer(tokenOwner))
      .expect(200);

    await request(app.getHttpServer())
      .post('/api/v1/test-shelter-guards/owner-body')
      .set(bearer(tokenOwner))
      .send({ shelterId: SHELTER_APPROVED_ID })
      .expect(201);
  });

  it('SG-02: ShelterOwnerGuard rechaza con 403 Forbidden a un rescatista afiliado y a un ADMINISTRADOR que no es ownerId (RB-02, RB-04)', async () => {
    // Incluso con afiliación APROBADA, el rescatista no es Responsable Principal
    prisma.shelterAffiliations.push({
      id: '55555555-5555-4555-8555-555555555501',
      shelterId: SHELTER_APPROVED_ID,
      rescuerId: TEST_USERS.rescatista.id,
      message: null,
      status: 'APROBADA',
      resolvedAt: new Date(),
      rejectedAt: null,
      withdrawnAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    await request(app.getHttpServer())
      .get(`/api/v1/test-shelter-guards/${SHELTER_APPROVED_ID}/owner-default`)
      .set(bearer(tokenRescatista))
      .expect(403);

    await request(app.getHttpServer())
      .get(`/api/v1/test-shelter-guards/${SHELTER_APPROVED_ID}/owner-default`)
      .set(bearer(tokenAdmin))
      .expect(403);
  });

  it('SG-03: ShelterOwnerGuard devuelve 400 si shelterId es inválido/ausente y 404 si el refugio no existe', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/test-shelter-guards/id-invalido/owner-default')
      .set(bearer(tokenOwner))
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/v1/test-shelter-guards/owner-body')
      .set(bearer(tokenOwner))
      .send({})
      .expect(400);

    await request(app.getHttpServer())
      .get(`/api/v1/test-shelter-guards/${UNKNOWN_SHELTER_ID}/owner-default`)
      .set(bearer(tokenOwner))
      .expect(404);
  });

  // ─── B. ShelterAffiliateGuard ──────────────────────────────────────────────

  it('SG-04: ShelterAffiliateGuard permite acceso (200) solo a un RESCATISTA con afiliación APROBADA en un refugio APROBADO', async () => {
    // Sin afiliación aún -> 403
    await request(app.getHttpServer())
      .get(`/api/v1/test-shelter-guards/${SHELTER_APPROVED_ID}/affiliate`)
      .set(bearer(tokenRescatista))
      .expect(403);

    // Con afiliación PENDIENTE -> 403
    prisma.shelterAffiliations.push({
      id: '55555555-5555-4555-8555-555555555501',
      shelterId: SHELTER_APPROVED_ID,
      rescuerId: TEST_USERS.rescatista.id,
      message: null,
      status: 'PENDIENTE',
      resolvedAt: null,
      rejectedAt: null,
      withdrawnAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    await request(app.getHttpServer())
      .get(`/api/v1/test-shelter-guards/${SHELTER_APPROVED_ID}/affiliate`)
      .set(bearer(tokenRescatista))
      .expect(403);

    // Al pasar la afiliación a APROBADA -> 200 OK
    prisma.shelterAffiliations[0].status = 'APROBADA';

    await request(app.getHttpServer())
      .get(`/api/v1/test-shelter-guards/${SHELTER_APPROVED_ID}/affiliate`)
      .set(bearer(tokenRescatista))
      .expect(200);

    // Al revocarse la afiliación (REVOCADA) -> 403 Forbidden
    prisma.shelterAffiliations[0].status = 'REVOCADA';

    await request(app.getHttpServer())
      .get(`/api/v1/test-shelter-guards/${SHELTER_APPROVED_ID}/affiliate`)
      .set(bearer(tokenRescatista))
      .expect(403);

    // Al retirarse voluntariamente la afiliación (RETIRADA) -> 403 Forbidden
    prisma.shelterAffiliations[0].status = 'RETIRADA';

    await request(app.getHttpServer())
      .get(`/api/v1/test-shelter-guards/${SHELTER_APPROVED_ID}/affiliate`)
      .set(bearer(tokenRescatista))
      .expect(403);
  });

  it('SG-05: ShelterAffiliateGuard rechaza con 403 si el rol global RESCATISTA es suspendido o revocado (pasa a USUARIO, RB-20), aunque la afiliación siga APROBADA', async () => {
    prisma.shelterAffiliations.push({
      id: '55555555-5555-4555-8555-555555555501',
      shelterId: SHELTER_APPROVED_ID,
      rescuerId: TEST_USERS.rescatista.id,
      message: null,
      status: 'APROBADA',
      resolvedAt: new Date(),
      rejectedAt: null,
      withdrawnAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    // Simulamos suspensión global: su rol en PostgreSQL pasa a USUARIO
    const rescuerInDb = prisma.users.find(
      (u) => u.id === TEST_USERS.rescatista.id,
    )!;
    rescuerInDb.role = 'USUARIO';

    await request(app.getHttpServer())
      .get(`/api/v1/test-shelter-guards/${SHELTER_APPROVED_ID}/affiliate`)
      .set(bearer(tokenRescatista))
      .expect(403);
  });

  it('SG-06: ShelterAffiliateGuard rechaza con 409 Conflict si el rescatista tiene afiliación APROBADA pero el refugio está SUSPENDIDO (RB-22)', async () => {
    prisma.shelterAffiliations.push({
      id: '55555555-5555-4555-8555-555555555502',
      shelterId: SHELTER_SUSPENDED_ID,
      rescuerId: TEST_USERS.rescatista.id,
      message: null,
      status: 'APROBADA',
      resolvedAt: new Date(),
      rejectedAt: null,
      withdrawnAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    await request(app.getHttpServer())
      .get(`/api/v1/test-shelter-guards/${SHELTER_SUSPENDED_ID}/affiliate`)
      .set(bearer(tokenRescatista))
      .expect(409);
  });
});
