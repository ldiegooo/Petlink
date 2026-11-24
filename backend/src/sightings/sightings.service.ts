import {
  Injectable,
  BadRequestException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import {
  Avistamiento,
  AvistamientoDocument,
} from './schemas/avistamiento.schema';
import {
  ReporteMascota,
  ReporteMascotaDocument,
} from '../reports/schemas/reporte-mascota.schema';
import { EstadoPublicacion } from '../reports/enums/publication-status.enum';
import { UserCrossValidationService } from '../reports/services/user-cross-validation.service';
import { CreateSightingDto } from './dto/create-sighting.dto';
import { ReviewSightingDto } from './dto/review-sighting.dto';
import { EstadoRevisionAvistamiento } from './enums/review-status.enum';

@Injectable()
export class SightingsService {
  constructor(
    @InjectModel(Avistamiento.name)
    private readonly sightingModel: Model<AvistamientoDocument>,
    @InjectModel(ReporteMascota.name)
    private readonly reporteModel: Model<ReporteMascotaDocument>,
    private readonly userValidationService: UserCrossValidationService,
  ) {}

  /**
   * TAREA-S3-05 (ACT-F09-01):
   * Registra un avistamiento comunitario asociado a un reporte ACTIVO.
   * Genera capturedAt y creadoEn exclusivamente en el servidor (RF-24, RF-26, RB-14).
   */
  async create(createSightingDto: CreateSightingDto, usuarioId: string) {
    if (!usuarioId) {
      throw new UnauthorizedException('Identidad de usuario requerida');
    }

    const userExists =
      await this.userValidationService.validateUserExists(usuarioId);
    if (!userExists) {
      throw new NotFoundException(
        `El usuario con id ${usuarioId} no existe en PostgreSQL.`,
      );
    }

    if (!Types.ObjectId.isValid(createSightingDto.reporteId)) {
      throw new BadRequestException('reporteId no es un ObjectId válido.');
    }

    const reporte = await this.reporteModel
      .findById(createSightingDto.reporteId)
      .lean()
      .exec();

    if (!reporte) {
      throw new NotFoundException(
        `El reporte con id ${createSightingDto.reporteId} no existe.`,
      );
    }

    if (reporte.estadoPublicacion !== EstadoPublicacion.ACTIVO) {
      throw new BadRequestException(
        'Solo se pueden registrar avistamientos en reportes con publicación activa (ACTIVO).',
      );
    }

    // Marcas temporales inmutables del servidor (RF-24, RB-14)
    const now = new Date();

    const nuevoAvistamiento = new this.sightingModel({
      reporteId: new Types.ObjectId(createSightingDto.reporteId),
      usuarioId, // Proveniente exclusivamente del JWT
      observacion: createSightingDto.observacion,
      caracteristicasObservadas: createSightingDto.caracteristicasObservadas,
      ubicacion: createSightingDto.ubicacion,
      eventDate: new Date(createSightingDto.eventDate),
      capturedAt: now,
      evidencia: createSightingDto.evidencia,
      estadoRevision: EstadoRevisionAvistamiento.PENDIENTE,
      revisadoPor: null,
      fechaRevision: null,
      observacionesRevision: null,
      creadoEn: now,
      versionEsquema: 1,
    });

    const guardado = await nuevoAvistamiento.save();
    return this.toPublicSighting(guardado.toObject());
  }

  /**
   * TAREA-S3-05 (ACT-F09-02):
   * Consulta pública de avistamientos asociados a un reporte con anonimización
   * estricta del informante y aproximación de ubicación (RF-26, RB-10, RNF-11).
   */
  async findByReportId(reporteId: string) {
    if (!Types.ObjectId.isValid(reporteId)) {
      throw new BadRequestException('El id de reporte no es un ObjectId válido.');
    }

    const sightings = await this.sightingModel
      .find({ reporteId: new Types.ObjectId(reporteId) })
      .sort({ capturedAt: -1 })
      .lean()
      .exec();

    return {
      data: sightings.map((item) => this.toPublicSighting(item)),
      meta: {
        total: sightings.length,
        reporteId,
      },
    };
  }

  /**
   * TAREA-S3-06 (ACT-F09-03):
   * Moderación de un avistamiento (PENDIENTE, VALIDADO, DESCARTADO).
   * REGLA CRÍTICA (RF-27, RB-08, RB-24): Validar un avistamiento NUNCA modifica
   * el estadoCaso del reporte ni declara reunificación familiar.
   */
  async review(
    sightingId: string,
    reviewDto: ReviewSightingDto,
    revisorId: string,
  ) {
    if (!Types.ObjectId.isValid(sightingId)) {
      throw new BadRequestException(
        'El id de avistamiento no es un ObjectId válido.',
      );
    }

    const updated = await this.sightingModel
      .findByIdAndUpdate(
        sightingId,
        {
          $set: {
            estadoRevision: reviewDto.estadoRevision,
            revisadoPor: revisorId,
            fechaRevision: new Date(),
            observacionesRevision: reviewDto.observacionesRevision ?? null,
          },
        },
        { new: true },
      )
      .lean()
      .exec();

    if (!updated) {
      throw new NotFoundException(
        `Avistamiento con id ${sightingId} no encontrado.`,
      );
    }

    return updated;
  }

  /**
   * Anonimiza la identidad del informante (elimina usuarioId y revisadoPor)
   * y aproxima las coordenadas a ~1 km (2 decimales) para vistas públicas.
   */
  private toPublicSighting(sighting: Record<string, any>) {
    const coords = sighting.ubicacion?.coordinates;
    const ubicacionAproximada = Array.isArray(coords) && coords.length === 2
      ? {
          type: 'Point',
          coordinates: [
            Math.round(coords[0] * 100) / 100,
            Math.round(coords[1] * 100) / 100,
          ],
        }
      : sighting.ubicacion;

    return {
      _id: sighting._id,
      reporteId: sighting.reporteId,
      observacion: sighting.observacion,
      caracteristicasObservadas: sighting.caracteristicasObservadas,
      ubicacionAproximada,
      eventDate: sighting.eventDate,
      capturedAt: sighting.capturedAt,
      evidencia: sighting.evidencia,
      estadoRevision: sighting.estadoRevision,
      fechaRevision: sighting.fechaRevision ?? null,
      observacionesRevision: sighting.observacionesRevision ?? null,
      creadoEn: sighting.creadoEn,
    };
  }
}
