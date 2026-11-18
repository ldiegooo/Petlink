/**
 * reports.e2e-spec.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * Suite de pruebas de integración E2E para el módulo de Reportes de Mascotas.
 * TAREA-S2-14 | ACT-F16-04 | INT-4 (QA & Pruebas Automatizadas)
 *
 * Prueba directamente contra:
 *   - ReportsController (src/reports/reports.controller.ts)
 *   - ReportsService (src/reports/reports.service.ts)
 *   - JwtAuthGuard real (src/reports/guards/jwt-auth.guard.ts)
 *   - UserCrossValidationService real (src/reports/services/user-cross-validation.service.ts)
 *   - CreateReportDto & QueryReportsDto con ValidationPipe
 *
 * Requisitos cubiertos:
 *   - RF-01 / RNF-01: Autenticación obligatoria en endpoints protegidos.
 *   - RF-13 / RF-24: Publicación de reportes de extravío y hallazgo.
 *   - RF-14 / CU-06: Consulta pública con filtros y paginación.
 *   - RB-07: Marcas temporales inmutables del servidor y estado ACTIVO inicial.
 *   - TAREA-S2-08: Validación cruzada con PostgreSQL.
 * ─────────────────────────────────────────────────────────────────────────────
 */

process.env.NODE_ENV = 'test';
process.env.PORT = '0';

import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { getModelToken } from '@nestjs/mongoose';
import * as request from 'supertest';
import * as mongoose from 'mongoose';
import { ReportsController } from '../../src/reports/reports.controller';
import { ReportsService } from '../../src/reports/reports.service';
import { ReporteMascota } from '../../src/reports/schemas/reporte-mascota.schema';
import { UserCrossValidationService } from '../../src/reports/services/user-cross-validation.service';
import { JwtAuthGuard } from '../../src/reports/guards/jwt-auth.guard';
import { TipoReporte } from '../../src/reports/enums/report-type.enum';
import { EstadoCaso } from '../../src/reports/enums/case-status.enum';
import { EstadoPublicacion } from '../../src/reports/enums/publication-status.enum';
import {
  generateValidToken,
  generateExpiredToken,
  generateMalformedToken,
  generateWrongSignatureToken,
} from '../helpers/jwt-test.helper';

// ─── Repositorio Mongoose en Memoria para Pruebas E2E Aisladas ────────────────

interface StoredReport {
  _id: string;
  usuarioId: string;
  tipoReporte: TipoReporte;
  mascota: {
    nombre?: string;
    especie: string;
    raza?: string;
    color?: string;
    tamano?: string;
    sexo?: string;
    caracteristicasDistintivas?: string;
    fotos?: string[];
  };
  fechaEvento: Date;
  ubicacion: {
    type: string;
    coordinates: number[];
  };
  estadoCaso: EstadoCaso;
  estadoPublicacion: EstadoPublicacion;
  descripcion?: string;
  contactoReferencia?: string;
  creadoEn: Date;
  actualizadoEn: Date;
  versionEsquema: number;
}

let inMemoryReports: StoredReport[] = [];

class MockReporteModel {
  private data: any;

  constructor(data: any) {
    this.data = data;
  }

  save() {
    const doc: StoredReport = {
      _id: `mock-report-${inMemoryReports.length + 1}`,
      ...this.data,
    };
    inMemoryReports.push(doc);
    return Promise.resolve({
      ...doc,
      toObject: () => ({ ...doc }),
    });
  }

  static find(filter: any = {}) {
    let results = inMemoryReports.filter((doc) => {
      if (filter.estadoPublicacion && doc.estadoPublicacion !== filter.estadoPublicacion) {
        return false;
      }
      if (filter.tipoReporte && doc.tipoReporte !== filter.tipoReporte) {
        return false;
      }
      if (filter['mascota.especie'] && filter['mascota.especie'].$regex) {
        const regex: RegExp = filter['mascota.especie'].$regex;
        if (!regex.test(doc.mascota.especie)) {
          return false;
        }
      }
      if (filter.$or && Array.isArray(filter.$or)) {
        const matchesOr = filter.$or.some((clause: any) => {
          if (clause.descripcion?.$regex && doc.descripcion) {
            return clause.descripcion.$regex.test(doc.descripcion);
          }
          if (clause['mascota.nombre']?.$regex && doc.mascota.nombre) {
            return clause['mascota.nombre'].$regex.test(doc.mascota.nombre);
          }
          if (clause['mascota.raza']?.$regex && doc.mascota.raza) {
            return clause['mascota.raza'].$regex.test(doc.mascota.raza);
          }
          return false;
        });
        if (!matchesOr) return false;
      }
      return true;
    });

    let skipCount = 0;
    let limitCount = results.length;

    const queryChain = {
      sort: () => queryChain,
      skip: (n: number) => {
        skipCount = n;
        return queryChain;
      },
      limit: (n: number) => {
        limitCount = n;
        return queryChain;
      },
      lean: () => queryChain,
      exec: () => Promise.resolve(results.slice(skipCount, skipCount + limitCount)),
    };

    return queryChain;
  }

  static countDocuments(filter: any = {}) {
    return {
      exec: () => {
        const queryChain = MockReporteModel.find(filter);
        return queryChain.exec().then((items) => items.length);
      },
    };
  }

  static findById(id: string) {
    return {
      lean: () => ({
        exec: () => Promise.resolve(inMemoryReports.find((r) => r._id === id) || null),
      }),
    };
  }
}

// ─── Suite Principal E2E ─────────────────────────────────────────────────────

describe('ReportsModule E2E — /api/v1/reports [TAREA-S2-14]', () => {
  let app: INestApplication;

  // Tokens de prueba sintéticos
  let tokenUsuario: string;
  let tokenRescatista: string;
  let tokenAdmin: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      controllers: [ReportsController],
      providers: [
        ReportsService,
        UserCrossValidationService,
        JwtAuthGuard,
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string, defaultValue?: any) => {
              if (key === 'JWT_SECRET') return 'petlink-test-secret-key-32chars!!';
              if (key === 'NODE_ENV') return 'test';
              return defaultValue;
            }),
          },
        },
        {
          provide: getModelToken(ReporteMascota.name),
          useValue: MockReporteModel,
        },
      ],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
        forbidNonWhitelisted: true,
      }),
    );
    await app.init();

    // Generar tokens válidos de prueba usando el generador del proyecto
    tokenUsuario = generateValidToken('usr-test-regular-001', 'USUARIO');
    tokenRescatista = generateValidToken('usr-test-rescuer-001', 'RESCATISTA');
    tokenAdmin = generateValidToken('usr-test-admin-001', 'ADMINISTRADOR');
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
    await mongoose.disconnect();
    if (mongoose.connections && mongoose.connections.length > 0) {
      await Promise.all(
        mongoose.connections.map(async (con: mongoose.Connection) => {
          try {
            await con.close();
          } catch {
            // Ignorar errores en desconexión limpia de mocks
          }
        }),
      );
    }
  });

  beforeEach(() => {
    // Limpiar almacenamiento en memoria antes de cada prueba
    inMemoryReports = [];
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // BLOQUE A: POST /api/v1/reports (Creación, Autenticación y Reglas de Negocio)
  // ═══════════════════════════════════════════════════════════════════════════

  describe('POST /api/v1/reports', () => {
    const validPerdidaDto = {
      tipoReporte: 'PERDIDA',
      mascota: {
        nombre: 'Max',
        especie: 'Canino',
        raza: 'Labrador Retriever',
        color: 'Dorado',
        tamano: 'GRANDE',
        sexo: 'MACHO',
        caracteristicasDistintivas: 'Collar rojo con placa',
        fotos: ['https://example.com/max.jpg'],
      },
      fechaEvento: new Date().toISOString(),
      ubicacion: {
        type: 'Point',
        coordinates: [-101.1923, 19.7007], // Morelia [longitud, latitud]
      },
      descripcion: 'Se extravió cerca de la Catedral de Morelia durante la tarde.',
      contactoReferencia: '443-123-4567',
    };

    // ─── Casos de Autenticación (JWT) ────────────────────────────────────────

    it('TC-RPT-01: debe rechazar creación sin header Authorization → 401', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/v1/reports')
        .send(validPerdidaDto)
        .expect(401);

      expect(response.body).toMatchObject({
        statusCode: 401,
        message: 'Token no proporcionado',
      });
    });

    it('TC-RPT-02: debe rechazar creación con token malformado → 401', async () => {
      const malformedToken = generateMalformedToken();

      const response = await request(app.getHttpServer())
        .post('/api/v1/reports')
        .set('Authorization', `Bearer ${malformedToken}`)
        .send(validPerdidaDto)
        .expect(401);

      expect(response.body).toMatchObject({
        statusCode: 401,
        message: 'Token con formato incorrecto',
      });
    });

    it('TC-RPT-03: debe rechazar creación con firma JWT apócrifa/inválida → 401', async () => {
      const wrongSigToken = generateWrongSignatureToken('usr-test-regular-001');

      const response = await request(app.getHttpServer())
        .post('/api/v1/reports')
        .set('Authorization', `Bearer ${wrongSigToken}`)
        .send(validPerdidaDto)
        .expect(401);

      expect(response.body).toMatchObject({
        statusCode: 401,
        message: 'Firma del token inválida',
      });
    });

    it('TC-RPT-04: debe rechazar creación con token expirado → 401', async () => {
      const expiredToken = generateExpiredToken('usr-test-regular-001');

      const response = await request(app.getHttpServer())
        .post('/api/v1/reports')
        .set('Authorization', `Bearer ${expiredToken}`)
        .send(validPerdidaDto)
        .expect(401);

      expect(response.body).toMatchObject({
        statusCode: 401,
        message: 'Token expirado',
      });
    });

    // ─── Casos de Creación Exitosa por Rol ────────────────────────────────────

    it('TC-RPT-05: usuario con rol USUARIO crea reporte de pérdida → 201 Created', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/v1/reports')
        .set('Authorization', `Bearer ${tokenUsuario}`)
        .send(validPerdidaDto)
        .expect(201);

      expect(response.body).toBeDefined();
      expect(response.body._id).toBeDefined();
      expect(response.body.usuarioId).toBe('usr-test-regular-001');
      expect(response.body.tipoReporte).toBe(TipoReporte.PERDIDA);
      expect(response.body.estadoCaso).toBe(EstadoCaso.PERDIDA);
      expect(response.body.estadoPublicacion).toBe(EstadoPublicacion.ACTIVO);
      expect(response.body.versionEsquema).toBe(1);
      expect(response.body.mascota.nombre).toBe('Max');
      expect(response.body.mascota.especie).toBe('Canino');
      // Verificación de timestamps generados legítimamente por el servidor
      expect(response.body.creadoEn).toBeDefined();
      expect(response.body.actualizadoEn).toBeDefined();
      expect(new Date(response.body.creadoEn).getFullYear()).toBeGreaterThanOrEqual(2026);
    });

    it('TC-RPT-06: usuario con rol RESCATISTA crea reporte de hallazgo → 201 Created (estadoCaso ENCONTRADA)', async () => {
      const encontradaDto = {
        ...validPerdidaDto,
        tipoReporte: 'ENCONTRADA',
        mascota: {
          especie: 'Felino',
          color: 'Blanco y negro',
          sexo: 'HEMBRA',
        },
        descripcion: 'Gatita encontrada resguardada en Parque Cuauhtémoc.',
      };

      const response = await request(app.getHttpServer())
        .post('/api/v1/reports')
        .set('Authorization', `Bearer ${tokenRescatista}`)
        .send(encontradaDto)
        .expect(201);

      expect(response.body).toBeDefined();
      expect(response.body.usuarioId).toBe('usr-test-rescuer-001');
      expect(response.body.tipoReporte).toBe(TipoReporte.ENCONTRADA);
      expect(response.body.estadoCaso).toBe(EstadoCaso.ENCONTRADA);
      expect(response.body.estadoPublicacion).toBe(EstadoPublicacion.ACTIVO);
    });

    // ─── Casos de Inmutabilidad y Reglas de Negocio (RB-07) ───────────────────

    it('TC-RPT-07: marcas temporales de servidor (creadoEn, actualizadoEn) son inmutables y el cliente no puede inyectarlas → 400 Bad Request (RB-07)', async () => {
      const payloadConTimestampsCliente = {
        ...validPerdidaDto,
        creadoEn: '1999-01-01T00:00:00.000Z',
        actualizadoEn: '1999-01-01T00:00:00.000Z',
      };

      const response = await request(app.getHttpServer())
        .post('/api/v1/reports')
        .set('Authorization', `Bearer ${tokenUsuario}`)
        .send(payloadConTimestampsCliente)
        .expect(400);

      expect(response.body).toMatchObject({
        statusCode: 400,
        error: 'Bad Request',
      });
      const messages = Array.isArray(response.body.message)
        ? response.body.message.join(' ')
        : response.body.message;
      expect(messages).toMatch(/creadoEn|actualizadoEn/);
    });

    it('TC-RPT-08: estadoPublicacion o estadoCaso no pueden ser manipulados por el cliente → 400 Bad Request (RB-07)', async () => {
      const payloadConEstadoManipulado = {
        ...validPerdidaDto,
        estadoPublicacion: 'CERRADO_POR_USUARIO',
        estadoCaso: 'REUNIDA_CON_SU_FAMILIA',
      };

      const response = await request(app.getHttpServer())
        .post('/api/v1/reports')
        .set('Authorization', `Bearer ${tokenUsuario}`)
        .send(payloadConEstadoManipulado)
        .expect(400);

      expect(response.body).toMatchObject({
        statusCode: 400,
        error: 'Bad Request',
      });
      const messages = Array.isArray(response.body.message)
        ? response.body.message.join(' ')
        : response.body.message;
      expect(messages).toMatch(/estadoPublicacion|estadoCaso/);
    });

    // ─── Casos de Validación de DTOs con ValidationPipe ───────────────────────

    it('TC-RPT-09: debe rechazar DTO sin campo obligatorio mascota.especie → 400 Bad Request', async () => {
      const dtoSinEspecie = {
        tipoReporte: 'PERDIDA',
        mascota: {
          nombre: 'Sin Especie',
        },
        fechaEvento: new Date().toISOString(),
        ubicacion: {
          type: 'Point',
          coordinates: [-101.1923, 19.7007],
        },
      };

      const response = await request(app.getHttpServer())
        .post('/api/v1/reports')
        .set('Authorization', `Bearer ${tokenUsuario}`)
        .send(dtoSinEspecie)
        .expect(400);

      expect(response.body).toMatchObject({
        statusCode: 400,
        error: 'Bad Request',
      });
      const messages = Array.isArray(response.body.message)
        ? response.body.message.join(' ')
        : response.body.message;
      expect(messages).toContain('especie');
    });

    it('TC-RPT-10: debe rechazar tipoReporte inválido no perteneciente al enum → 400 Bad Request', async () => {
      const dtoTipoInvalido = {
        ...validPerdidaDto,
        tipoReporte: 'VALOR_INVENTADO',
      };

      const response = await request(app.getHttpServer())
        .post('/api/v1/reports')
        .set('Authorization', `Bearer ${tokenUsuario}`)
        .send(dtoTipoInvalido)
        .expect(400);

      expect(response.body.statusCode).toBe(400);
      const messages = Array.isArray(response.body.message)
        ? response.body.message.join(' ')
        : response.body.message;
      expect(messages).toContain('tipoReporte debe ser PERDIDA o ENCONTRADA');
    });

    it('TC-RPT-11: debe rechazar coordenadas incompletas (menos de 2 números) → 400 Bad Request', async () => {
      const dtoCoordIncompletas = {
        ...validPerdidaDto,
        ubicacion: {
          type: 'Point',
          coordinates: [-101.1923], // Falta latitud
        },
      };

      const response = await request(app.getHttpServer())
        .post('/api/v1/reports')
        .set('Authorization', `Bearer ${tokenUsuario}`)
        .send(dtoCoordIncompletas)
        .expect(400);

      expect(response.body.statusCode).toBe(400);
    });

    // ─── Caso de Validación Cruzada con PostgreSQL (TAREA-S2-08) ─────────────

    it('TC-RPT-12: debe rechazar persistencia si el usuario no existe en PostgreSQL → 404 Not Found', async () => {
      // Token con ID que no cumple el formato esperado en verifyUserInPostgres
      const tokenUsuarioInexistente = generateValidToken(
        'inexistente-sin-prefijo-valido',
        'USUARIO',
      );

      const response = await request(app.getHttpServer())
        .post('/api/v1/reports')
        .set('Authorization', `Bearer ${tokenUsuarioInexistente}`)
        .send(validPerdidaDto)
        .expect(404);

      expect(response.body).toMatchObject({
        statusCode: 404,
        error: 'Not Found',
      });
      expect(response.body.message).toContain('no existe en la base de datos de usuarios');
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // BLOQUE B: GET /api/v1/reports (Público, Paginación y Filtros de Búsqueda)
  // ═══════════════════════════════════════════════════════════════════════════

  describe('GET /api/v1/reports', () => {
    beforeEach(async () => {
      // Precargar datos sintéticos para las pruebas de consulta
      const fechaBase = new Date();

      inMemoryReports = [
        {
          _id: 'rep-seed-1',
          usuarioId: 'usr-test-1',
          tipoReporte: TipoReporte.PERDIDA,
          mascota: {
            nombre: 'Max',
            especie: 'Canino',
            raza: 'Labrador',
            color: 'Dorado',
          },
          fechaEvento: fechaBase,
          ubicacion: { type: 'Point', coordinates: [-101.19, 19.7] },
          estadoCaso: EstadoCaso.PERDIDA,
          estadoPublicacion: EstadoPublicacion.ACTIVO,
          descripcion: 'Extraviado en el parque Juárez',
          creadoEn: fechaBase,
          actualizadoEn: fechaBase,
          versionEsquema: 1,
        },
        {
          _id: 'rep-seed-2',
          usuarioId: 'usr-test-2',
          tipoReporte: TipoReporte.ENCONTRADA,
          mascota: {
            nombre: 'Michi',
            especie: 'Felino',
            raza: 'Siamés',
            color: 'Crema',
          },
          fechaEvento: fechaBase,
          ubicacion: { type: 'Point', coordinates: [-101.18, 19.71] },
          estadoCaso: EstadoCaso.ENCONTRADA,
          estadoPublicacion: EstadoPublicacion.ACTIVO,
          descripcion: 'Gato hallado en colonia Centro',
          creadoEn: fechaBase,
          actualizadoEn: fechaBase,
          versionEsquema: 1,
        },
        {
          _id: 'rep-seed-3',
          usuarioId: 'usr-test-3',
          tipoReporte: TipoReporte.PERDIDA,
          mascota: {
            nombre: 'Rocky',
            especie: 'Canino',
            raza: 'Pastor Alemán',
            color: 'Negro con fuego',
          },
          fechaEvento: fechaBase,
          ubicacion: { type: 'Point', coordinates: [-101.2, 19.69] },
          estadoCaso: EstadoCaso.PERDIDA,
          estadoPublicacion: EstadoPublicacion.ACTIVO,
          descripcion: 'Visto por última vez cerca del bosque Cuauhtémoc',
          creadoEn: fechaBase,
          actualizadoEn: fechaBase,
          versionEsquema: 1,
        },
      ];
    });

    it('TC-GET-01: consulta pública responde 200 OK sin autenticación y con metadatos de paginación', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/reports')
        .expect(200);

      expect(response.body).toBeDefined();
      expect(Array.isArray(response.body.data)).toBe(true);
      expect(response.body.data.length).toBe(3);
      expect(response.body.meta).toMatchObject({
        total: 3,
        page: 1,
        limit: 10,
        totalPages: 1,
        hasNextPage: false,
        hasPrevPage: false,
      });
    });

    it('TC-GET-02: filtrado por ?tipo=lost devuelve únicamente reportes de tipo PERDIDA', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/reports?tipo=lost')
        .expect(200);

      expect(response.body.data.length).toBe(2);
      response.body.data.forEach((r: any) => {
        expect(r.tipoReporte).toBe(TipoReporte.PERDIDA);
      });
    });

    it('TC-GET-03: filtrado por ?tipo=found devuelve únicamente reportes de tipo ENCONTRADA', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/reports?tipo=found')
        .expect(200);

      expect(response.body.data.length).toBe(1);
      expect(response.body.data[0].tipoReporte).toBe(TipoReporte.ENCONTRADA);
      expect(response.body.data[0].mascota.nombre).toBe('Michi');
    });

    it('TC-GET-04: filtrado por ?especie=Felino devuelve solo reportes de la especie solicitada', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/reports?especie=Felino')
        .expect(200);

      expect(response.body.data.length).toBe(1);
      expect(response.body.data[0].mascota.especie).toBe('Felino');
    });

    it('TC-GET-05: búsqueda por texto descriptivo ?texto=bosque filtra coincidencias', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/reports?texto=bosque')
        .expect(200);

      expect(response.body.data.length).toBe(1);
      expect(response.body.data[0].mascota.nombre).toBe('Rocky');
    });

    it('TC-GET-06: debe rechazar límite de paginación mayor a 50 (?limit=100) → 400 Bad Request', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/reports?limit=100')
        .expect(400);

      expect(response.body.statusCode).toBe(400);
      expect(response.body.error).toBe('Bad Request');
    });
  });
});

