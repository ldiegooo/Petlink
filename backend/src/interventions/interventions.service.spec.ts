import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Types } from 'mongoose';
import { InterventionsService } from './interventions.service';
import { IntervencionRescate } from './schemas/intervencion-rescate.schema';
import { ReporteMascota } from '../reports/schemas/reporte-mascota.schema';
import { UserCrossValidationService } from '../reports/services/user-cross-validation.service';
import { EstadoPublicacion } from '../reports/enums/publication-status.enum';
import {
  EstadoIntervencion,
  ModalidadIntervencion,
  TipoRegistroIntervencion,
} from './enums/intervention.enums';

describe('InterventionsService (Unit Tests) [TAREA-S3-07, TAREA-S3-08]', () => {
  let service: InterventionsService;

  const validReportId = new Types.ObjectId().toHexString();
  const validInterventionId = new Types.ObjectId().toHexString();

  class MockInterventionModel {
    constructor(private data: Record<string, any>) {}
    save = jest.fn().mockImplementation(() =>
      Promise.resolve({
        _id: validInterventionId,
        ...this.data,
        toObject: () => ({ _id: validInterventionId, ...this.data }),
      }),
    );

    static find = jest.fn().mockReturnThis();
    static sort = jest.fn().mockReturnThis();
    static lean = jest.fn().mockReturnThis();
    static exec = jest.fn();
    static findById = jest.fn();
    static findByIdAndUpdate = jest.fn();
  }

  const mockReporteModel = {
    findById: jest.fn(),
    findByIdAndUpdate: jest.fn(),
    updateOne: jest.fn(),
  };

  const mockUserValidationService = {
    validateUserExists: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InterventionsService,
        {
          provide: getModelToken(IntervencionRescate.name),
          useValue: MockInterventionModel,
        },
        {
          provide: getModelToken(ReporteMascota.name),
          useValue: mockReporteModel,
        },
        {
          provide: UserCrossValidationService,
          useValue: mockUserValidationService,
        },
      ],
    }).compile();

    service = module.get<InterventionsService>(InterventionsService);
    jest.clearAllMocks();

    mockUserValidationService.validateUserExists.mockResolvedValue(true);
    mockReporteModel.findById.mockReturnValue({
      lean: () => ({
        exec: jest.fn().mockResolvedValue({
          _id: validReportId,
          estadoPublicacion: EstadoPublicacion.ACTIVO,
        }),
      }),
    });
  });

  describe('TAREA-S3-07: Modalidades y Límites de Rescatistas (RB-15, RB-16)', () => {
    it('debe crear una intervención INDEPENDIENTE válida con 1 rescatista', async () => {
      const result = await service.create(
        {
          reporteId: validReportId,
          modalidad: ModalidadIntervencion.INDEPENDIENTE,
          descripcion: 'Búsqueda en zona de bosque',
          fechaEvento: '2026-11-23T15:00:00.000Z',
        },
        'rescuer-1',
      );

      expect(result.modalidad).toBe(ModalidadIntervencion.INDEPENDIENTE);
      expect(result.estado).toBe(EstadoIntervencion.ACTIVA);
      expect(result.rescatistas).toEqual(['rescuer-1']);
      expect(result.refugioId).toBeNull();
    });

    it('debe rechazar modalidad REFUGIO si no se proporciona refugioId', async () => {
      await expect(
        service.create(
          {
            reporteId: validReportId,
            modalidad: ModalidadIntervencion.REFUGIO,
            descripcion: 'Rescate de refugio',
            fechaEvento: '2026-11-23T15:00:00.000Z',
          },
          'rescuer-1',
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('debe rechazar modalidad INDEPENDIENTE o COLABORACION si incluye refugioId', async () => {
      await expect(
        service.create(
          {
            reporteId: validReportId,
            modalidad: ModalidadIntervencion.INDEPENDIENTE,
            refugioId: 'shelter-123',
            descripcion: 'Rescate independiente con refugioId indebido',
            fechaEvento: '2026-11-23T15:00:00.000Z',
          },
          'rescuer-1',
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('debe rechazar si se excede el máximo de 2 rescatistas por intervención (RB-16)', async () => {
      await expect(
        service.create(
          {
            reporteId: validReportId,
            modalidad: ModalidadIntervencion.COLABORACION,
            rescatistas: ['rescuer-1', 'rescuer-2', 'rescuer-3'],
            descripcion: 'Intento con 3 rescatistas',
            fechaEvento: '2026-11-23T15:00:00.000Z',
          },
          'rescuer-1',
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('debe rechazar si el mismo refugio supera 2 rescatistas activos en el mismo reporte (RB-16)', async () => {
      (MockInterventionModel.exec as jest.Mock).mockResolvedValue([
        {
          _id: 'interv-previa',
          refugioId: 'shelter-A',
          estado: EstadoIntervencion.ACTIVA,
          rescatistas: ['rescuer-1', 'rescuer-2'],
        },
      ]);

      await expect(
        service.create(
          {
            reporteId: validReportId,
            modalidad: ModalidadIntervencion.REFUGIO,
            refugioId: 'shelter-A',
            rescatistas: ['rescuer-3'],
            descripcion: 'Tercer rescatista del mismo refugio A',
            fechaEvento: '2026-11-23T15:00:00.000Z',
          },
          'rescuer-3',
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('debe permitir intervenciones simultáneas de DISTINTOS refugios en el mismo reporte (RB-16)', async () => {
      // Para shelter-B no hay intervenciones previas activas
      (MockInterventionModel.exec as jest.Mock).mockResolvedValue([]);

      const result = await service.create(
        {
          reporteId: validReportId,
          modalidad: ModalidadIntervencion.REFUGIO,
          refugioId: 'shelter-B',
          rescatistas: ['rescuer-4', 'rescuer-5'],
          descripcion: 'Intervención simultánea del refugio B',
          fechaEvento: '2026-11-23T15:00:00.000Z',
        },
        'rescuer-4',
      );

      expect(result.refugioId).toBe('shelter-B');
      expect(result.rescatistas).toEqual(['rescuer-4', 'rescuer-5']);
    });
  });

  describe('TAREA-S3-08: Cierre de Intervención y Registro Posterior por Emergencia (RF-33, RB-18)', () => {
    it('debe permitir registro POSTERIOR_EMERGENCIA directamente en estado final con justificación y evidencias (RF-33)', async () => {
      const result = await service.create(
        {
          reporteId: validReportId,
          modalidad: ModalidadIntervencion.INDEPENDIENTE,
          tipoRegistro: TipoRegistroIntervencion.POSTERIOR_EMERGENCIA,
          estado: EstadoIntervencion.CERRADA_CON_EXITO,
          descripcion: 'Rescate inmediato en avenida transitada',
          resultado: 'Mascota puesta bajo resguardo temporal seguro',
          motivoRegistroPosterior: 'Riesgo inminente de atropellamiento en vía rápida',
          evidencias: ['https://example.com/rescate-emergencia.jpg'],
          fechaEvento: '2026-11-23T14:00:00.000Z',
        },
        'rescuer-1',
      );

      expect(result.tipoRegistro).toBe(
        TipoRegistroIntervencion.POSTERIOR_EMERGENCIA,
      );
      expect(result.estado).toBe(EstadoIntervencion.CERRADA_CON_EXITO);
      expect(result.motivoRegistroPosterior).toBeDefined();
      expect(result.evidencias).toHaveLength(1);
    });

    it('debe rechazar POSTERIOR_EMERGENCIA si falta motivoRegistroPosterior o evidencias', async () => {
      await expect(
        service.create(
          {
            reporteId: validReportId,
            modalidad: ModalidadIntervencion.INDEPENDIENTE,
            tipoRegistro: TipoRegistroIntervencion.POSTERIOR_EMERGENCIA,
            descripcion: 'Rescate sin justificación',
            fechaEvento: '2026-11-23T14:00:00.000Z',
          },
          'rescuer-1',
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('debe cerrar una intervención SIN ÉXITO liberando rescatistas y SIN cerrar el reporte original (RB-18)', async () => {
      MockInterventionModel.findById.mockReturnValue({
        lean: () => ({
          exec: jest.fn().mockResolvedValue({
            _id: validInterventionId,
            reporteId: new Types.ObjectId(validReportId),
            responsableId: 'rescuer-1',
            estado: EstadoIntervencion.ACTIVA,
            rescatistas: ['rescuer-1', 'rescuer-2'],
          }),
        }),
      });

      MockInterventionModel.findByIdAndUpdate.mockReturnValue({
        lean: () => ({
          exec: jest.fn().mockResolvedValue({
            _id: validInterventionId,
            estado: EstadoIntervencion.CERRADA_SIN_EXITO,
            resultado: 'No se localizó al ejemplar tras recorrer el cuadrante.',
          }),
        }),
      });

      const closed = await service.close(
        validInterventionId,
        {
          estado: EstadoIntervencion.CERRADA_SIN_EXITO,
          resultado: 'No se localizó al ejemplar tras recorrer el cuadrante.',
        },
        'rescuer-1',
      );

      expect(closed?.estado).toBe(EstadoIntervencion.CERRADA_SIN_EXITO);
      // Garantía crítica: el cierre de intervención NUNCA cierra ni modifica reportes_mascotas
      expect(mockReporteModel.findByIdAndUpdate).not.toHaveBeenCalled();
      expect(mockReporteModel.updateOne).not.toHaveBeenCalled();
    });

    it('debe impedir que un usuario que NO es el responsable cierre la intervención (403 ForbiddenException)', async () => {
      MockInterventionModel.findById.mockReturnValue({
        lean: () => ({
          exec: jest.fn().mockResolvedValue({
            _id: validInterventionId,
            responsableId: 'rescuer-1',
            estado: EstadoIntervencion.ACTIVA,
          }),
        }),
      });

      await expect(
        service.close(
          validInterventionId,
          {
            estado: EstadoIntervencion.CERRADA_SIN_EXITO,
            resultado: 'Intento de cierre por otro rescatista',
          },
          'rescuer-impostor',
        ),
      ).rejects.toThrow(ForbiddenException);
    });
  });
});
