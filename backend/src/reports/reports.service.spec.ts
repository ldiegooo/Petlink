import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { NotFoundException, UnauthorizedException } from '@nestjs/common';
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
});
