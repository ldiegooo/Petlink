import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { getModelToken } from '@nestjs/mongoose';
import {
  BadRequestException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { Types } from 'mongoose';
import { SightingsService } from './sightings.service';
import { Avistamiento } from './schemas/avistamiento.schema';
import { ReporteMascota } from '../reports/schemas/reporte-mascota.schema';
import { UserCrossValidationService } from '../reports/services/user-cross-validation.service';
import { EstadoPublicacion } from '../reports/enums/publication-status.enum';
import { EstadoRevisionAvistamiento } from './enums/review-status.enum';
import { CreateSightingDto } from './dto/create-sighting.dto';

describe('SightingsService (Unit Tests) [TAREA-S3-05, TAREA-S3-06]', () => {
  let service: SightingsService;

  const validReportId = new Types.ObjectId().toHexString();
  const validSightingId = new Types.ObjectId().toHexString();

  class MockSightingModel {
    constructor(private data: Record<string, any>) {}
    save = jest.fn().mockImplementation(() =>
      Promise.resolve({
        _id: validSightingId,
        ...this.data,
        toObject: () => ({ _id: validSightingId, ...this.data }),
      }),
    );

    static find = jest.fn().mockReturnThis();
    static sort = jest.fn().mockReturnThis();
    static lean = jest.fn().mockReturnThis();
    static exec = jest.fn();
    static findByIdAndUpdate = jest.fn();
  }

  const mockReporteModel = {
    find: jest.fn(),
    findById: jest.fn(),
    findByIdAndUpdate: jest.fn(),
    updateOne: jest.fn(),
  };

  const mockUserValidationService = {
    validateUserExists: jest.fn(),
  };

  const TEST_SUPABASE_URL = 'https://testproject.supabase.co';
  const VALID_SUPABASE_PHOTO_URL = `${TEST_SUPABASE_URL}/storage/v1/object/public/reportes-mascotas/11111111-1111-4111-8111-111111111111/22222222-2222-4222-8222-222222222222.jpg`;

  const mockConfigService = {
    get: jest.fn((key: string) => {
      if (key === 'SUPABASE_URL') return TEST_SUPABASE_URL;
      return undefined;
    }),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SightingsService,
        {
          provide: getModelToken(Avistamiento.name),
          useValue: MockSightingModel,
        },
        {
          provide: getModelToken(ReporteMascota.name),
          useValue: mockReporteModel,
        },
        {
          provide: UserCrossValidationService,
          useValue: mockUserValidationService,
        },
        {
          provide: ConfigService,
          useValue: mockConfigService,
        },
      ],
    }).compile();

    service = module.get<SightingsService>(SightingsService);
    jest.clearAllMocks();
  });

  const validDto: CreateSightingDto = {
    reporteId: validReportId,
    observacion: 'Visto cerca del Parque Cuauhtémoc caminando hacia el sur.',
    caracteristicasObservadas: 'Trae collar rojo gastado',
    ubicacion: {
      type: 'Point',
      coordinates: [-101.1949825, 19.7059504],
    },
    eventDate: '2026-11-23T18:00:00.000Z',
    evidencia: ['https://example.com/evidencia1.jpg'],
  };

  describe('TAREA-S3-05: create() & findByReportId()', () => {
    it('debe crear un avistamiento en reporte ACTIVO con capturedAt/creadoEn de servidor y anonimizar respuesta', async () => {
      mockUserValidationService.validateUserExists.mockResolvedValue(true);
      mockReporteModel.findById.mockReturnValue({
        lean: () => ({
          exec: jest.fn().mockResolvedValue({
            _id: validReportId,
            estadoPublicacion: EstadoPublicacion.ACTIVO,
          }),
        }),
      });

      const result = await service.create(validDto, 'usr-supabase-123');

      expect(result).toBeDefined();
      expect(result.estadoRevision).toBe(EstadoRevisionAvistamiento.PENDIENTE);
      expect(result.capturedAt).toBeInstanceOf(Date);
      expect(result.creadoEn).toBeInstanceOf(Date);
      // Anonimización estricta y protección de evidencia mientras está PENDIENTE (RB-10, RNF-11)
      expect((result as Record<string, unknown>).usuarioId).toBeUndefined();
      expect(result.evidencia).toEqual([]);
      // Ubicación aproximada (2 decimales)
      expect(result.ubicacionAproximada.coordinates).toEqual([-101.19, 19.71]);
    });

    it('debe rechazar si el reporte no está ACTIVO (400 BadRequestException)', async () => {
      mockUserValidationService.validateUserExists.mockResolvedValue(true);
      mockReporteModel.findById.mockReturnValue({
        lean: () => ({
          exec: jest.fn().mockResolvedValue({
            _id: validReportId,
            estadoPublicacion: EstadoPublicacion.CERRADO_POR_USUARIO,
          }),
        }),
      });

      await expect(service.create(validDto, 'usr-supabase-123')).rejects.toThrow(
        BadRequestException,
      );
    });

    it('debe rechazar si el reporte no existe (404 NotFoundException)', async () => {
      mockUserValidationService.validateUserExists.mockResolvedValue(true);
      mockReporteModel.findById.mockReturnValue({
        lean: () => ({
          exec: jest.fn().mockResolvedValue(null),
        }),
      });

      await expect(service.create(validDto, 'usr-supabase-123')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('debe rechazar si el usuario no existe en PostgreSQL (404 NotFoundException)', async () => {
      mockUserValidationService.validateUserExists.mockResolvedValue(false);

      await expect(service.create(validDto, 'usr-inexistente')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('debe rechazar si no se provee usuarioId (401 UnauthorizedException)', async () => {
      await expect(service.create(validDto, '')).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('findByReportId() debe devolver evidencia para VALIDADO y ocultar evidencia (evidencia: []) para PENDIENTE y DESCARTADO, sin usuarioId ni revisadoPor', async () => {
      (MockSightingModel.exec as jest.Mock).mockResolvedValue([
        {
          _id: validSightingId,
          reporteId: new Types.ObjectId(validReportId),
          usuarioId: 'secreto-informante-id',
          revisadoPor: 'secreto-admin-id',
          observacion: 'Visto en plaza (validado)',
          ubicacion: { type: 'Point', coordinates: [-101.1949, 19.7059] },
          eventDate: new Date(),
          capturedAt: new Date(),
          evidencia: [VALID_SUPABASE_PHOTO_URL],
          estadoRevision: EstadoRevisionAvistamiento.VALIDADO,
          creadoEn: new Date(),
        },
        {
          _id: new Types.ObjectId().toHexString(),
          reporteId: new Types.ObjectId(validReportId),
          usuarioId: 'secreto-informante-2',
          revisadoPor: null,
          observacion: 'Visto en parque (pendiente)',
          ubicacion: { type: 'Point', coordinates: [-101.1949, 19.7059] },
          eventDate: new Date(),
          capturedAt: new Date(),
          evidencia: [VALID_SUPABASE_PHOTO_URL],
          estadoRevision: EstadoRevisionAvistamiento.PENDIENTE,
          creadoEn: new Date(),
        },
        {
          _id: new Types.ObjectId().toHexString(),
          reporteId: new Types.ObjectId(validReportId),
          usuarioId: 'secreto-informante-3',
          revisadoPor: 'secreto-admin-id',
          observacion: 'Avistamiento descartado',
          ubicacion: { type: 'Point', coordinates: [-101.1949, 19.7059] },
          eventDate: new Date(),
          capturedAt: new Date(),
          evidencia: [VALID_SUPABASE_PHOTO_URL],
          estadoRevision: EstadoRevisionAvistamiento.DESCARTADO,
          creadoEn: new Date(),
        },
      ]);

      const response = await service.findByReportId(validReportId);

      expect(response.meta.total).toBe(3);
      expect(response.data).toHaveLength(3);
      // 1) VALIDADO conserva su evidencia pública
      expect(response.data[0].evidencia).toEqual([VALID_SUPABASE_PHOTO_URL]);
      expect((response.data[0] as Record<string, unknown>).usuarioId).toBeUndefined();
      expect((response.data[0] as Record<string, unknown>).revisadoPor).toBeUndefined();
      expect(response.data[0].ubicacionAproximada.coordinates).toEqual([-101.19, 19.71]);
      // 2) PENDIENTE y DESCARTADO jamás exponen evidencia públicamente
      expect(response.data[1].evidencia).toEqual([]);
      expect(response.data[2].evidencia).toEqual([]);
    });
  });

  describe('TAREA-S3-06: review()', () => {
    it('debe validar un avistamiento sin modificar reportes_mascotas (RF-27, RB-08, RB-24)', async () => {
      const reviewedDoc = {
        _id: validSightingId,
        reporteId: new Types.ObjectId(validReportId),
        estadoRevision: EstadoRevisionAvistamiento.VALIDADO,
        revisadoPor: 'admin-uid-001',
        fechaRevision: new Date(),
        observacionesRevision: 'Evidencia consistente con la mascota reportada.',
      };

      MockSightingModel.findByIdAndUpdate.mockReturnValue({
        lean: () => ({
          exec: jest.fn().mockResolvedValue(reviewedDoc),
        }),
      });

      const result = await service.review(
        validSightingId,
        {
          estadoRevision: EstadoRevisionAvistamiento.VALIDADO,
          observacionesRevision: 'Evidencia consistente con la mascota reportada.',
        },
        'admin-uid-001',
      );

      expect(result.estadoRevision).toBe(EstadoRevisionAvistamiento.VALIDADO);
      expect(result.revisadoPor).toBe('admin-uid-001');
      // Garantía crítica: validar un avistamiento NUNCA altera el reporte ni declara reunificación
      expect(mockReporteModel.findByIdAndUpdate).not.toHaveBeenCalled();
      expect(mockReporteModel.updateOne).not.toHaveBeenCalled();
    });

    it('debe lanzar NotFoundException si el avistamiento no existe', async () => {
      MockSightingModel.findByIdAndUpdate.mockReturnValue({
        lean: () => ({
          exec: jest.fn().mockResolvedValue(null),
        }),
      });

      await expect(
        service.review(
          validSightingId,
          { estadoRevision: EstadoRevisionAvistamiento.DESCARTADO },
          'admin-uid-001',
        ),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('findAllForAdmin()', () => {
    it('debe listar avistamientos con ubicación exacta, evidencia y resumen del reporte para ADMINISTRADOR', async () => {
      (MockSightingModel.exec as jest.Mock).mockResolvedValue([
        {
          _id: new Types.ObjectId(validSightingId),
          reporteId: new Types.ObjectId(validReportId),
          usuarioId: 'informante-uid-01',
          observacion: 'Avistado frente a la biblioteca universitaria',
          caracteristicasObservadas: 'Collar azul',
          ubicacion: {
            type: 'Point',
            coordinates: [-101.1949825, 19.7059504],
          },
          eventDate: new Date('2026-11-24T12:00:00.000Z'),
          capturedAt: new Date('2026-11-24T12:05:00.000Z'),
          evidencia: ['https://example.com/evidencia-admin.jpg'],
          estadoRevision: EstadoRevisionAvistamiento.PENDIENTE,
          revisadoPor: null,
          fechaRevision: null,
          observacionesRevision: null,
          creadoEn: new Date('2026-11-24T12:05:00.000Z'),
        },
      ]);

      mockReporteModel.find.mockReturnValue({
        lean: () => ({
          exec: jest.fn().mockResolvedValue([
            {
              _id: new Types.ObjectId(validReportId),
              tipoReporte: 'PERDIDA',
              estadoCaso: 'PERDIDA',
              estadoPublicacion: EstadoPublicacion.ACTIVO,
              mascota: { nombre: 'Max', especie: 'Perro' },
              descripcion: 'Extraviado en zona centro',
            },
          ]),
        }),
      });

      const items = await service.findAllForAdmin('PENDIENTE');

      expect(MockSightingModel.find).toHaveBeenCalledWith({
        estadoRevision: EstadoRevisionAvistamiento.PENDIENTE,
      });
      expect(items).toHaveLength(1);
      expect(items[0].id).toBe(validSightingId);
      expect(items[0].ubicacion.coordinates).toEqual([
        -101.1949825,
        19.7059504,
      ]);
      expect(items[0].evidencia).toEqual([
        'https://example.com/evidencia-admin.jpg',
      ]);
      expect(items[0].reporte?.nombreMascota).toBe('Max');
    });

    it('debe rechazar un filtro status inválido con BadRequestException', async () => {
      await expect(service.findAllForAdmin('INVALIDO')).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('findValidatedForMap()', () => {
    it('debe devolver únicamente avistamientos VALIDADO con fotoUrl válida del bucket reportes-mascotas, ubicacionAproximada y sin usuarioId, revisadoPor, ubicacion exacta ni observacionesRevision', async () => {
      (MockSightingModel.exec as jest.Mock).mockResolvedValue([
        {
          _id: new Types.ObjectId(validSightingId),
          reporteId: new Types.ObjectId(validReportId),
          usuarioId: 'privado-usuario-uid',
          revisadoPor: 'privado-admin-uid',
          observacion: 'Visto cruzando hacia la calzada',
          caracteristicasObservadas: 'Collar azul y placa',
          ubicacion: {
            type: 'Point',
            coordinates: [-101.1949825, 19.7059504],
          },
          eventDate: new Date('2026-11-24T15:00:00.000Z'),
          capturedAt: new Date('2026-11-24T15:02:00.000Z'),
          evidencia: [VALID_SUPABASE_PHOTO_URL],
          estadoRevision: EstadoRevisionAvistamiento.VALIDADO,
          observacionesRevision: 'Nota interna del revisor',
          creadoEn: new Date('2026-11-24T15:02:00.000Z'),
        },
      ]);

      mockReporteModel.find.mockReturnValue({
        lean: () => ({
          exec: jest.fn().mockResolvedValue([
            {
              _id: new Types.ObjectId(validReportId),
              tipoReporte: 'PERDIDA',
              estadoCaso: 'PERDIDA',
              estadoPublicacion: EstadoPublicacion.ACTIVO,
              mascota: { nombre: 'Luna', especie: 'Perro' },
            },
          ]),
        }),
      });

      const response = await service.findValidatedForMap();

      expect(MockSightingModel.find).toHaveBeenCalledWith({
        estadoRevision: EstadoRevisionAvistamiento.VALIDADO,
      });
      expect(response.meta.total).toBe(1);
      expect(response.data).toHaveLength(1);

      const item = response.data[0] as Record<string, any>;
      expect(item.id).toBe(validSightingId);
      expect(item.reporteId).toBe(validReportId);
      expect(item.estadoRevision).toBe(EstadoRevisionAvistamiento.VALIDADO);
      expect(item.fotoUrl).toBe(VALID_SUPABASE_PHOTO_URL);
      expect(item.ubicacionAproximada.coordinates).toEqual([-101.19, 19.71]);
      expect(item.reporte).toEqual({
        id: validReportId,
        nombreMascota: 'Luna',
        especie: 'Perro',
        tipoReporte: 'PERDIDA',
      });

      // Verificación estricta de privacidad: ningún campo sensible debe filtrarse
      expect(item.ubicacion).toBeUndefined();
      expect(item.usuarioId).toBeUndefined();
      expect(item.revisadoPor).toBeUndefined();
      expect(item.evidencia).toBeUndefined();
      expect(item.observacionesRevision).toBeUndefined();
    });

    it('debe devolver fotoUrl: null cuando la evidencia es una URL externa arbitraria, de otro bucket o inválida', async () => {
      (MockSightingModel.exec as jest.Mock).mockResolvedValue([
        {
          _id: new Types.ObjectId(validSightingId),
          reporteId: new Types.ObjectId(validReportId),
          usuarioId: 'privado-usuario-uid',
          observacion: 'Avistamiento con URL externa',
          ubicacion: {
            type: 'Point',
            coordinates: [-101.1949825, 19.7059504],
          },
          eventDate: new Date('2026-11-24T15:00:00.000Z'),
          capturedAt: new Date('2026-11-24T15:02:00.000Z'),
          evidencia: ['https://external-site.example.com/malicious.jpg'],
          estadoRevision: EstadoRevisionAvistamiento.VALIDADO,
          creadoEn: new Date('2026-11-24T15:02:00.000Z'),
        },
        {
          _id: new Types.ObjectId(),
          reporteId: new Types.ObjectId(validReportId),
          usuarioId: 'privado-usuario-uid',
          observacion: 'Avistamiento con bucket privado distinto',
          ubicacion: {
            type: 'Point',
            coordinates: [-101.1949825, 19.7059504],
          },
          eventDate: new Date('2026-11-24T15:00:00.000Z'),
          capturedAt: new Date('2026-11-24T15:02:00.000Z'),
          evidencia: [
            `${TEST_SUPABASE_URL}/storage/v1/object/public/rescuers-ine/11111111-1111-4111-8111-111111111111/22222222-2222-4222-8222-222222222222.jpg`,
          ],
          estadoRevision: EstadoRevisionAvistamiento.VALIDADO,
          creadoEn: new Date('2026-11-24T15:02:00.000Z'),
        },
      ]);

      mockReporteModel.find.mockReturnValue({
        lean: () => ({
          exec: jest.fn().mockResolvedValue([]),
        }),
      });

      const response = await service.findValidatedForMap();

      expect(response.data).toHaveLength(2);
      expect(response.data[0].fotoUrl).toBeNull();
      expect(response.data[1].fotoUrl).toBeNull();
    });
  });
});
