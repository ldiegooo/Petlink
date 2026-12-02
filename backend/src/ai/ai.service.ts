import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import {
  ReporteMascota,
  ReporteMascotaDocument,
} from '../reports/schemas/reporte-mascota.schema';
import { TipoReporte } from '../reports/enums/report-type.enum';
import { EstadoCaso } from '../reports/enums/case-status.enum';
import { EstadoPublicacion } from '../reports/enums/publication-status.enum';
import { MatchSuggestionsRequestDto } from './dto/match-suggestions.dto';

export interface AiEthicalSafeguards {
  isOrientativeOnly: true;
  isNonConclusive: true;
  requiresHumanReview: true;
  canConfirmReunification: false;
  canRejectEvidence: false;
  canMakeAdminDecisions: false;
  referenceRadiusKm: number;
  thresholdPendingDecision: string;
  disclaimer: string;
}

export interface MatchFactorBreakdown {
  speciesScore: number;
  traitsScore: number;
  proximityScore: number;
  temporalScore: number;
  distanceKm: number | null;
  withinInitial3KmRadius: boolean;
  matchedFactors: string[];
}

export interface ImageIntegrityWarning {
  hasSuspiciousPatterns: boolean;
  orientativeNotice: string;
  flaggedUrls: string[];
}

@Injectable()
export class AiService {
  /**
   * Radio de proximidad inicial definido en el ERS 2.2 (RB-11 / RF-15 / RF-31): 3 km.
   * No restringe la consulta ni excluye reportes fuera del radio.
   */
  public static readonly INITIAL_PROXIMITY_RADIUS_KM = 3;

  public static readonly ETHICAL_DISCLAIMER =
    'AVISO DE SALVAGUARDA ÉTICA (RF-31, RB-24): Las sugerencias generadas por el módulo de asistencia de IA son estrictamente orientativas y no concluyentes. La IA no identifica de manera definitiva a una mascota, no confirma reunificaciones familiares, no rechaza evidencias por sí sola ni toma decisiones administrativas. Toda posible coincidencia está sujeta a verificación humana y confirmación expresa de la entrega o de la familia.';

  constructor(
    @InjectModel(ReporteMascota.name)
    private readonly reporteModel: Model<ReporteMascotaDocument>,
  ) {}

  /**
   * TAREA-S4-07 (ACT-F15-01, ACT-F15-02):
   * Calcula sugerencias orientativas de coincidencia entre reportes de mascotas
   * perdidas y encontradas comparando rasgos físicos, geolocalización y proximidad temporal (RF-31).
   * Aplica salvaguardas éticas de no conclusividad y revisión humana obligatoria (RB-24).
   * Jamás modifica el estado de ningún reporte en la base de datos.
   */
  async getMatchSuggestions(dto: MatchSuggestionsRequestDto) {
    let sourceReport: Record<string, any> | null = null;

    if (dto.reporteId) {
      if (!Types.ObjectId.isValid(dto.reporteId)) {
        throw new BadRequestException(
          'reporteId no es un ObjectId válido de MongoDB.',
        );
      }

      sourceReport = await this.reporteModel
        .findById(dto.reporteId)
        .lean()
        .exec();

      if (!sourceReport) {
        throw new NotFoundException(
          `El reporte base con id ${dto.reporteId} no existe.`,
        );
      }

      if (
        sourceReport.estadoPublicacion !== EstadoPublicacion.ACTIVO ||
        sourceReport.estadoCaso === EstadoCaso.REUNIDA_CON_SU_FAMILIA
      ) {
        throw new BadRequestException(
          'Solo se pueden generar sugerencias orientativas para reportes con publicación ACTIVO y caso aún abierto.',
        );
      }
    }

    const baseMascota = dto.mascota ?? sourceReport?.mascota;
    const baseUbicacion = dto.ubicacion ?? sourceReport?.ubicacion;
    const baseTipoReporte: TipoReporte =
      dto.tipoReporte ?? sourceReport?.tipoReporte ?? TipoReporte.PERDIDA;
    const baseFechaEvento = dto.fechaEvento
      ? new Date(dto.fechaEvento)
      : sourceReport?.fechaEvento
        ? new Date(sourceReport.fechaEvento)
        : new Date();
    const baseDescripcion =
      dto.descripcion ?? sourceReport?.descripcion ?? '';

    if (
      !baseMascota ||
      !baseMascota.especie ||
      !Array.isArray(baseUbicacion?.coordinates) ||
      baseUbicacion.coordinates.length !== 2
    ) {
      throw new BadRequestException(
        'Para generar sugerencias orientativas debes proporcionar un reporteId válido o los datos de mascota (especie) y ubicacion (coordinates).',
      );
    }

    const [baseLng, baseLat] = baseUbicacion.coordinates;
    if (
      typeof baseLng !== 'number' ||
      typeof baseLat !== 'number' ||
      !Number.isFinite(baseLng) ||
      !Number.isFinite(baseLat) ||
      baseLng < -180 ||
      baseLng > 180 ||
      baseLat < -90 ||
      baseLat > 90
    ) {
      throw new BadRequestException(
        'Las coordenadas de ubicacion deben ser [longitud, latitud] válidas.',
      );
    }

    if (Number.isNaN(baseFechaEvento.getTime())) {
      throw new BadRequestException('fechaEvento no es una fecha válida.');
    }

    // Buscar reportes activos y no reunificados del tipo complementario (PERDIDA <-> ENCONTRADA)
    const targetTipo =
      baseTipoReporte === TipoReporte.PERDIDA
        ? TipoReporte.ENCONTRADA
        : TipoReporte.PERDIDA;

    const filter: Record<string, any> = {
      estadoPublicacion: EstadoPublicacion.ACTIVO,
      estadoCaso: { $ne: EstadoCaso.REUNIDA_CON_SU_FAMILIA },
      tipoReporte: targetTipo,
    };

    if (sourceReport?._id) {
      filter._id = { $ne: sourceReport._id };
    }

    const candidates = await this.reporteModel
      .find(filter)
      .sort({ creadoEn: -1 })
      .limit(100)
      .lean()
      .exec();

    const scoredCandidates = candidates
      .map((candidate) => {
        const evaluation = this.evaluateSimilarity(
          {
            mascota: baseMascota,
            ubicacion: baseUbicacion,
            fechaEvento: baseFechaEvento,
            descripcion: baseDescripcion,
          },
          candidate,
        );

        const coords = candidate.ubicacion?.coordinates;
        const ubicacionAproximada =
          Array.isArray(coords) && coords.length === 2
            ? {
                type: 'Point' as const,
                coordinates: [
                  Math.round(coords[0] * 100) / 100,
                  Math.round(coords[1] * 100) / 100,
                ] as [number, number],
              }
            : null;

        const safeMascota = candidate.mascota
          ? {
              nombre: candidate.mascota.nombre ?? null,
              especie: candidate.mascota.especie,
              raza: candidate.mascota.raza ?? null,
              color: candidate.mascota.color ?? null,
              tamano: candidate.mascota.tamano ?? null,
              sexo: candidate.mascota.sexo ?? null,
              caracteristicasDistintivas:
                candidate.mascota.caracteristicasDistintivas ?? null,
              fotos: Array.isArray(candidate.mascota.fotos)
                ? candidate.mascota.fotos
                : [],
            }
          : null;

        return {
          reporteId: String(candidate._id),
          tipoReporte: candidate.tipoReporte,
          estadoCaso: candidate.estadoCaso,
          mascota: safeMascota,
          descripcion: candidate.descripcion ?? null,
          fechaEvento: candidate.fechaEvento,
          ubicacionAproximada,
          similarityIndex: evaluation.similarityIndex,
          similarityPercentage: Math.round(evaluation.similarityIndex * 100),
          breakdown: evaluation.breakdown,
          imageAnalysis: this.analyzeImageUrlsOrientative(
            candidate.mascota?.fotos ?? [],
          ),
          orientativeLabel:
            'Coincidencia sugerida de carácter orientativo — requiere verificación humana',
        };
      })
      .filter((item) => item.similarityIndex > 0)
      .sort((a, b) => b.similarityIndex - a.similarityIndex);

    const limit = dto.limit ?? 5;
    const suggestions = scoredCandidates.slice(0, limit);

    const sourceImageAnalysis = this.analyzeImageUrlsOrientative(
      baseMascota.fotos ?? [],
    );

    const safeguards: AiEthicalSafeguards = {
      isOrientativeOnly: true,
      isNonConclusive: true,
      requiresHumanReview: true,
      canConfirmReunification: false,
      canRejectEvidence: false,
      canMakeAdminDecisions: false,
      referenceRadiusKm: AiService.INITIAL_PROXIMITY_RADIUS_KM,
      thresholdPendingDecision:
        'Decisión Pendiente 8 (ERS 2.2 Sec. 5.2): El umbral definitivo de confianza permanece abierto; se retornan las mejores coincidencias ordenadas por índice de similitud sin descartar arbitrariamente evidencia.',
      disclaimer: AiService.ETHICAL_DISCLAIMER,
    };

    return {
      safeguards,
      sourceSummary: {
        reporteId: sourceReport?._id ? String(sourceReport._id) : null,
        tipoReporteAnalizado: baseTipoReporte,
        tipoReporteBuscado: targetTipo,
        especie: baseMascota.especie,
        imageAnalysis: sourceImageAnalysis,
      },
      suggestions,
      meta: {
        totalCandidatesEvaluated: candidates.length,
        totalSuggestionsReturned: suggestions.length,
        referenceRadiusKm: AiService.INITIAL_PROXIMITY_RADIUS_KM,
      },
    };
  }

  /**
   * Calcula el índice de similitud multimodal [0..1] combinando:
   * - Especie (requisito base: si las especies son distintas, similitud = 0)
   * - Rasgos físicos (color, tamaño, raza, sexo, características distintivas): 45%
   * - Proximidad geográfica (radio de referencia inicial de 3 km sin excluir mayores distancias): 40%
   * - Proximidad temporal entre eventos: 15%
   */
  private evaluateSimilarity(
    source: {
      mascota: Record<string, any>;
      ubicacion: { coordinates: number[] };
      fechaEvento: Date;
      descripcion: string;
    },
    candidate: Record<string, any>,
  ): { similarityIndex: number; breakdown: MatchFactorBreakdown } {
    const matchedFactors: string[] = [];
    const srcSpecies = this.normalizeText(source.mascota?.especie);
    const candSpecies = this.normalizeText(candidate.mascota?.especie);

    if (!srcSpecies || !candSpecies || srcSpecies !== candSpecies) {
      return {
        similarityIndex: 0,
        breakdown: {
          speciesScore: 0,
          traitsScore: 0,
          proximityScore: 0,
          temporalScore: 0,
          distanceKm: null,
          withinInitial3KmRadius: false,
          matchedFactors: [],
        },
      };
    }

    const speciesScore = 1;
    matchedFactors.push(`Misma especie (${candidate.mascota?.especie})`);

    // 1. Comparación de rasgos físicos (peso 0.45)
    let traitPoints = 0;
    let traitMaxPoints = 0;

    // Color
    const srcColor = this.normalizeText(source.mascota?.color);
    const candColor = this.normalizeText(candidate.mascota?.color);
    if (srcColor && candColor) {
      traitMaxPoints += 30;
      const colorSim = this.computeTokenOverlap(srcColor, candColor);
      if (colorSim > 0) {
        traitPoints += 30 * colorSim;
        matchedFactors.push(`Coincidencia en color (${candidate.mascota?.color})`);
      }
    }

    // Tamaño
    const srcSize = this.normalizeText(source.mascota?.tamano);
    const candSize = this.normalizeText(candidate.mascota?.tamano);
    if (srcSize && candSize) {
      traitMaxPoints += 20;
      if (srcSize === candSize) {
        traitPoints += 20;
        matchedFactors.push(`Mismo tamaño (${candidate.mascota?.tamano})`);
      }
    }

    // Raza
    const srcBreed = this.normalizeText(source.mascota?.raza);
    const candBreed = this.normalizeText(candidate.mascota?.raza);
    if (srcBreed && candBreed) {
      traitMaxPoints += 20;
      const breedSim = this.computeTokenOverlap(srcBreed, candBreed);
      if (breedSim > 0) {
        traitPoints += 20 * breedSim;
        matchedFactors.push(`Similitud de raza (${candidate.mascota?.raza})`);
      }
    }

    // Sexo
    const srcSex = this.normalizeText(source.mascota?.sexo);
    const candSex = this.normalizeText(candidate.mascota?.sexo);
    if (
      srcSex &&
      candSex &&
      srcSex !== 'desconocido' &&
      candSex !== 'desconocido'
    ) {
      traitMaxPoints += 10;
      if (srcSex === candSex) {
        traitPoints += 10;
        matchedFactors.push(`Mismo sexo (${candidate.mascota?.sexo})`);
      }
    }

    // Características distintivas y descripción
    const srcText = this.normalizeText(
      `${source.mascota?.caracteristicasDistintivas ?? ''} ${source.descripcion ?? ''}`,
    );
    const candText = this.normalizeText(
      `${candidate.mascota?.caracteristicasDistintivas ?? ''} ${candidate.descripcion ?? ''}`,
    );
    if (srcText && candText) {
      traitMaxPoints += 20;
      const textSim = this.computeTokenOverlap(srcText, candText);
      if (textSim > 0) {
        traitPoints += 20 * textSim;
        matchedFactors.push('Rasgos descriptivos compartidos');
      }
    }

    const traitsScore =
      traitMaxPoints > 0
        ? Math.min(1, traitPoints / traitMaxPoints)
        : 0.5; // Valor neutro si no se especificaron rasgos opcionales

    // 2. Proximidad geográfica con Haversine (peso 0.40, referencia inicial 3 km según RB-11)
    let distanceKm: number | null = null;
    let proximityScore = 0.3;
    let withinInitial3KmRadius = false;

    const srcCoords = source.ubicacion?.coordinates;
    const candCoords = candidate.ubicacion?.coordinates;
    if (
      Array.isArray(srcCoords) &&
      srcCoords.length === 2 &&
      Array.isArray(candCoords) &&
      candCoords.length === 2
    ) {
      distanceKm =
        Math.round(
          this.calculateHaversineKm(
            srcCoords[1],
            srcCoords[0],
            candCoords[1],
            candCoords[0],
          ) * 100,
        ) / 100;

      withinInitial3KmRadius =
        distanceKm <= AiService.INITIAL_PROXIMITY_RADIUS_KM;

      if (withinInitial3KmRadius) {
        // Dentro del radio inicial de 3 km: puntuación entre 0.75 y 1.0
        proximityScore =
          1 - (distanceKm / AiService.INITIAL_PROXIMITY_RADIUS_KM) * 0.25;
        matchedFactors.push(
          `Dentro del radio de proximidad de 3 km (~${distanceKm} km)`,
        );
      } else if (distanceKm <= 15) {
        // Fuera de 3 km pero en la misma ciudad/zona (no se excluye según RB-11)
        proximityScore = Math.max(0.15, 0.75 * Math.exp(-(distanceKm - 3) / 6));
        matchedFactors.push(`En zona cercana (~${distanceKm} km)`);
      } else {
        proximityScore = 0.05;
      }
    }

    // 3. Proximidad temporal (peso 0.15)
    let temporalScore = 0.5;
    if (source.fechaEvento && candidate.fechaEvento) {
      const diffMs = Math.abs(
        new Date(source.fechaEvento).getTime() -
          new Date(candidate.fechaEvento).getTime(),
      );
      const diffDays = diffMs / (1000 * 60 * 60 * 24);
      if (diffDays <= 7) {
        temporalScore = 1;
        matchedFactors.push('Fechas de evento cercanas (≤ 7 días)');
      } else if (diffDays <= 30) {
        temporalScore = 0.7;
      } else if (diffDays <= 90) {
        temporalScore = 0.4;
      } else {
        temporalScore = 0.15;
      }
    }

    const rawIndex =
      traitsScore * 0.45 + proximityScore * 0.4 + temporalScore * 0.15;
    const similarityIndex = Math.round(Math.min(1, rawIndex) * 1000) / 1000;

    return {
      similarityIndex,
      breakdown: {
        speciesScore,
        traitsScore: Math.round(traitsScore * 1000) / 1000,
        proximityScore: Math.round(proximityScore * 1000) / 1000,
        temporalScore: Math.round(temporalScore * 1000) / 1000,
        distanceKm,
        withinInitial3KmRadius,
        matchedFactors,
      },
    };
  }

  /**
   * Detección preliminar y orientativa de posibles imágenes generadas o alteradas (RF-31).
   * Jamás rechaza la evidencia automáticamente; solo emite una señal orientativa para revisión humana.
   */
  private analyzeImageUrlsOrientative(urls: string[]): ImageIntegrityWarning {
    if (!Array.isArray(urls) || urls.length === 0) {
      return {
        hasSuspiciousPatterns: false,
        orientativeNotice:
          'Sin fotografías adjuntas o pendientes de inspección visual humana.',
        flaggedUrls: [],
      };
    }

    const syntheticMarkers = [
      'ai-generated',
      'midjourney',
      'dalle',
      'stable-diffusion',
      'synthetic',
      'deepfake',
      'fake',
    ];

    const flaggedUrls = urls.filter((url) => {
      const lower = String(url).toLowerCase();
      return syntheticMarkers.some((marker) => lower.includes(marker));
    });

    if (flaggedUrls.length > 0) {
      return {
        hasSuspiciousPatterns: true,
        orientativeNotice:
          'AVISO ORIENTATIVO: Se detectaron metadatos o patrones de nombre asociados a posible generación o alteración sintética. Esta señal NO rechaza la evidencia automáticamente y requiere revisión humana (RF-31).',
        flaggedUrls,
      };
    }

    return {
      hasSuspiciousPatterns: false,
      orientativeNotice:
        'Sin indicios preliminares de alteración sintética en rutas; sujeto a validación humana.',
      flaggedUrls: [],
    };
  }

  private normalizeText(value: unknown): string {
    if (typeof value !== 'string') {
      return '';
    }
    return value
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();
  }

  private computeTokenOverlap(textA: string, textB: string): number {
    const stopWords = new Set([
      'de',
      'la',
      'el',
      'en',
      'con',
      'sin',
      'por',
      'para',
      'un',
      'una',
      'los',
      'las',
      'del',
      'al',
      'muy',
    ]);
    const tokensA = textA
      .split(/[^a-z0-9]+/)
      .filter((t) => t.length >= 3 && !stopWords.has(t));
    const tokensB = textB
      .split(/[^a-z0-9]+/)
      .filter((t) => t.length >= 3 && !stopWords.has(t));

    if (tokensA.length === 0 || tokensB.length === 0) {
      return textA === textB && textA.length > 0 ? 1 : 0;
    }

    const setB = new Set(tokensB);
    let matches = 0;
    for (const token of tokensA) {
      if (
        setB.has(token) ||
        tokensB.some((b) => b.includes(token) || token.includes(b))
      ) {
        matches++;
      }
    }

    return Math.min(1, matches / Math.min(tokensA.length, tokensB.length));
  }

  private calculateHaversineKm(
    lat1: number,
    lon1: number,
    lat2: number,
    lon2: number,
  ): number {
    const R = 6371; // Radio de la Tierra en km
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((lat1 * Math.PI) / 180) *
        Math.cos((lat2 * Math.PI) / 180) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }
}
