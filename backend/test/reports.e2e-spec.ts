import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as request from 'supertest';
import { ReportsController } from '../src/reports/reports.controller';
import { ReportsService } from '../src/reports/reports.service';
import { JwtAuthGuard } from '../src/reports/guards/jwt-auth.guard';
import { generateValidToken } from './helpers/jwt-test.helper';
import { TipoReporte } from '../src/reports/enums/report-type.enum';
import { EstadoCaso } from '../src/reports/enums/case-status.enum';
import { EstadoPublicacion } from '../src/reports/enums/publication-status.enum';

describe('Reports API (Integration Tests) [TAREA-S2-06, S2-07, S2-08]', () => {
  let app: INestApplication;

  const mockCreatedReport = {
    _id: 'report-integration-123',
    usuarioId: 'usr-123e4567-e89b-12d3-a456-426614174000',
    tipoReporte: TipoReporte.PERDIDA,
    mascota: {
      nombre: 'Bobby',
      especie: 'Canino',
      raza: 'Pug',
      fotos: [],
    },
    fechaEvento: new Date('2026-11-10T12:00:00.000Z'),
    ubicacion: {
      type: 'Point',
      coordinates: [-103.3496, 20.6597],
    },
    estadoCaso: EstadoCaso.PERDIDA,
    estadoPublicacion: EstadoPublicacion.ACTIVO,
    creadoEn: new Date('2026-11-15T10:00:00.000Z'),
    actualizadoEn: new Date('2026-11-15T10:00:00.000Z'),
    versionEsquema: 1,
  };

  const mockReportsService = {
    create: jest.fn().mockImplementation((dto, userId) => {
      return Promise.resolve({
        ...mockCreatedReport,
        ...dto,
        usuarioId: userId,
        creadoEn: new Date(),
        actualizadoEn: new Date(),
      });
    }),
    findAll: jest.fn().mockImplementation((query) => {
      return Promise.resolve({
        data: [mockCreatedReport],
        meta: {
          total: 1,
          page: query.page || 1,
          limit: query.limit || 10,
          totalPages: 1,
          hasNextPage: false,
          hasPrevPage: false,
        },
      });
    }),
  };

  const mockConfigService = {
    get: jest.fn().mockImplementation((key: string) => {
      if (key === 'JWT_SECRET') return 'petlink-test-secret-key-32chars!!';
      return null;
    }),
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      controllers: [ReportsController],
      providers: [
        {
          provide: ReportsService,
          useValue: mockReportsService,
        },
        {
          provide: ConfigService,
          useValue: mockConfigService,
        },
        JwtAuthGuard,
      ],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
        forbidNonWhitelisted: false,
      }),
    );
    await app.init();
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  describe('POST /api/v1/reports [TAREA-S2-06, S2-08]', () => {
    const validBody = {
      tipoReporte: 'PERDIDA',
      mascota: {
        nombre: 'Bobby',
        especie: 'Canino',
        raza: 'Pug',
        fotos: [],
      },
      fechaEvento: '2026-11-10T12:00:00.000Z',
      ubicacion: {
        type: 'Point',
        coordinates: [-103.3496, 20.6597],
      },
    };

    it('debe rechazar con 401 si no se envía token JWT', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/reports')
        .send(validBody)
        .expect(401);
    });

    it('debe crear el reporte con 201 Created cuando se provee JWT válido', async () => {
      const validToken = generateValidToken(
        'usr-123e4567-e89b-12d3-a456-426614174000',
        'USUARIO',
      );

      const response = await request(app.getHttpServer())
        .post('/api/v1/reports')
        .set('Authorization', `Bearer ${validToken}`)
        .send(validBody)
        .expect(201);

      expect(response.body).toBeDefined();
      expect(response.body.usuarioId).toBe(
        'usr-123e4567-e89b-12d3-a456-426614174000',
      );
      expect(mockReportsService.create).toHaveBeenCalled();
    });

    it('debe ignorar campos usuarioId y creadoEn enviados en el body (inmutabilidad RB-07, RF-24)', async () => {
      const validToken = generateValidToken(
        'usr-123e4567-e89b-12d3-a456-426614174000',
        'USUARIO',
      );

      const maliciousBody = {
        ...validBody,
        usuarioId: 'hacker-impostor-id',
        creadoEn: '1999-01-01T00:00:00.000Z',
      };

      const response = await request(app.getHttpServer())
        .post('/api/v1/reports')
        .set('Authorization', `Bearer ${validToken}`)
        .send(maliciousBody)
        .expect(201);

      // Debe asignar el id proveniente del token, no del body malicioso
      expect(response.body.usuarioId).toBe(
        'usr-123e4567-e89b-12d3-a456-426614174000',
      );
    });

    it('debe rechazar con 400 Bad Request si faltan campos obligatorios', async () => {
      const validToken = generateValidToken('usr-test', 'USUARIO');

      const invalidBody = {
        tipoReporte: 'PERDIDA',
        // mascota omitida
      };

      await request(app.getHttpServer())
        .post('/api/v1/reports')
        .set('Authorization', `Bearer ${validToken}`)
        .send(invalidBody)
        .expect(400);
    });
  });

  describe('GET /api/v1/reports [TAREA-S2-07]', () => {
    it('debe permitir consultar reportes sin autenticación con 200 OK', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/reports')
        .expect(200);

      expect(response.body).toHaveProperty('data');
      expect(response.body).toHaveProperty('meta');
      expect(response.body.meta.total).toBe(1);
    });

    it('debe soportar filtros por query params (tipo, especie, texto, page, limit)', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/reports?tipo=lost&especie=Canino&texto=Bobby&page=1&limit=5')
        .expect(200);

      expect(mockReportsService.findAll).toHaveBeenCalledWith(
        expect.objectContaining({
          tipo: 'lost',
          especie: 'Canino',
          texto: 'Bobby',
          page: 1,
          limit: 5,
        }),
      );
    });
  });
});
