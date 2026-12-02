import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { getModelToken } from '@nestjs/mongoose';
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { Types } from 'mongoose';
import { UnlawfulRemovalsService } from './unlawful-removals.service';
import { DenunciaRetiroIndebido } from './schemas/denuncia-retiro-indebido.schema';
import { UserCrossValidationService } from '../reports/services/user-cross-validation.service';
import {
  EstadoRecepcionRetiroIndebido,
  EstadoRevisionRetiroIndebido,
} from './enums/unlawful-removal.enums';

describe('UnlawfulRemovalsService (TAREA-S4-06)', () => {
  let service: UnlawfulRemovalsService;
  let mockSave: jest.Mock;
  let mockFind: jest.Mock;
  let mockFindById: jest.Mock;
  let mockFindByIdAndUpdate: jest.Mock;
  let mockValidateUserExists: jest.Mock;

  const reporterId = '22222222-2222-4222-8222-222222222222';
  const otherUserId = '33333333-3333-4333-8333-333333333333';
  const adminId = '99999999-9999-4999-8999-999999999999';
  const docId = new Types.ObjectId().toHexString();
  const testSupabaseUrl = 'https://petlinktest.supabase.co';
  const validEvidenceUrl = `${testSupabaseUrl}/storage/v1/object/authenticated/evidencias-denuncias/${reporterId}/cccccccc-cccc-4ccc-8ccc-cccccccccccc.png`;
  const validEvidencePath = `evidencias-denuncias/${reporterId}/dddddddd-dddd-4ddd-8ddd-dddddddddddd.jpg`;

  beforeEach(async () => {
    mockSave = jest.fn();
    mockFind = jest.fn();
    mockFindById = jest.fn();
    mockFindByIdAndUpdate = jest.fn();
    mockValidateUserExists = jest.fn().mockResolvedValue(true);

    function MockUnlawfulRemovalModel(this: any, dto: any) {
      Object.assign(this, dto);
      this._id = new Types.ObjectId(docId);
      this.save = mockSave.mockResolvedValue({
        toObject: () => ({ _id: this._id, ...dto }),
      });
    }
    MockUnlawfulRemovalModel.find = mockFind;
    MockUnlawfulRemovalModel.findById = mockFindById;
    MockUnlawfulRemovalModel.findByIdAndUpdate = mockFindByIdAndUpdate;

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UnlawfulRemovalsService,
        {
          provide: getModelToken(DenunciaRetiroIndebido.name),
          useValue: MockUnlawfulRemovalModel,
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

    service = module.get<UnlawfulRemovalsService>(UnlawfulRemovalsService);
  });

  it('debe registrar una denuncia confidencial por retiro indebido y devolver solo el estado general sin exponer datos de terceros (RF-30, RB-26)', async () => {
    const dto = {
      personaSenalada: {
        usuarioId: null,
        descripcion: 'Persona externa que subió al perro a una camioneta gris',
      },
      descripcion: 'Se llevaron al perro con collar rojo de la esquina del parque',
      fechaEvento: '2026-11-28T15:30:00.000Z',
      ubicacion: {
        type: 'Point',
        coordinates: [-101.1895, 19.7011],
      },
      evidencias: [validEvidenceUrl, validEvidencePath],
    };

    const result = await service.create(dto, reporterId);

    expect(mockValidateUserExists).toHaveBeenCalledWith(reporterId);
    expect(mockSave).toHaveBeenCalled();
    expect(result.estadoRecepcion).toBe(EstadoRecepcionRetiroIndebido.RECIBIDA);
    expect(result.estadoRevision).toBe(EstadoRevisionRetiroIndebido.PENDIENTE);
    // Garantizar que la vista devuelta al denunciante no expone datos reservados ni de terceros (RB-26)
    expect((result as any).personaSenalada).toBeUndefined();
    expect((result as any).evidencias).toBeUndefined();
    expect((result as any).ubicacion).toBeUndefined();
    expect((result as any).revision).toBeUndefined();
  });

  it('debe rechazar URLs maliciosas, externas o de carpetas ajenas en evidencias', async () => {
    for (const badEvidences of [
      ['javascript:alert(1)'],
      ['https://evil.example.com/retiro1.jpg'],
      [
        `reportes-mascotas/${reporterId}/dddddddd-dddd-4ddd-8ddd-dddddddddddd.jpg`,
      ],
      [
        `${testSupabaseUrl}/storage/v1/object/public/evidencias-denuncias/${reporterId}/cccccccc-cccc-4ccc-8ccc-cccccccccccc.png`,
      ],
      [
        `evidencias-denuncias/${otherUserId}/cccccccc-cccc-4ccc-8ccc-cccccccccccc.png`,
      ],
      [
        `evidencias-denuncias/${reporterId}/../secret.pdf`,
      ],
    ]) {
      await expect(
        service.create(
          {
            personaSenalada: { descripcion: 'Tercero' },
            descripcion: 'Detalle de denuncia',
            fechaEvento: '2026-11-28T15:30:00.000Z',
            ubicacion: { type: 'Point', coordinates: [-101.19, 19.7] },
            evidencias: badEvidences,
          },
          reporterId,
        ),
      ).rejects.toThrow(BadRequestException);
    }
    expect(mockSave).not.toHaveBeenCalled();
  });

  it('debe permitir al denunciante consultar el estado de sus denuncias sin revelar detalles sensibles ni notas internas (RB-26)', async () => {
    const storedDoc = {
      _id: new Types.ObjectId(docId),
      denuncianteId: reporterId,
      personaSenalada: {
        usuarioId: otherUserId,
        descripcion: 'Cuenta sospechosa',
      },
      descripcion: 'Retiro sin autorización',
      fechaEvento: new Date('2026-11-28T15:30:00.000Z'),
      ubicacion: { type: 'Point', coordinates: [-101.1895, 19.7011] },
      evidencias: ['https://example.com/retiro1.jpg'],
      estadoRecepcion: EstadoRecepcionRetiroIndebido.RECIBIDA,
      estadoRevision: EstadoRevisionRetiroIndebido.EN_REVISION,
      revision: {
        revisadoPor: adminId,
        fechaRevision: new Date(),
        observaciones: 'Nota reservada de investigación administrativa',
      },
      creadoEn: new Date(),
      actualizadoEn: new Date(),
    };

    mockFind.mockReturnValue({
      sort: () => ({
        lean: () => ({
          exec: jest.fn().mockResolvedValue([storedDoc]),
        }),
      }),
    });

    const response = await service.findMine(reporterId);
    expect(response.data).toHaveLength(1);
    const item = response.data[0] as any;
    expect(item.estadoRecepcion).toBe(EstadoRecepcionRetiroIndebido.RECIBIDA);
    expect(item.estadoRevision).toBe(EstadoRevisionRetiroIndebido.EN_REVISION);
    expect(item.personaSenalada).toBeUndefined();
    expect(item.evidencias).toBeUndefined();
    expect(item.revision).toBeUndefined();
    expect(item.ubicacion).toBeUndefined();
  });

  it('debe rechazar con ForbiddenException cuando otro usuario intenta consultar el estado de una denuncia ajena', async () => {
    mockFindById.mockReturnValue({
      lean: () => ({
        exec: jest.fn().mockResolvedValue({
          _id: new Types.ObjectId(docId),
          denuncianteId: reporterId,
          estadoRecepcion: EstadoRecepcionRetiroIndebido.RECIBIDA,
          estadoRevision: EstadoRevisionRetiroIndebido.PENDIENTE,
        }),
      }),
    });

    await expect(
      service.findOneStatusForReporter(docId, otherUserId),
    ).rejects.toThrow(ForbiddenException);
  });

  it('debe permitir al Administrador pasar la denuncia a EN_REVISION registrando trazabilidad', async () => {
    mockFindByIdAndUpdate.mockReturnValue({
      lean: () => ({
        exec: jest.fn().mockResolvedValue({
          _id: new Types.ObjectId(docId),
          denuncianteId: reporterId,
          estadoRecepcion: EstadoRecepcionRetiroIndebido.RECIBIDA,
          estadoRevision: EstadoRevisionRetiroIndebido.EN_REVISION,
          revision: {
            revisadoPor: adminId,
            fechaRevision: new Date(),
            observaciones: 'En investigación por administración central',
          },
        }),
      }),
    });

    const updated = await service.updateReviewStatus(
      docId,
      {
        estadoRevision: EstadoRevisionRetiroIndebido.EN_REVISION,
        observaciones: 'En investigación por administración central',
      },
      adminId,
    );

    expect(updated.estadoRevision).toBe(
      EstadoRevisionRetiroIndebido.EN_REVISION,
    );
    expect(updated.revision?.revisadoPor).toBe(adminId);
  });

  it('debe validar usuario autenticado e identificador ObjectId', async () => {
    await expect(service.findMine('')).rejects.toThrow(UnauthorizedException);
    await expect(
      service.findOneStatusForReporter('invalid-id', reporterId),
    ).rejects.toThrow(BadRequestException);
    mockValidateUserExists.mockResolvedValueOnce(false);
    await expect(
      service.create(
        {
          personaSenalada: { descripcion: 'Tercero' },
          descripcion: 'Detalle',
          fechaEvento: '2026-11-28T15:30:00.000Z',
          ubicacion: { type: 'Point', coordinates: [-101.19, 19.7] },
          evidencias: [validEvidencePath],
        },
        reporterId,
      ),
    ).rejects.toThrow(NotFoundException);
  });
});
