import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import {
  BadRequestException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { Types } from 'mongoose';
import { AbuseReportsService } from './abuse-reports.service';
import { ReporteMaltrato } from './schemas/reporte-maltrato.schema';
import { UserCrossValidationService } from '../reports/services/user-cross-validation.service';
import { EstadoRevisionMaltrato } from './enums/abuse-report-status.enum';

describe('AbuseReportsService (TAREA-S4-05)', () => {
  let service: AbuseReportsService;
  let mockSave: jest.Mock;
  let mockFind: jest.Mock;
  let mockFindByIdAndUpdate: jest.Mock;
  let mockValidateUserExists: jest.Mock;

  const validUserId = '11111111-1111-4111-8111-111111111111';
  const validAdminId = '99999999-9999-4999-8999-999999999999';
  const validReportId = new Types.ObjectId().toHexString();

  beforeEach(async () => {
    mockSave = jest.fn();
    mockFind = jest.fn();
    mockFindByIdAndUpdate = jest.fn();
    mockValidateUserExists = jest.fn().mockResolvedValue(true);

    function MockAbuseReportModel(this: any, dto: any) {
      Object.assign(this, dto);
      this._id = new Types.ObjectId(validReportId);
      this.save = mockSave.mockResolvedValue({
        toObject: () => ({ _id: this._id, ...dto }),
      });
    }
    MockAbuseReportModel.find = mockFind;
    MockAbuseReportModel.findByIdAndUpdate = mockFindByIdAndUpdate;

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AbuseReportsService,
        {
          provide: getModelToken(ReporteMaltrato.name),
          useValue: MockAbuseReportModel,
        },
        {
          provide: UserCrossValidationService,
          useValue: {
            validateUserExists: mockValidateUserExists,
          },
        },
      ],
    }).compile();

    service = module.get<AbuseReportsService>(AbuseReportsService);
  });

  it('debe registrar una denuncia de maltrato con estado PENDIENTE y timestamps de servidor (RF-22)', async () => {
    const dto = {
      descripcion: 'Perro atado en azotea sin sombra ni agua en Centro Histórico',
      tipoSituacion: 'ABANDONO_O_FALTA_DE_CUIDADOS',
      ubicacion: {
        type: 'Point',
        coordinates: [-101.1921, 19.7024],
      },
      evidencias: ['https://example.com/evidencia1.jpg'],
    };

    const result = await service.create(dto, validUserId);

    expect(mockValidateUserExists).toHaveBeenCalledWith(validUserId);
    expect(mockSave).toHaveBeenCalled();
    expect(result.usuarioId).toBe(validUserId);
    expect(result.estadoRevision).toBe(EstadoRevisionMaltrato.PENDIENTE);
    expect(result.creadoEn).toBeInstanceOf(Date);
    expect(result.actualizadoEn).toBeInstanceOf(Date);
    expect(result.moderacion?.revisadoPor).toBeNull();
  });

  it('debe rechazar con UnauthorizedException si no hay usuarioId', async () => {
    await expect(
      service.create(
        {
          descripcion: 'Denuncia de prueba',
          ubicacion: { type: 'Point', coordinates: [-101.19, 19.7] },
          evidencias: ['https://example.com/ev1.jpg'],
        },
        '',
      ),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('debe rechazar con NotFoundException si el usuario no existe en PostgreSQL', async () => {
    mockValidateUserExists.mockResolvedValueOnce(false);
    await expect(
      service.create(
        {
          descripcion: 'Denuncia de prueba',
          ubicacion: { type: 'Point', coordinates: [-101.19, 19.7] },
          evidencias: ['https://example.com/ev1.jpg'],
        },
        validUserId,
      ),
    ).rejects.toThrow(NotFoundException);
  });

  it('debe permitir a la Administración Central moderar una denuncia a ATENDIDO o DESCARTADO (RF-23)', async () => {
    const updatedDoc = {
      _id: new Types.ObjectId(validReportId),
      usuarioId: validUserId,
      estadoRevision: EstadoRevisionMaltrato.ATENDIDO,
      moderacion: {
        revisadoPor: validAdminId,
        fechaRevision: new Date(),
        observaciones: 'Se canalizó con control animal municipal.',
      },
    };

    mockFindByIdAndUpdate.mockReturnValue({
      lean: () => ({
        exec: jest.fn().mockResolvedValue(updatedDoc),
      }),
    });

    const result = await service.moderate(
      validReportId,
      {
        estadoRevision: EstadoRevisionMaltrato.ATENDIDO,
        observaciones: 'Se canalizó con control animal municipal.',
      },
      validAdminId,
    );

    expect(result.estadoRevision).toBe(EstadoRevisionMaltrato.ATENDIDO);
    expect(result.moderacion?.revisadoPor).toBe(validAdminId);
  });

  it('debe rechazar moderación si el ObjectId es inválido', async () => {
    await expect(
      service.moderate(
        'id-invalido',
        { estadoRevision: EstadoRevisionMaltrato.DESCARTADO },
        validAdminId,
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('debe filtrar denuncias para administración validando el estado', async () => {
    await expect(service.findAllForAdmin('ESTADO_INEXISTENTE')).rejects.toThrow(
      BadRequestException,
    );
  });
});
