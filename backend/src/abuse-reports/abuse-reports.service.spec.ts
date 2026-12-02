import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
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
  const otherUserId = '22222222-2222-4222-8222-222222222222';
  const validAdminId = '99999999-9999-4999-8999-999999999999';
  const validReportId = new Types.ObjectId().toHexString();
  const testSupabaseUrl = 'https://petlinktest.supabase.co';
  const validAuthenticatedEvidenceUrl = `${testSupabaseUrl}/storage/v1/object/authenticated/evidencias-denuncias/${validUserId}/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.jpg`;
  const normalizedAuthenticatedPath = `evidencias-denuncias/${validUserId}/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.jpg`;
  const validEvidenceObjectPath = `evidencias-denuncias/${validUserId}/bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb.pdf`;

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
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string) =>
              key === 'SUPABASE_URL' ? testSupabaseUrl : undefined,
            ),
          },
        },
      ],
    }).compile();

    service = module.get<AbuseReportsService>(AbuseReportsService);
  });

  it('debe registrar una denuncia de maltrato con estado PENDIENTE, evidencias válidas y timestamps de servidor (RF-22)', async () => {
    const dto = {
      descripcion: 'Perro atado en azotea sin sombra ni agua en Centro Histórico',
      tipoSituacion: 'ABANDONO_O_FALTA_DE_CUIDADOS',
      ubicacion: {
        type: 'Point',
        coordinates: [-101.1921, 19.7024],
      },
      evidencias: [validAuthenticatedEvidenceUrl, validEvidenceObjectPath],
    };

    const result = await service.create(dto, validUserId);

    expect(mockValidateUserExists).toHaveBeenCalledWith(validUserId);
    expect(mockSave).toHaveBeenCalled();
    expect(result.usuarioId).toBe(validUserId);
    expect(result.estadoRevision).toBe(EstadoRevisionMaltrato.PENDIENTE);
    expect(result.evidencias).toEqual([
      normalizedAuthenticatedPath,
      validEvidenceObjectPath,
    ]);
    expect(result.creadoEn).toBeInstanceOf(Date);
    expect(result.actualizadoEn).toBeInstanceOf(Date);
    expect(result.moderacion?.revisadoPor).toBeNull();
  });

  it.each([
    ['URL externa arbitraria', ['https://evil.example.com/evidencia.jpg']],
    [
      'URL pública en bucket público reportes-mascotas',
      [
        `${testSupabaseUrl}/storage/v1/object/public/reportes-mascotas/${validUserId}/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.jpg`,
      ],
    ],
    [
      'URL pública hacia evidencias-denuncias',
      [
        `${testSupabaseUrl}/storage/v1/object/public/evidencias-denuncias/${validUserId}/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.jpg`,
      ],
    ],
    [
      'ruta en bucket público reportes-mascotas',
      [
        `reportes-mascotas/${validUserId}/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.jpg`,
      ],
    ],
    [
      'Proyecto Supabase ajeno',
      [
        `https://otro.supabase.co/storage/v1/object/authenticated/evidencias-denuncias/${validUserId}/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.jpg`,
      ],
    ],
    ['esquema malicioso javascript:', ['javascript:alert(1)']],
    ['esquema data:', ['data:text/html,<script>alert(1)</script>']],
    [
      'path traversal',
      [
        `evidencias-denuncias/${validUserId}/../${otherUserId}/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.jpg`,
      ],
    ],
    [
      'carpeta de otro usuario',
      [
        `evidencias-denuncias/${otherUserId}/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.jpg`,
      ],
    ],
    [
      'bucket no permitido',
      [
        `rescuers-ine/${validUserId}/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.pdf`,
      ],
    ],
    [
      'evidencias duplicadas',
      [validEvidenceObjectPath, validEvidenceObjectPath],
    ],
  ])(
    'debe rechazar con BadRequestException evidencias inválidas (%s)',
    async (_label, evidencias) => {
      await expect(
        service.create(
          {
            descripcion: 'Denuncia de prueba con evidencia no permitida',
            ubicacion: { type: 'Point', coordinates: [-101.19, 19.7] },
            evidencias,
          },
          validUserId,
        ),
      ).rejects.toThrow(BadRequestException);
      expect(mockSave).not.toHaveBeenCalled();
    },
  );

  it('debe rechazar con UnauthorizedException si no hay usuarioId', async () => {
    await expect(
      service.create(
        {
          descripcion: 'Denuncia de prueba',
          ubicacion: { type: 'Point', coordinates: [-101.19, 19.7] },
          evidencias: [validEvidenceObjectPath],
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
          evidencias: [validEvidenceObjectPath],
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
