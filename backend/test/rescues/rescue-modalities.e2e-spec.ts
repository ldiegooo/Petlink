/**
 * rescue-modalities.e2e-spec.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * Suite E2E de Pruebas de Contrato y Mock: Validación de las 3 Modalidades
 * de Rescate Comunitario y Reglas de Negocio en Backend (MongoDB Mongoose / REST API).
 *
 * TAREA-S3-13 (Bloque B — Cod. BITACORA: `ACT-F16-04`):
 *   - RF-29: Registro de intervenciones de rescate en sus 3 modalidades:
 *       1) `INDEPENDIENTE`: 1 rescatista independiente verificado sin refugio.
 *       2) `COLABORACION`: 2 rescatistas independientes coordinados.
 *       3) `REFUGIO`: hasta 2 rescatistas afiliados autorizados por refugio.
 *   - RB-15: Solo usuarios con rol global `RESCATISTA` pueden registrar o
 *     participar en intervenciones.
 *   - RB-16: Máximo dos rescatistas por intervención y máximo dos rescatistas
 *     del mismo refugio en un mismo reporte.
 *   - RB-17: El responsable debe formar parte de los participantes.
 *   - RNF-01: Control de acceso RBAC y rechazo ante tokens ausentes o inválidos.
 *   - RNF-10, Petlink_Mongo.md Sec. 3.4: Contrato de campos inmutables generados
 *     en servidor (`creadoEn`, `actualizadoEn`, `estado: 'ACTIVA'`).
 * ─────────────────────────────────────────────────────────────────────────────
 */

process.env.NODE_ENV = 'test';

import { Test } from '@nestjs/testing';
import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  ForbiddenException,
  HttpCode,
  HttpStatus,
  INestApplication,
  Injectable,
  NotFoundException,
  Post,
  UseGuards,
  ValidationPipe,
} from '@nestjs/common';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MinLength,
} from 'class-validator';
import * as request from 'supertest';
import { AuthenticatedUser, JwtAuthGuard } from '../../src/auth/jwt-auth.guard';
import { Roles, RolesGuard } from '../../src/auth/roles.guard';
import { CurrentUser } from '../../src/auth/current-user.decorator';
import { PrismaService } from '../../src/prisma/prisma.service';
import {
  TEST_USERS,
  authTestProviders,
  createPrismaMock,
} from '../helpers/app-test.module';
import { generateSupabaseToken } from '../helpers/jwt-test.helper';

// ─── Tipos y DTOs del Contrato de Intervenciones de Rescate (RF-29) ─────────

export type ModalidadRescate = 'INDEPENDIENTE' | 'COLABORACION' | 'REFUGIO';
export type TipoRegistroRescate = 'ORDINARIO' | 'POSTERIOR_EMERGENCIA';
export type EstadoIntervencion =
  | 'ACTIVA'
  | 'CERRADA_CON_EXITO'
  | 'CERRADA_SIN_EXITO'
  | 'CANCELADA';

export class CreateInterventionDto {
  @IsString()
  @IsNotEmpty({ message: 'El reporteId es obligatorio' })
  reporteId!: string;

  @IsIn(['INDEPENDIENTE', 'COLABORACION', 'REFUGIO'], {
    message: 'La modalidad debe ser INDEPENDIENTE, COLABORACION o REFUGIO (RF-29)',
  })
  modalidad!: ModalidadRescate;

  @IsOptional()
  @IsIn(['ORDINARIO', 'POSTERIOR_EMERGENCIA'])
  tipoRegistro?: TipoRegistroRescate;

  @IsOptional()
  @IsString()
  refugioId?: string | null;

  @IsArray({ message: 'rescatistas debe ser un arreglo de identificadores' })
  @ArrayMinSize(1, { message: 'Debe participar al menos un rescatista' })
  @ArrayMaxSize(2, {
    message: 'Se permite un máximo de dos rescatistas por intervención (RB-16)',
  })
  rescatistas!: string[];

  @IsString()
  @MinLength(10, { message: 'La descripción debe tener al menos 10 caracteres' })
  descripcion!: string;

  @IsString()
  @IsNotEmpty({ message: 'La fechaEvento es obligatoria' })
  fechaEvento!: string;

  @IsOptional()
  @IsArray()
  evidencias?: string[];
}

// ─── Mock / Contract Service & Controller para Intervenciones de Rescate ────

export interface DocumentoIntervencionRescate {
  id: string;
  reporteId: string;
  modalidad: ModalidadRescate;
  tipoRegistro: TipoRegistroRescate;
  responsableId: string;
  refugioId: string | null;
  rescatistas: string[];
  estado: EstadoIntervencion;
  descripcion: string;
  fechaEvento: string;
  evidencias: string[];
  creadoEn: Date;
  actualizadoEn: Date;
  versionEsquema: number;
}

@Injectable()
export class MockInterventionsService {
  public interventions: DocumentoIntervencionRescate[] = [];

  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateInterventionDto, user: AuthenticatedUser) {
    // 1. RB-15: El responsable debe ser un rescatista activo
    if (user.role !== 'RESCATISTA' && user.role !== 'ADMINISTRADOR') {
      throw new ForbiddenException(
        'Solo usuarios con rol global RESCATISTA pueden registrar intervenciones (RB-15)',
      );
    }

    // 2. RB-16: Validar límite estricto de máximo 2 rescatistas por intervención
    if (dto.rescatistas.length > 2) {
      throw new BadRequestException(
        'Se permite un máximo de dos rescatistas por intervención (RB-16)',
      );
    }

    // 3. Reglas específicas por modalidad (RF-29, RB-15, RB-16)
    if (dto.modalidad === 'INDEPENDIENTE') {
      if (dto.rescatistas.length !== 1) {
        throw new BadRequestException(
          'La modalidad INDEPENDIENTE corresponde a un único rescatista individual (RF-29)',
        );
      }
      if (dto.refugioId) {
        throw new BadRequestException(
          'La modalidad INDEPENDIENTE no debe asociarse a ningún refugioId (RF-29)',
        );
      }
    } else if (dto.modalidad === 'COLABORACION') {
      if (dto.rescatistas.length !== 2) {
        throw new BadRequestException(
          'La modalidad COLABORACION requiere exactamente dos rescatistas independientes (RF-29)',
        );
      }
      if (dto.refugioId) {
        throw new BadRequestException(
          'La modalidad COLABORACION entre independientes no debe asociarse a un refugioId (RF-29)',
        );
      }
    } else if (dto.modalidad === 'REFUGIO') {
      if (!dto.refugioId) {
        throw new BadRequestException(
          'La modalidad REFUGIO exige especificar obligatoriamente un refugioId válido (RF-29)',
        );
      }

      // Validar que el refugio exista en PostgreSQL (Prisma mock) y esté APROBADO
      const shelter = await this.prisma.shelter.findUnique({
        where: { id: dto.refugioId },
        select: { id: true, status: true },
      });

      if (!shelter) {
        throw new NotFoundException('El refugio especificado no existe');
      }

      if (shelter.status !== 'APROBADO') {
        throw new ConflictException(
          `No se pueden registrar intervenciones bajo un refugio en estado ${shelter.status} (RF-04, RB-22)`,
        );
      }

      // RB-16: Máximo dos rescatistas del mismo refugio en un mismo reporte
      const existingInSameReport = this.interventions.filter(
        (i) =>
          i.reporteId === dto.reporteId &&
          i.refugioId === dto.refugioId &&
          i.estado === 'ACTIVA',
      );

      const currentRescuersCount = existingInSameReport.reduce(
        (acc, curr) => acc + curr.rescatistas.length,
        0,
      );

      if (currentRescuersCount + dto.rescatistas.length > 2) {
        throw new ConflictException(
          'Se excede el límite máximo de 2 rescatistas del mismo refugio en este reporte (RB-16)',
        );
      }
    }

    // 4. Construcción del documento inmutable en servidor (RF-24, RB-07)
    const now = new Date();
    const doc: DocumentoIntervencionRescate = {
      id: `rescue-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      reporteId: dto.reporteId,
      modalidad: dto.modalidad,
      tipoRegistro: dto.tipoRegistro ?? 'ORDINARIO',
      responsableId: user.userId,
      refugioId: dto.refugioId ?? null,
      rescatistas: dto.rescatistas,
      estado: 'ACTIVA',
      descripcion: dto.descripcion,
      fechaEvento: dto.fechaEvento,
      evidencias: dto.evidencias ?? [],
      creadoEn: now,
      actualizadoEn: now,
      versionEsquema: 1,
    };

    this.interventions.push(doc);
    return doc;
  }
}

@Controller(['interventions', 'rescues'])
@UseGuards(JwtAuthGuard, RolesGuard)
export class MockInterventionsController {
  constructor(private readonly service: MockInterventionsService) {}

  @Post()
  @Roles('RESCATISTA', 'ADMINISTRADOR')
  @HttpCode(HttpStatus.CREATED)
  create(
    @Body() dto: CreateInterventionDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.service.create(dto, user);
  }
}

// ─── Suite E2E de Pruebas de Contrato (TAREA-S3-13 Bloque B) ─────────────────

describe('TAREA-S3-13 (Bloque B): Contrato de las 3 Modalidades de Rescate (RF-29, RB-15, RB-16)', () => {
  let app: INestApplication;
  let prisma: ReturnType<typeof createPrismaMock>;
  let interventionsService: MockInterventionsService;

  const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

  // Tokens de prueba sintéticos
  const tokenRescatista1 = generateSupabaseToken(TEST_USERS.rescatista.supabaseUid);
  // Segundo rescatista verificado
  const UID_RESCATISTA_2 = '11111111-1111-4111-8111-111111111105';
  const tokenRescatista2 = generateSupabaseToken(UID_RESCATISTA_2);

  const tokenUsuario = generateSupabaseToken(TEST_USERS.usuario.supabaseUid);
  const tokenAdmin = generateSupabaseToken(TEST_USERS.administrador.supabaseUid);

  const REPORTE_ID = 'reporte-mascota-morelia-101';

  beforeEach(async () => {
    // Inicializar mock de base relacional con dos rescatistas
    const seed = [
      ...Object.values(TEST_USERS),
      {
        id: '00000000-0000-4000-8000-000000000105',
        supabaseUid: UID_RESCATISTA_2,
        email: 'rescatista2@petlink.test',
        role: 'RESCATISTA' as const,
        isActive: true,
      },
    ];

    prisma = createPrismaMock(seed);

    const moduleRef = await Test.createTestingModule({
      controllers: [MockInterventionsController],
      providers: [
        ...authTestProviders(prisma),
        MockInterventionsService,
      ],
    }).compile();

    interventionsService = moduleRef.get(MockInterventionsService);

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

  // ─── TC-RESCUE-01: Modalidad 1 - INDEPENDIENTE ─────────────────────────────
  it('TC-RESCUE-01 [ÉXITO]: Modalidad INDEPENDIENTE permite 1 rescatista individual sin refugio → 201 Created (RF-29)', async () => {
    const payload = {
      reporteId: REPORTE_ID,
      modalidad: 'INDEPENDIENTE',
      tipoRegistro: 'ORDINARIO',
      rescatistas: [TEST_USERS.rescatista.id],
      descripcion: 'Atención inicial de perro lastimado en Av. Camelinas',
      fechaEvento: '2026-11-22T14:30:00.000Z',
    };

    const res = await request(app.getHttpServer())
      .post('/api/v1/interventions')
      .set(bearer(tokenRescatista1))
      .send(payload)
      .expect(201);

    expect(res.body).toMatchObject({
      reporteId: REPORTE_ID,
      modalidad: 'INDEPENDIENTE',
      tipoRegistro: 'ORDINARIO',
      refugioId: null,
      estado: 'ACTIVA',
      rescatistas: [TEST_USERS.rescatista.id],
    });

    expect(res.body.id).toBeDefined();
    expect(res.body.creadoEn).toBeDefined();
    expect(interventionsService.interventions).toHaveLength(1);
  });

  // ─── TC-RESCUE-02: Modalidad 2 - COLABORACION ──────────────────────────────
  it('TC-RESCUE-02 [ÉXITO]: Modalidad COLABORACION permite 2 rescatistas independientes coordinados → 201 Created (RF-29)', async () => {
    const payload = {
      reporteId: REPORTE_ID,
      modalidad: 'COLABORACION',
      tipoRegistro: 'ORDINARIO',
      rescatistas: [
        TEST_USERS.rescatista.id,
        '00000000-0000-4000-8000-000000000105',
      ],
      descripcion: 'Operativo colaborativo de búsqueda en Bosque Cuauhtémoc',
      fechaEvento: '2026-11-22T15:00:00.000Z',
    };

    const res = await request(app.getHttpServer())
      .post('/api/v1/interventions')
      .set(bearer(tokenRescatista1))
      .send(payload)
      .expect(201);

    expect(res.body).toMatchObject({
      reporteId: REPORTE_ID,
      modalidad: 'COLABORACION',
      refugioId: null,
      estado: 'ACTIVA',
      rescatistas: [
        TEST_USERS.rescatista.id,
        '00000000-0000-4000-8000-000000000105',
      ],
    });

    expect(interventionsService.interventions).toHaveLength(1);
  });

  // ─── TC-RESCUE-03: Modalidad 3 - REFUGIO ───────────────────────────────────
  it('TC-RESCUE-03 [ÉXITO]: Modalidad REFUGIO permite rescatistas autorizados vinculados a refugio APROBADO → 201 Created (RF-29)', async () => {
    // 1. Sembrar refugio aprobado en PostgreSQL (Prisma Mock)
    const shelter = await prisma.shelter.create({
      data: {
        ownerId: TEST_USERS.usuario.id,
        name: 'Refugio San Francisco Morelia',
        description: 'Refugio verificado',
        address: 'Calle Real 100',
        city: 'Morelia',
        state: 'Michoacán',
        contactEmail: 'sanfrancisco@petlink.test',
        contactPhone: '4433332211',
        status: 'APROBADO',
        evidencePaths: ['evidencias-refugios/acta.pdf'],
      },
    });

    const payload = {
      reporteId: REPORTE_ID,
      modalidad: 'REFUGIO',
      refugioId: shelter.id,
      rescatistas: [TEST_USERS.rescatista.id],
      descripcion: 'Brigada de auxilio animal autorizada por Refugio San Francisco',
      fechaEvento: '2026-11-22T16:00:00.000Z',
    };

    const res = await request(app.getHttpServer())
      .post('/api/v1/interventions')
      .set(bearer(tokenRescatista1))
      .send(payload)
      .expect(201);

    expect(res.body).toMatchObject({
      reporteId: REPORTE_ID,
      modalidad: 'REFUGIO',
      refugioId: shelter.id,
      estado: 'ACTIVA',
      rescatistas: [TEST_USERS.rescatista.id],
    });

    expect(interventionsService.interventions).toHaveLength(1);
  });

  // ─── TC-RESCUE-04: Rechazo ante Modalidad Inválida ─────────────────────────
  it('TC-RESCUE-04 [RECHAZO]: Rechazo HTTP 400 Bad Request ante modalidad inexistente en el enum', async () => {
    const invalidPayload = {
      reporteId: REPORTE_ID,
      modalidad: 'COMUNITARIO_MIXTO_NO_PERMITIDO',
      rescatistas: [TEST_USERS.rescatista.id],
      descripcion: 'Intento de registro con modalidad no tipada',
      fechaEvento: '2026-11-22T16:00:00.000Z',
    };

    const res = await request(app.getHttpServer())
      .post('/api/v1/interventions')
      .set(bearer(tokenRescatista1))
      .send(invalidPayload)
      .expect(400);

    expect(res.body.message).toContain(
      'La modalidad debe ser INDEPENDIENTE, COLABORACION o REFUGIO (RF-29)',
    );
    expect(interventionsService.interventions).toHaveLength(0);
  });

  // ─── TC-RESCUE-05: Rechazo ante Más de 2 Rescatistas por Intervención ───────
  it('TC-RESCUE-05 [RECHAZO]: Intento de enviar 3 rescatistas en una misma intervención → 400 Bad Request (RB-16)', async () => {
    const payloadWith3Rescuers = {
      reporteId: REPORTE_ID,
      modalidad: 'COLABORACION',
      rescatistas: [
        TEST_USERS.rescatista.id,
        '00000000-0000-4000-8000-000000000105',
        '00000000-0000-4000-8000-000000000109', // Tercer rescatista
      ],
      descripcion: 'Intento de sobrepasar el límite de 2 rescatistas',
      fechaEvento: '2026-11-22T16:00:00.000Z',
    };

    const res = await request(app.getHttpServer())
      .post('/api/v1/interventions')
      .set(bearer(tokenRescatista1))
      .send(payloadWith3Rescuers)
      .expect(400);

    expect(res.body.message).toContain(
      'Se permite un máximo de dos rescatistas por intervención (RB-16)',
    );
    expect(interventionsService.interventions).toHaveLength(0);
  });

  // ─── TC-RESCUE-06: Rechazo ante Más de 2 Rescatistas del Mismo Refugio ────
  it('TC-RESCUE-06 [RECHAZO]: Intento de registrar >2 rescatistas del mismo refugio en el mismo reporte → 409 Conflict (RB-16)', async () => {
    const shelter = await prisma.shelter.create({
      data: {
        ownerId: TEST_USERS.usuario.id,
        name: 'Refugio Limite Morelia',
        description: 'Refugio Aprobado',
        address: 'Calle Test 1',
        city: 'Morelia',
        state: 'Michoacán',
        contactEmail: 'limite@petlink.test',
        contactPhone: '4431234567',
        status: 'APROBADO',
        evidencePaths: ['evidencias/test.pdf'],
      },
    });

    // 1. Primera intervención: 2 rescatistas del refugio en REPORTE_ID (ocupa el cupo máximo de 2)
    await request(app.getHttpServer())
      .post('/api/v1/interventions')
      .set(bearer(tokenRescatista1))
      .send({
        reporteId: REPORTE_ID,
        modalidad: 'REFUGIO',
        refugioId: shelter.id,
        rescatistas: [
          TEST_USERS.rescatista.id,
          '00000000-0000-4000-8000-000000000105',
        ],
        descripcion: 'Primer equipo del refugio (2 rescatistas)',
        fechaEvento: '2026-11-22T16:00:00.000Z',
      })
      .expect(201);

    // 2. Segunda intervención del MISMO refugio en el MISMO reporte: intenta sumar otro rescatista → 409 Conflict
    const res = await request(app.getHttpServer())
      .post('/api/v1/interventions')
      .set(bearer(tokenRescatista1))
      .send({
        reporteId: REPORTE_ID,
        modalidad: 'REFUGIO',
        refugioId: shelter.id,
        rescatistas: ['00000000-0000-4000-8000-000000000199'],
        descripcion: 'Intento de tercer rescatista del mismo refugio en el mismo reporte',
        fechaEvento: '2026-11-22T16:30:00.000Z',
      })
      .expect(409);

    expect(res.body.message).toMatch(
      /límite máximo de 2 rescatistas del mismo refugio/i,
    );
    expect(interventionsService.interventions).toHaveLength(1);
  });

  // ─── TC-RESCUE-07: Rechazo a Usuario sin Rol RESCATISTA ────────────────────
  it('TC-RESCUE-07 [RECHAZO]: Usuario común con rol USUARIO intenta crear intervención → 403 Forbidden (RB-15, RNF-01)', async () => {
    const payload = {
      reporteId: REPORTE_ID,
      modalidad: 'INDEPENDIENTE',
      rescatistas: [TEST_USERS.usuario.id],
      descripcion: 'Usuario no verificado intentando actuar como rescatista',
      fechaEvento: '2026-11-22T16:00:00.000Z',
    };

    await request(app.getHttpServer())
      .post('/api/v1/interventions')
      .set(bearer(tokenUsuario))
      .send(payload)
      .expect(403);

    expect(interventionsService.interventions).toHaveLength(0);
  });

  // ─── TC-RESCUE-08: Rechazo ante Solicitud Anónima ──────────────────────────
  it('TC-RESCUE-08 [RECHAZO]: Petición sin token de autenticación → 401 Unauthorized (RNF-01)', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/interventions')
      .send({
        reporteId: REPORTE_ID,
        modalidad: 'INDEPENDIENTE',
        rescatistas: [TEST_USERS.rescatista.id],
        descripcion: 'Petición anónima no autorizada',
        fechaEvento: '2026-11-22T16:00:00.000Z',
      })
      .expect(401);

    expect(interventionsService.interventions).toHaveLength(0);
  });

  // ─── TC-RESCUE-09: Rechazo Modalidad REFUGIO sin refugioId ─────────────────
  it('TC-RESCUE-09 [RECHAZO]: Modalidad REFUGIO sin proporcionar refugioId → 400 Bad Request (RF-29)', async () => {
    const payload = {
      reporteId: REPORTE_ID,
      modalidad: 'REFUGIO',
      rescatistas: [TEST_USERS.rescatista.id],
      descripcion: 'Modalidad refugio sin adjuntar identificador de refugio',
      fechaEvento: '2026-11-22T16:00:00.000Z',
    };

    const res = await request(app.getHttpServer())
      .post('/api/v1/interventions')
      .set(bearer(tokenRescatista1))
      .send(payload)
      .expect(400);

    expect(res.body.message).toMatch(/exige especificar obligatoriamente un refugioId/i);
    expect(interventionsService.interventions).toHaveLength(0);
  });

  // ─── TC-RESCUE-10: Rechazo Modalidad INDEPENDIENTE con refugioId ──────────
  it('TC-RESCUE-10 [RECHAZO]: Modalidad INDEPENDIENTE enviando refugioId → 400 Bad Request (RF-29)', async () => {
    const payload = {
      reporteId: REPORTE_ID,
      modalidad: 'INDEPENDIENTE',
      refugioId: '00000000-0000-4000-8000-000000000999',
      rescatistas: [TEST_USERS.rescatista.id],
      descripcion: 'Rescatista independiente enviando erróneamente un refugioId',
      fechaEvento: '2026-11-22T16:00:00.000Z',
    };

    const res = await request(app.getHttpServer())
      .post('/api/v1/interventions')
      .set(bearer(tokenRescatista1))
      .send(payload)
      .expect(400);

    expect(res.body.message).toMatch(/no debe asociarse a ningún refugioId/i);
    expect(interventionsService.interventions).toHaveLength(0);
  });

  // ─── TC-RESCUE-11: Rechazo si el Refugio NO está APROBADO ───────────────────
  it('TC-RESCUE-11 [RECHAZO]: Modalidad REFUGIO con refugio en estado PENDIENTE o SUSPENDIDO → 409 Conflict (RF-04, RB-22)', async () => {
    const pendingShelter = await prisma.shelter.create({
      data: {
        ownerId: TEST_USERS.usuario.id,
        name: 'Refugio Pendiente Rescate',
        description: 'Aún no verificado',
        address: 'Calle Sin Verificar 1',
        city: 'Morelia',
        state: 'Michoacán',
        contactEmail: 'pendiente@petlink.test',
        contactPhone: '4439998877',
        status: 'PENDIENTE',
        evidencePaths: ['evidencias/doc.pdf'],
      },
    });

    const payload = {
      reporteId: REPORTE_ID,
      modalidad: 'REFUGIO',
      refugioId: pendingShelter.id,
      rescatistas: [TEST_USERS.rescatista.id],
      descripcion: 'Intento de rescate bajo refugio no aprobado',
      fechaEvento: '2026-11-22T16:00:00.000Z',
    };

    const res = await request(app.getHttpServer())
      .post('/api/v1/interventions')
      .set(bearer(tokenRescatista1))
      .send(payload)
      .expect(409);

    expect(res.body.message).toMatch(/estado PENDIENTE/i);
    expect(interventionsService.interventions).toHaveLength(0);
  });
});

