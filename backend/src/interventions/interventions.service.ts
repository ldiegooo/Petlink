import {
  Injectable,
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import {
  IntervencionRescate,
  IntervencionRescateDocument,
} from './schemas/intervencion-rescate.schema';
import {
  ReporteMascota,
  ReporteMascotaDocument,
} from '../reports/schemas/reporte-mascota.schema';
import { EstadoPublicacion } from '../reports/enums/publication-status.enum';
import { UserCrossValidationService } from '../reports/services/user-cross-validation.service';
import { CreateInterventionDto } from './dto/create-intervention.dto';
import { CloseInterventionDto } from './dto/close-intervention.dto';
import {
  EstadoIntervencion,
  ModalidadIntervencion,
  TipoRegistroIntervencion,
} from './enums/intervention.enums';

@Injectable()
export class InterventionsService {
  constructor(
    @InjectModel(IntervencionRescate.name)
    private readonly interventionModel: Model<IntervencionRescateDocument>,
    @InjectModel(ReporteMascota.name)
    private readonly reporteModel: Model<ReporteMascotaDocument>,
    private readonly userValidationService: UserCrossValidationService,
  ) {}

  /**
   * TAREA-S3-07 & TAREA-S3-08 (ACT-F10-01, ACT-F10-02, ACT-F10-05):
   * Crea una intervención de rescate ordinaria o registro posterior por emergencia.
   * Valida estrictamente las 3 modalidades, el máximo de 2 rescatistas por intervención,
   * y el máximo de 2 rescatistas por refugio en el mismo reporte (permitiendo refugios distintos).
   */
  async create(dto: CreateInterventionDto, responsableId: string) {
    if (!responsableId) {
      throw new UnauthorizedException('Identidad de rescatista requerida');
    }

    const userExists =
      await this.userValidationService.validateUserExists(responsableId);
    if (!userExists) {
      throw new NotFoundException(
        `El usuario con id ${responsableId} no existe en PostgreSQL.`,
      );
    }

    if (!Types.ObjectId.isValid(dto.reporteId)) {
      throw new BadRequestException('reporteId no es un ObjectId válido.');
    }

    const reporte = await this.reporteModel
      .findById(dto.reporteId)
      .lean()
      .exec();

    if (!reporte) {
      throw new NotFoundException(
        `El reporte con id ${dto.reporteId} no existe.`,
      );
    }

    if (reporte.estadoPublicacion !== EstadoPublicacion.ACTIVO) {
      throw new BadRequestException(
        'Solo se pueden registrar intervenciones en reportes activos (ACTIVO).',
      );
    }

    // 1. Validación estricta de modalidades y refugioId (RB-15)
    let refugioId: string | null = null;
    if (dto.modalidad === ModalidadIntervencion.REFUGIO) {
      if (!dto.refugioId || dto.refugioId.trim() === '') {
        throw new BadRequestException(
          'La modalidad REFUGIO requiere especificar un refugioId válido.',
        );
      }
      refugioId = dto.refugioId.trim();
    } else {
      if (dto.refugioId) {
        throw new BadRequestException(
          `La modalidad ${dto.modalidad} no debe incluir refugioId.`,
        );
      }
    }

    // 2. Validación de participantes: el responsable siempre debe estar incluido y máx 2 (RB-16)
    const inputRescuers = dto.rescatistas?.length
      ? dto.rescatistas
      : [responsableId];
    const uniqueRescuers = Array.from(new Set(inputRescuers));

    if (!uniqueRescuers.includes(responsableId)) {
      throw new BadRequestException(
        'El responsable de la intervención debe formar parte de los rescatistas participantes.',
      );
    }

    if (uniqueRescuers.length > 2) {
      throw new BadRequestException(
        'Se permite un máximo de 2 rescatistas por intervención (RB-16).',
      );
    }

    if (
      dto.modalidad === ModalidadIntervencion.INDEPENDIENTE &&
      uniqueRescuers.length > 1
    ) {
      throw new BadRequestException(
        'La modalidad INDEPENDIENTE solo permite 1 rescatista participante (el responsable).',
      );
    }

    // 3. Validación de tipoRegistro (ORDINARIO vs POSTERIOR_EMERGENCIA, RF-33)
    const tipoRegistro =
      dto.tipoRegistro ?? TipoRegistroIntervencion.ORDINARIO;
    let estadoInicial = EstadoIntervencion.ACTIVA;

    if (tipoRegistro === TipoRegistroIntervencion.ORDINARIO) {
      if (dto.estado && dto.estado !== EstadoIntervencion.ACTIVA) {
        throw new BadRequestException(
          'Un registro ORDINARIO debe iniciar en estado ACTIVA.',
        );
      }
    } else if (tipoRegistro === TipoRegistroIntervencion.POSTERIOR_EMERGENCIA) {
      if (
        !dto.motivoRegistroPosterior ||
        dto.motivoRegistroPosterior.trim() === ''
      ) {
        throw new BadRequestException(
          'El registro posterior a una emergencia requiere motivoRegistroPosterior (RF-33).',
        );
      }
      if (!dto.evidencias || dto.evidencias.length < 1) {
        throw new BadRequestException(
          'El registro posterior a una emergencia requiere al menos una evidencia (RF-33).',
        );
      }

      estadoInicial = dto.estado ?? EstadoIntervencion.CERRADA_CON_EXITO;
      if (
        (estadoInicial === EstadoIntervencion.CERRADA_CON_EXITO ||
          estadoInicial === EstadoIntervencion.CERRADA_SIN_EXITO) &&
        (!dto.resultado || dto.resultado.trim() === '')
      ) {
        throw new BadRequestException(
          'Un registro posterior cerrado con éxito o sin éxito requiere un resultado.',
        );
      }
    }

    // 4. Límite de máximo 2 rescatistas activos del mismo refugio en el mismo reporte (RB-16)
    if (
      refugioId &&
      estadoInicial === EstadoIntervencion.ACTIVA
    ) {
      const activeShelterInterventions = await this.interventionModel
        .find({
          reporteId: new Types.ObjectId(dto.reporteId),
          refugioId,
          estado: EstadoIntervencion.ACTIVA,
        })
        .lean()
        .exec();

      const activeShelterRescuers = new Set<string>();
      for (const interv of activeShelterInterventions) {
        for (const r of interv.rescatistas ?? []) {
          activeShelterRescuers.add(r);
        }
      }
      for (const r of uniqueRescuers) {
        activeShelterRescuers.add(r);
      }

      if (activeShelterRescuers.size > 2) {
        throw new BadRequestException(
          'No se permiten más de 2 rescatistas activos del mismo refugio en un mismo reporte (RB-16).',
        );
      }
    }

    const now = new Date();

    const nuevaIntervencion = new this.interventionModel({
      reporteId: new Types.ObjectId(dto.reporteId),
      intervencionOrigenId: dto.intervencionOrigenId
        ? new Types.ObjectId(dto.intervencionOrigenId)
        : null,
      modalidad: dto.modalidad,
      tipoRegistro,
      responsableId,
      refugioId,
      rescatistas: uniqueRescuers,
      invitaciones: [],
      sustituciones: [],
      estado: estadoInicial,
      descripcion: dto.descripcion,
      resultado: dto.resultado ?? null,
      motivoCancelacion: null,
      fechaEvento: new Date(dto.fechaEvento),
      motivoRegistroPosterior: dto.motivoRegistroPosterior ?? null,
      evidencias: dto.evidencias ?? [],
      historial: [
        {
          estado: estadoInicial,
          actorId: responsableId,
          fecha: now,
          detalle:
            tipoRegistro === TipoRegistroIntervencion.POSTERIOR_EMERGENCIA
              ? 'Registro posterior a emergencia'
              : 'Inicio de intervención ordinaria',
        },
      ],
      creadoEn: now,
      actualizadoEn: now,
      versionEsquema: 1,
    });

    const guardada = await nuevaIntervencion.save();
    return guardada.toObject();
  }

  /**
   * TAREA-S3-08 (ACT-F10-04):
   * Cierre o cancelación de una intervención activa.
   * - Solo el responsable puede cerrarla/cancelarla.
   * - CERRADA_CON_EXITO / CERRADA_SIN_EXITO requieren `resultado`.
   * - CANCELADA requiere `motivoCancelacion`.
   * - Libera a los rescatistas (al dejar de estar ACTIVA) y NUNCA cierra el reporte
   *   original ni declara reunificación familiar (RB-18, RB-24).
   */
  async close(
    interventionId: string,
    closeDto: CloseInterventionDto,
    actorId: string,
  ) {
    if (!Types.ObjectId.isValid(interventionId)) {
      throw new BadRequestException(
        'El id de intervención no es un ObjectId válido.',
      );
    }

    const intervencion = await this.interventionModel
      .findById(interventionId)
      .lean()
      .exec();

    if (!intervencion) {
      throw new NotFoundException(
        `Intervención con id ${interventionId} no encontrada.`,
      );
    }

    if (intervencion.responsableId !== actorId) {
      throw new ForbiddenException(
        'Solo el rescatista responsable puede cerrar o cancelar esta intervención.',
      );
    }

    if (intervencion.estado !== EstadoIntervencion.ACTIVA) {
      throw new BadRequestException(
        `La intervención ya se encuentra en estado final (${intervencion.estado}).`,
      );
    }

    if (
      (closeDto.estado === EstadoIntervencion.CERRADA_CON_EXITO ||
        closeDto.estado === EstadoIntervencion.CERRADA_SIN_EXITO) &&
      (!closeDto.resultado || closeDto.resultado.trim() === '')
    ) {
      throw new BadRequestException(
        'Para cerrar una intervención con o sin éxito es obligatorio registrar el resultado.',
      );
    }

    if (
      closeDto.estado === EstadoIntervencion.CANCELADA &&
      (!closeDto.motivoCancelacion || closeDto.motivoCancelacion.trim() === '')
    ) {
      throw new BadRequestException(
        'Para cancelar una intervención es obligatorio registrar el motivoCancelacion.',
      );
    }

    const now = new Date();

    const updated = await this.interventionModel
      .findByIdAndUpdate(
        interventionId,
        {
          $set: {
            estado: closeDto.estado,
            resultado: closeDto.resultado ?? null,
            motivoCancelacion: closeDto.motivoCancelacion ?? null,
            actualizadoEn: now,
          },
          $push: {
            historial: {
              estado: closeDto.estado,
              actorId,
              fecha: now,
              detalle:
                closeDto.resultado ??
                closeDto.motivoCancelacion ??
                'Cierre de intervención',
            },
          },
        },
        { new: true },
      )
      .lean()
      .exec();

    return updated;
  }

  /**
   * Consulta intervenciones asociadas a un reporte.
   */
  async findByReportId(reporteId: string) {
    if (!Types.ObjectId.isValid(reporteId)) {
      throw new BadRequestException('reporteId no es un ObjectId válido.');
    }

    const items = await this.interventionModel
      .find({ reporteId: new Types.ObjectId(reporteId) })
      .sort({ creadoEn: -1 })
      .lean()
      .exec();

    return {
      data: items,
      meta: {
        total: items.length,
        reporteId,
      },
    };
  }
}
