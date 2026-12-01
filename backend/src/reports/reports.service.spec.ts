import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { Types } from 'mongoose';
import { ReportsService } from './reports.service';
import { ReporteMascota } from './schemas/reporte-mascota.schema';
import { UserCrossValidationService } from './services/user-cross-validation.service';
import { TipoReporte } from './enums/report-type.enum';
import { EstadoCaso } from './enums/case-status.enum';
import { EstadoPublicacion } from './enums/publication-status.enum';
import { CreateReportDto } from './dto/create-report.dto';

describe('ReportsService (Unit Tests)', () => {
  let service: ReportsService;
  let userValidationService: UserCrossValidationService;

  // Mock del modelo Mongoose
  class MockReporteModel {
    constructor(private data: any) {}
    save = jest.fn().mockImplementation(() => {
      return Promise.resolve({
        _id: 'mock-report-id-123',
        ...this.data,
        toObject: () => ({ _id: 'mock-report-id-123', ...this.data }),
      });
    });

    static find = jest.fn().mockReturnThis();
    static sort = jest.fn().mockReturnThis();
    static skip = jest.fn().mockReturnThis();
    static limit = jest.fn().mockReturnThis();
    static lean = jest.fn().mockReturnThis();
    static exec = jest.fn();
    static countDocuments = jest.fn().mockReturnValue({
      exec: jest.fn().mockResolvedValue(1),
    });
    static findById = jest.fn();
    static findByIdAndUpdate = jest.fn();
  }

  const mockUserValidationService = {
    validateUserExists: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ReportsService,
        {
          provide: getModelToken(ReporteMascota.name),
          useValue: MockReporteModel,
        },
        {
          provide: UserCrossValidationService,
          useValue: mockUserValidationService,
        },
      ],
    }).compile();

    service = module.get<ReportsService>(ReportsService);
    userValidationService = module.get<UserCrossValidationService>(
      UserCrossValidationService,
    );
    jest.clearAllMocks();
  });

  const validCreateDto: CreateReportDto = {
    tipoReporte: TipoReporte.PERDIDA,
    mascota: {
      nombre: 'Firulais',
      especie: 'Canino',
      raza: 'Mestizo',
      color: 'Marrón con blanco',
      tamano: 'MEDIANO',
      sexo: 'MACHO',
      caracteristicasDistintivas: 'Mancha en la oreja izquierda',
      fotos: ['https://example.com/foto1.jpg'],
    },
    fechaEvento: new Date().toISOString(),
    ubicacion: {
      type: 'Point',
      coordinates: [-103.3496, 20.6597],
    },
    descripcion: 'Se extravió cerca del parque central.',
  };

  describe('TAREA-S2-06 & TAREA-S2-08: create()', () => {
    it('debe crear un reporte exitosamente si el usuario existe en PostgreSQL', async () => {
      mockUserValidationService.validateUserExists.mockResolvedValue(true);
      const testUserId = 'usr-123e4567-e89b-12d3-a456-426614174000';

      const result = await service.create(validCreateDto, testUserId);

      expect(mockUserValidationService.validateUserExists).toHaveBeenCalledWith(testUserId);
      expect(result).toBeDefined();
      expect(result.usuarioId).toBe(testUserId);
      expect(result.tipoReporte).toBe(TipoReporte.PERDIDA);
      expect(result.estadoCaso).toBe(EstadoCaso.PERDIDA);
      expect(result.estadoPublicacion).toBe(EstadoPublicacion.ACTIVO);
      expect(result.versionEsquema).toBe(1);

      // Verificación de inmutabilidad de timestamps del servidor (RF-24, RB-07)
      expect(result.creadoEn).toBeInstanceOf(Date);
      expect(result.actualizadoEn).toBeInstanceOf(Date);
      expect(result.creadoEn.getTime()).toBeLessThanOrEqual(Date.now());
    });

    it('debe rechazar la persistencia si el usuario NO existe en PostgreSQL (TAREA-S2-08)', async () => {
      mockUserValidationService.validateUserExists.mockResolvedValue(false);
      const testUserId = 'usuario-inexistente';

      await expect(service.create(validCreateDto, testUserId)).rejects.toThrow(
        NotFoundException,
      );
      expect(mockUserValidationService.validateUserExists).toHaveBeenCalledWith(testUserId);
    });

    it('debe lanzar UnauthorizedException si no se provee usuarioId', async () => {
      await expect(service.create(validCreateDto, '')).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('debe asignar estadoCaso ENCONTRADA si tipoReporte es ENCONTRADA', async () => {
      mockUserValidationService.validateUserExists.mockResolvedValue(true);
      const dtoEncontrada: CreateReportDto = {
        ...validCreateDto,
        tipoReporte: TipoReporte.ENCONTRADA,
      };

      const result = await service.create(dtoEncontrada, 'usr-test-user-id');
      expect(result.estadoCaso).toBe(EstadoCaso.ENCONTRADA);
      expect(result.tipoReporte).toBe(TipoReporte.ENCONTRADA);
    });
  });

  describe('TAREA-S2-07: findAll()', () => {
    it('debe consultar reportes activos con paginación', async () => {
      const mockReports = [
        {
          _id: 'rep-1',
          tipoReporte: TipoReporte.PERDIDA,
          mascota: { especie: 'Canino', nombre: 'Max' },
          creadoEn: new Date(),
        },
      ];

      (MockReporteModel.exec as jest.Mock).mockResolvedValue(mockReports);

      const result = await service.findAll({ page: 1, limit: 10 });

      expect(result).toBeDefined();
      expect(result.data).toEqual(mockReports);
      expect(result.meta.total).toBe(1);
      expect(result.meta.page).toBe(1);
      expect(result.meta.limit).toBe(10);
      expect(result.meta.totalPages).toBe(1);
    });

    it('debe aplicar filtros por tipo, especie y texto de búsqueda', async () => {
      (MockReporteModel.exec as jest.Mock).mockResolvedValue([]);

      await service.findAll({
        tipo: 'lost',
        especie: 'Felino',
        texto: 'Michi',
        page: 2,
        limit: 5,
      });

      expect(MockReporteModel.find).toHaveBeenCalledWith(
        expect.objectContaining({
          estadoPublicacion: EstadoPublicacion.ACTIVO,
          tipoReporte: TipoReporte.PERDIDA,
          'mascota.especie': expect.any(Object),
          $or: expect.any(Array),
        }),
      );
    });
  });

  describe('Mis reportes: findByOwner() & updateOwnReportStatus()', () => {
    const ownerId = 'usr-owner-001';
    const otherUserId = 'usr-other-002';
    const validReportId = new Types.ObjectId().toHexString();

    it('findByOwner() debe devolver exclusivamente los reportes del usuario autenticado ordenados por creadoEn descendente', async () => {
      const ownerReports = [
        {
          _id: validReportId,
          usuarioId: ownerId,
          tipoReporte: TipoReporte.PERDIDA,
          estadoCaso: EstadoCaso.PERDIDA,
          estadoPublicacion: EstadoPublicacion.ACTIVO,
          mascota: { nombre: 'Luna', especie: 'Perro' },
        },
      ];
      (MockReporteModel.exec as jest.Mock).mockResolvedValue(ownerReports);

      const res = await service.findByOwner(ownerId);

      expect(MockReporteModel.find).toHaveBeenCalledWith({ usuarioId: ownerId });
      expect(res.data).toEqual(ownerReports);
      expect(res.meta.total).toBe(1);
    });

    it('updateOwnReportStatus() debe permitir al propietario de un reporte PERDIDA marcarlo como REUNIDA_CON_SU_FAMILIA y cerrarlo (CERRADO_POR_USUARIO)', async () => {
      MockReporteModel.findById.mockReturnValue({
        lean: () => ({
          exec: jest.fn().mockResolvedValue({
            _id: validReportId,
            usuarioId: ownerId,
            tipoReporte: TipoReporte.PERDIDA,
            estadoCaso: EstadoCaso.PERDIDA,
            estadoPublicacion: EstadoPublicacion.ACTIVO,
          }),
        }),
      });

      MockReporteModel.findByIdAndUpdate.mockReturnValue({
        lean: () => ({
          exec: jest.fn().mockResolvedValue({
            _id: validReportId,
            usuarioId: ownerId,
            tipoReporte: TipoReporte.PERDIDA,
            estadoCaso: EstadoCaso.REUNIDA_CON_SU_FAMILIA,
            estadoPublicacion: EstadoPublicacion.CERRADO_POR_USUARIO,
            actualizadoEn: new Date(),
          }),
        }),
      });

      const updated = await service.updateOwnReportStatus(
        validReportId,
        { estadoCaso: EstadoCaso.REUNIDA_CON_SU_FAMILIA },
        ownerId,
      );

      expect(updated.estadoCaso).toBe(EstadoCaso.REUNIDA_CON_SU_FAMILIA);
      expect(updated.estadoPublicacion).toBe(
        EstadoPublicacion.CERRADO_POR_USUARIO,
      );
    });

    it('updateOwnReportStatus() debe permitir al propietario de un reporte ENCONTRADA cerrar el caso como CERRADO_POR_USUARIO', async () => {
      MockReporteModel.findById.mockReturnValue({
        lean: () => ({
          exec: jest.fn().mockResolvedValue({
            _id: validReportId,
            usuarioId: ownerId,
            tipoReporte: TipoReporte.ENCONTRADA,
            estadoCaso: EstadoCaso.ENCONTRADA,
            estadoPublicacion: EstadoPublicacion.ACTIVO,
          }),
        }),
      });

      MockReporteModel.findByIdAndUpdate.mockReturnValue({
        lean: () => ({
          exec: jest.fn().mockResolvedValue({
            _id: validReportId,
            usuarioId: ownerId,
            tipoReporte: TipoReporte.ENCONTRADA,
            estadoCaso: EstadoCaso.ENCONTRADA,
            estadoPublicacion: EstadoPublicacion.CERRADO_POR_USUARIO,
            actualizadoEn: new Date(),
          }),
        }),
      });

      const updated = await service.updateOwnReportStatus(
        validReportId,
        { estadoPublicacion: EstadoPublicacion.CERRADO_POR_USUARIO },
        ownerId,
      );

      expect(updated.estadoPublicacion).toBe(
        EstadoPublicacion.CERRADO_POR_USUARIO,
      );
    });

    it('updateOwnReportStatus() debe rechazar con 403 Forbidden si un usuario intenta modificar un reporte ajeno', async () => {
      MockReporteModel.findById.mockReturnValue({
        lean: () => ({
          exec: jest.fn().mockResolvedValue({
            _id: validReportId,
            usuarioId: ownerId,
            tipoReporte: TipoReporte.PERDIDA,
            estadoCaso: EstadoCaso.PERDIDA,
            estadoPublicacion: EstadoPublicacion.ACTIVO,
          }),
        }),
      });

      await expect(
        service.updateOwnReportStatus(
          validReportId,
          { estadoCaso: EstadoCaso.REUNIDA_CON_SU_FAMILIA },
          otherUserId,
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(MockReporteModel.findByIdAndUpdate).not.toHaveBeenCalled();
    });

    it('updateOwnReportStatus() debe rechazar cambios sobre reportes cerrados por administración o ya resueltos', async () => {
      MockReporteModel.findById.mockReturnValue({
        lean: () => ({
          exec: jest.fn().mockResolvedValue({
            _id: validReportId,
            usuarioId: ownerId,
            tipoReporte: TipoReporte.PERDIDA,
            estadoCaso: EstadoCaso.PERDIDA,
            estadoPublicacion: EstadoPublicacion.CERRADO_POR_ADMINISTRACION,
          }),
        }),
      });

      await expect(
        service.updateOwnReportStatus(
          validReportId,
          { estadoCaso: EstadoCaso.REUNIDA_CON_SU_FAMILIA },
          ownerId,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('TAREA-S4-08 (ACT-F08-05): confirmFamilyReunification() debe exigir confirmación expresa de la familia o constancia de entrega (RF-32, RB-24)', async () => {
      MockReporteModel.findById.mockReturnValue({
        lean: () => ({
          exec: jest.fn().mockResolvedValue({
            _id: validReportId,
            usuarioId: ownerId,
            tipoReporte: TipoReporte.PERDIDA,
            estadoCaso: EstadoCaso.PERDIDA,
            estadoPublicacion: EstadoPublicacion.ACTIVO,
          }),
        }),
      });

      MockReporteModel.findByIdAndUpdate.mockReturnValue({
        lean: () => ({
          exec: jest.fn().mockResolvedValue({
            _id: validReportId,
            usuarioId: ownerId,
            tipoReporte: TipoReporte.PERDIDA,
            estadoCaso: EstadoCaso.REUNIDA_CON_SU_FAMILIA,
            estadoPublicacion: EstadoPublicacion.CERRADO_POR_USUARIO,
            actualizadoEn: new Date(),
          }),
        }),
      });

      await expect(
        service.confirmFamilyReunification(
          validReportId,
          {
            confirmacionExpresa: false,
            tipoConfirmacion: 'CONFIRMACION_FAMILIA',
          },
          ownerId,
        ),
      ).rejects.toThrow(BadRequestException);

      const confirmed = await service.confirmFamilyReunification(
        validReportId,
        {
          confirmacionExpresa: true,
          tipoConfirmacion: 'CONFIRMACION_FAMILIA',
          detalleConfirmacion: 'La mascota ya está en casa con su familia.',
        },
        ownerId,
      );

      expect(confirmed.estadoCaso).toBe(EstadoCaso.REUNIDA_CON_SU_FAMILIA);
      expect(confirmed.estadoPublicacion).toBe(
        EstadoPublicacion.CERRADO_POR_USUARIO,
      );
      expect(confirmed.verificacionReunificacion.confirmacionExpresa).toBe(true);
      expect(confirmed.verificacionReunificacion.tipoConfirmacion).toBe(
        'CONFIRMACION_FAMILIA',
      );
    });

    it('TAREA-S4-08 (ACT-F08-04): process90DayLifecycle() debe detectar reportes de >= 90 días e inactivarlos sin declararlos reunificados (RF-32, RB-25)', async () => {
      const hace95Dias = new Date(Date.now() - 95 * 24 * 60 * 60 * 1000);
      const oldReports = [
        {
          _id: validReportId,
          usuarioId: ownerId,
          tipoReporte: TipoReporte.PERDIDA,
          estadoCaso: EstadoCaso.PERDIDA,
          estadoPublicacion: EstadoPublicacion.ACTIVO,
          creadoEn: hace95Dias,
          actualizadoEn: hace95Dias,
        },
      ];

      (MockReporteModel.exec as jest.Mock).mockResolvedValueOnce(oldReports);
      MockReporteModel.findByIdAndUpdate.mockReturnValue({
        lean: () => ({
          exec: jest.fn().mockResolvedValue({
            ...oldReports[0],
            estadoPublicacion: EstadoPublicacion.INACTIVO,
          }),
        }),
      });

      const result = await service.process90DayLifecycle({
        inactivarSinConfirmacion: true,
      });

      expect(result.meta.totalReached90Days).toBe(1);
      expect(result.meta.totalInactivated).toBe(1);
      expect(result.noticesPendingConfirmation[0].estadoPublicacion).toBe(
        EstadoPublicacion.INACTIVO,
      );
      // RB-25: La inactivación jamás cambia estadoCaso a REUNIDA_CON_SU_FAMILIA
      expect(result.noticesPendingConfirmation[0].estadoCaso).toBe(
        EstadoCaso.PERDIDA,
      );
    });

    it('TAREA-S4-08 (ACT-F08-04): confirmContinueOrReactivate() debe permitir reactivar reportes INACTIVO pero rechazar cerrados por administración o reunificación (RB-25)', async () => {
      // Caso 1: Reporte INACTIVO elegible para reactivación
      MockReporteModel.findById.mockReturnValueOnce({
        lean: () => ({
          exec: jest.fn().mockResolvedValue({
            _id: validReportId,
            usuarioId: ownerId,
            tipoReporte: TipoReporte.PERDIDA,
            estadoCaso: EstadoCaso.PERDIDA,
            estadoPublicacion: EstadoPublicacion.INACTIVO,
          }),
        }),
      });

      MockReporteModel.findByIdAndUpdate.mockReturnValueOnce({
        lean: () => ({
          exec: jest.fn().mockResolvedValue({
            _id: validReportId,
            usuarioId: ownerId,
            tipoReporte: TipoReporte.PERDIDA,
            estadoCaso: EstadoCaso.PERDIDA,
            estadoPublicacion: EstadoPublicacion.ACTIVO,
          }),
        }),
      });

      const reactivated = await service.confirmContinueOrReactivate(
        validReportId,
        ownerId,
      );
      expect(reactivated.estadoPublicacion).toBe(EstadoPublicacion.ACTIVO);

      // Caso 2: Reporte cerrado por administración o reunificación no puede reactivarse
      MockReporteModel.findById.mockReturnValueOnce({
        lean: () => ({
          exec: jest.fn().mockResolvedValue({
            _id: validReportId,
            usuarioId: ownerId,
            tipoReporte: TipoReporte.PERDIDA,
            estadoCaso: EstadoCaso.REUNIDA_CON_SU_FAMILIA,
            estadoPublicacion: EstadoPublicacion.CERRADO_POR_USUARIO,
          }),
        }),
      });

      await expect(
        service.confirmContinueOrReactivate(validReportId, ownerId),
      ).rejects.toThrow(BadRequestException);
    });
  });
});

