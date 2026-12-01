import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Types } from 'mongoose';
import { AiService } from './ai.service';
import { ReporteMascota } from '../reports/schemas/reporte-mascota.schema';
import { TipoReporte } from '../reports/enums/report-type.enum';
import { EstadoCaso } from '../reports/enums/case-status.enum';
import { EstadoPublicacion } from '../reports/enums/publication-status.enum';

describe('AiService (TAREA-S4-07 / RF-31 / RB-24)', () => {
  let service: AiService;
  let mockFindById: jest.Mock;
  let mockFind: jest.Mock;

  const baseId = new Types.ObjectId().toHexString();
  const matchCloseId = new Types.ObjectId().toHexString();
  const matchFarId = new Types.ObjectId().toHexString();
  const differentSpeciesId = new Types.ObjectId().toHexString();

  beforeEach(async () => {
    mockFindById = jest.fn();
    mockFind = jest.fn();

    const MockReporteModel = {
      findById: mockFindById,
      find: mockFind,
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AiService,
        {
          provide: getModelToken(ReporteMascota.name),
          useValue: MockReporteModel,
        },
      ],
    }).compile();

    service = module.get<AiService>(AiService);
  });

  it('debe calcular sugerencias de coincidencia ordenadas por similitud aplicando salvaguardas éticas de no conclusividad (RF-31, RB-24)', async () => {
    const candidates = [
      {
        _id: new Types.ObjectId(matchCloseId),
        tipoReporte: TipoReporte.ENCONTRADA,
        estadoCaso: EstadoCaso.ENCONTRADA,
        estadoPublicacion: EstadoPublicacion.ACTIVO,
        mascota: {
          nombre: 'Desconocido',
          especie: 'PERRO',
          raza: 'Labrador',
          color: 'Dorado',
          tamano: 'GRANDE',
          sexo: 'MACHO',
          caracteristicasDistintivas: 'Collar azul en el cuello',
          fotos: ['https://example.com/foto1.jpg'],
        },
        ubicacion: {
          type: 'Point',
          coordinates: [-101.191, 19.702], // ~0.2 km de distancia (< 3 km)
        },
        fechaEvento: new Date('2026-11-27T12:00:00.000Z'),
      },
      {
        _id: new Types.ObjectId(matchFarId),
        tipoReporte: TipoReporte.ENCONTRADA,
        estadoCaso: EstadoCaso.ENCONTRADA,
        estadoPublicacion: EstadoPublicacion.ACTIVO,
        mascota: {
          especie: 'PERRO',
          raza: 'Chihuahua',
          color: 'Negro',
          tamano: 'PEQUENO',
          sexo: 'HEMBRA',
          fotos: [],
        },
        ubicacion: {
          type: 'Point',
          coordinates: [-101.29, 19.8], // > 14 km
        },
        fechaEvento: new Date('2026-10-01T12:00:00.000Z'),
      },
      {
        _id: new Types.ObjectId(differentSpeciesId),
        tipoReporte: TipoReporte.ENCONTRADA,
        estadoCaso: EstadoCaso.ENCONTRADA,
        estadoPublicacion: EstadoPublicacion.ACTIVO,
        mascota: {
          especie: 'GATO',
          color: 'Dorado',
          tamano: 'PEQUENO',
          fotos: [],
        },
        ubicacion: {
          type: 'Point',
          coordinates: [-101.19, 19.7],
        },
        fechaEvento: new Date('2026-11-27T12:00:00.000Z'),
      },
    ];

    mockFind.mockReturnValue({
      sort: () => ({
        limit: () => ({
          lean: () => ({
            exec: jest.fn().mockResolvedValue(candidates),
          }),
        }),
      }),
    });

    const response = await service.getMatchSuggestions({
      tipoReporte: TipoReporte.PERDIDA,
      mascota: {
        nombre: 'Max',
        especie: 'PERRO',
        raza: 'Labrador',
        color: 'Dorado',
        tamano: 'GRANDE',
        sexo: 'MACHO',
        caracteristicasDistintivas: 'Trae collar azul',
      },
      ubicacion: {
        type: 'Point',
        coordinates: [-101.19, 19.7],
      },
      fechaEvento: '2026-11-26T10:00:00.000Z',
    });

    // Verificar salvaguardas éticas obligatorias (ACT-F15-02)
    expect(response.safeguards.isOrientativeOnly).toBe(true);
    expect(response.safeguards.isNonConclusive).toBe(true);
    expect(response.safeguards.requiresHumanReview).toBe(true);
    expect(response.safeguards.canConfirmReunification).toBe(false);
    expect(response.safeguards.canRejectEvidence).toBe(false);
    expect(response.safeguards.canMakeAdminDecisions).toBe(false);
    expect(response.safeguards.referenceRadiusKm).toBe(3);

    // La especie distinta (GATO) debe filtrarse con similitud 0
    expect(response.suggestions).toHaveLength(2);
    // El primer resultado debe ser el perro Labrador dorado dentro del radio de 3 km
    expect(response.suggestions[0].reporteId).toBe(matchCloseId);
    expect(response.suggestions[0].breakdown.withinInitial3KmRadius).toBe(true);
    expect(response.suggestions[0].similarityIndex).toBeGreaterThan(
      response.suggestions[1].similarityIndex,
    );
  });

  it('debe emitir alerta orientativa sobre imágenes posiblemente generadas por IA sin rechazar la evidencia automáticamente (RF-31)', async () => {
    mockFind.mockReturnValue({
      sort: () => ({
        limit: () => ({
          lean: () => ({
            exec: jest.fn().mockResolvedValue([]),
          }),
        }),
      }),
    });

    const response = await service.getMatchSuggestions({
      tipoReporte: TipoReporte.PERDIDA,
      mascota: {
        especie: 'GATO',
        fotos: ['https://example.com/midjourney-synthetic-cat.png'],
      },
      ubicacion: {
        type: 'Point',
        coordinates: [-101.19, 19.7],
      },
    });

    expect(response.sourceSummary.imageAnalysis.hasSuspiciousPatterns).toBe(
      true,
    );
    expect(response.sourceSummary.imageAnalysis.orientativeNotice).toContain(
      'NO rechaza la evidencia automáticamente',
    );
  });

  it('debe consultar un reporte existente por reporteId cuando se proporciona', async () => {
    mockFindById.mockReturnValue({
      lean: () => ({
        exec: jest.fn().mockResolvedValue({
          _id: new Types.ObjectId(baseId),
          tipoReporte: TipoReporte.PERDIDA,
          mascota: { especie: 'PERRO', color: 'Blanco' },
          ubicacion: { type: 'Point', coordinates: [-101.19, 19.7] },
          fechaEvento: new Date(),
        }),
      }),
    });

    mockFind.mockReturnValue({
      sort: () => ({
        limit: () => ({
          lean: () => ({
            exec: jest.fn().mockResolvedValue([]),
          }),
        }),
      }),
    });

    const result = await service.getMatchSuggestions({ reporteId: baseId });
    expect(result.sourceSummary.reporteId).toBe(baseId);
    expect(result.sourceSummary.tipoReporteBuscado).toBe(
      TipoReporte.ENCONTRADA,
    );
  });

  it('debe rechazar con NotFoundException si reporteId no existe y BadRequestException si faltan datos requeridos', async () => {
    mockFindById.mockReturnValue({
      lean: () => ({
        exec: jest.fn().mockResolvedValue(null),
      }),
    });

    await expect(
      service.getMatchSuggestions({ reporteId: baseId }),
    ).rejects.toThrow(NotFoundException);

    await expect(service.getMatchSuggestions({})).rejects.toThrow(
      BadRequestException,
    );
  });
});
