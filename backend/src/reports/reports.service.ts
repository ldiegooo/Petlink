import {
  Injectable,
  BadRequestException,
  ForbiddenException,
  UnauthorizedException,
  NotFoundException,
  Logger,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, FilterQuery, Types } from 'mongoose';
import {
  ReporteMascota,
  ReporteMascotaDocument,
} from './schemas/reporte-mascota.schema';
import { CreateReportDto } from './dto/create-report.dto';
import { QueryReportsDto, TipoReporteFiltro } from './dto/query-reports.dto';
import {
  UpdateOwnReportStatusDto,
  ConfirmReunificationDto,
  LifecycleCheckDto,
} from './dto/update-report-status.dto';
import {
  PublicReportResponseDto,
  toPublicReportResponse,
} from './dto/public-report-response.dto';
import { UserCrossValidationService } from './services/user-cross-validation.service';
import { TipoReporte } from './enums/report-type.enum';
import { EstadoCaso } from './enums/case-status.enum';
import { EstadoPublicacion } from './enums/publication-status.enum';
import { GlobalRole } from '../generated/prisma/enums';

export const MAX_ESPECIE_FILTER_LENGTH = 80;
export const MAX_TEXTO_FILTER_LENGTH = 200;

/**
 * Escapa metacaracteres de expresiones regulares para construir búsquedas literales
 * inmunes a errores de sintaxis (HTTP 500) y patrones con backtracking catastrófico (ReDoS).
 */
export function escapeRegExp(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

@Injectable()
export class ReportsService {
  private readonly logger = new Logger(ReportsService.name);
  public static readonly LIFECYCLE_NOTICE_DAYS = 90;


  constructor(
    @InjectModel(ReporteMascota.name)
    private readonly reporteModel: Model<ReporteMascotaDocument>,
    private readonly userValidationService: UserCrossValidationService,
  ) {}

  /**
   * Crea y persiste un nuevo reporte de mascota (POST /api/v1/reports)
   * TAREA-S2-06 & TAREA-S2-08:
   * 1. Valida que usuarioId exista en PostgreSQL.
   * 2. Genera marcas temporales del servidor inmutables (creadoEn, actualizadoEn).
   * 3. Establece estadoCaso inicial y estadoPublicacion inicial.
   */
  async create(createReportDto: CreateReportDto, usuarioId: string) {
    if (!usuarioId) {
      throw new UnauthorizedException('Identidad de usuario requerida');
    }

    // Validación cruzada con PostgreSQL (TAREA-S2-08 / ACT-F05-08)
    const userExists = await this.userValidationService.validateUserExists(usuarioId);
    if (!userExists) {
      throw new NotFoundException(
        `El usuario con id ${usuarioId} no existe en la base de datos de usuarios (PostgreSQL).`,
      );
    }

    // Timestamps inmutables del servidor (RF-13, RF-24, RB-07)
    const now = new Date();

    // El estado del caso inicial corresponde al tipo original reportado
    const estadoCasoInicial =
      createReportDto.tipoReporte === TipoReporte.PERDIDA
        ? EstadoCaso.PERDIDA
        : EstadoCaso.ENCONTRADA;

    const nuevoReporte = new this.reporteModel({
      ...createReportDto,
      usuarioId, // Proveniente exclusivamente del token JWT
      fechaEvento: new Date(createReportDto.fechaEvento),
      estadoCaso: estadoCasoInicial,
      estadoPublicacion: EstadoPublicacion.ACTIVO,
      creadoEn: now,
      actualizadoEn: now,
      versionEsquema: 1,
    });

    const guardado = await nuevoReporte.save();
    return guardado.toObject();
  }

  /**
   * Consulta reportes con filtros y paginación (GET /api/v1/reports)
   * TAREA-S2-07 (RF-14, CU-06)
   */
  async findAll(queryDto: QueryReportsDto) {
    const { tipo, especie, texto, page = 1, limit = 10, incluirReunidos24h } = queryDto;

    const hace24Horas = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const filter: FilterQuery<ReporteMascotaDocument> =
      incluirReunidos24h === 'true'
        ? {
            $and: [
              {
                $or: [
                  { estadoPublicacion: EstadoPublicacion.ACTIVO },
                  {
                    estadoCaso: EstadoCaso.REUNIDA_CON_SU_FAMILIA,
                    actualizadoEn: { $gte: hace24Horas },
                  },
                ],
              },
            ],
          }
        : {
            estadoPublicacion: EstadoPublicacion.ACTIVO,
          };

    // Filtro por tipo de reporte: acepta 'lost' / 'found' o 'PERDIDA' / 'ENCONTRADA'
    if (tipo) {
      if (
        tipo.toLowerCase() === TipoReporteFiltro.LOST ||
        tipo.toUpperCase() === TipoReporte.PERDIDA
      ) {
        if (incluirReunidos24h === 'true' && filter.$and) {
          filter.$and.push({
            tipoReporte: TipoReporte.PERDIDA,
            estadoCaso: { $ne: EstadoCaso.REUNIDA_CON_SU_FAMILIA },
          });
        } else {
          filter.tipoReporte = TipoReporte.PERDIDA;
        }
      } else if (
        tipo.toLowerCase() === TipoReporteFiltro.FOUND ||
        tipo.toUpperCase() === TipoReporte.ENCONTRADA
      ) {
        if (incluirReunidos24h === 'true' && filter.$and) {
          filter.$and.push({
            $or: [
              { tipoReporte: TipoReporte.ENCONTRADA },
              { estadoCaso: EstadoCaso.REUNIDA_CON_SU_FAMILIA },
            ],
          });
        } else {
          filter.tipoReporte = TipoReporte.ENCONTRADA;
        }
      }
    }

    // Filtro literal por especie (escapado contra inyección RegExp / ReDoS)
    const normalizedEspecie =
      typeof especie === 'string'
        ? especie.trim().slice(0, MAX_ESPECIE_FILTER_LENGTH)
        : '';
    if (normalizedEspecie !== '') {
      filter['mascota.especie'] = {
        $regex: new RegExp(`^${escapeRegExp(normalizedEspecie)}$`, 'i'),
      };
    }

    // Búsqueda literal por texto descriptivo en campos públicos (sin exponer ni sondear contactoReferencia)
    const normalizedTexto =
      typeof texto === 'string'
        ? texto.trim().slice(0, MAX_TEXTO_FILTER_LENGTH)
        : '';
    if (normalizedTexto !== '') {
      const searchRegex = new RegExp(escapeRegExp(normalizedTexto), 'i');
      const textOr = [
        { descripcion: { $regex: searchRegex } },
        { 'mascota.nombre': { $regex: searchRegex } },
        { 'mascota.raza': { $regex: searchRegex } },
        { 'mascota.color': { $regex: searchRegex } },
        { 'mascota.caracteristicasDistintivas': { $regex: searchRegex } },
      ];
      if (filter.$and) {
        filter.$and.push({ $or: textOr });
      } else {
        filter.$or = textOr;
      }
    }

    const skip = (page - 1) * limit;

    const [items, total] = await Promise.all([
      this.reporteModel
        .find(filter)
        .sort({ creadoEn: -1 })
        .skip(skip)
        .limit(limit)
        .lean()
        .exec(),
      this.reporteModel.countDocuments(filter).exec(),
    ]);

    const publicItems: PublicReportResponseDto[] = items.map((doc) =>
      toPublicReportResponse(doc),
    );
    const totalPages = Math.ceil(total / limit);

    return {
      data: publicItems,
      meta: {
        total,
        page,
        limit,
        totalPages,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1,
      },
    };
  }

  /**
   * Obtiene un reporte completo por su ID para uso interno de servicios de backend.
   */
  async findById(id: string) {
    const reporte = await this.reporteModel.findById(id).lean().exec();
    if (!reporte) {
      throw new NotFoundException(`Reporte con id ${id} no encontrado.`);
    }
    return reporte;
  }

  /**
   * Consulta controlada del detalle completo de un reporte (incluyendo contacto y
   * ubicación registrada) restringida estrictamente al propietario o ADMINISTRADOR.
   */
  async findAuthorizedById(
    reportId: string,
    requester: { sub: string; role: GlobalRole },
  ) {
    if (!requester?.sub) {
      throw new UnauthorizedException('Identidad de usuario requerida');
    }

    if (!Types.ObjectId.isValid(reportId)) {
      throw new BadRequestException(
        'El id del reporte no es un ObjectId válido.',
      );
    }

    const reporte = await this.reporteModel.findById(reportId).lean().exec();
    if (!reporte) {
      throw new NotFoundException(`Reporte con id ${reportId} no encontrado.`);
    }

    const isOwner = reporte.usuarioId === requester.sub;
    const isAdmin = requester.role === GlobalRole.ADMINISTRADOR;

    if (!isOwner && !isAdmin) {
      throw new ForbiddenException(
        'No tienes permiso para consultar los datos privados de este reporte.',
      );
    }

    return reporte;
  }

  /**
   * Consulta todos los reportes creados por el usuario autenticado
   * (GET /api/v1/reports/mine).
   * Utiliza el índice compuesto `usuarioId_1_creadoEn_-1`.
   */
  async findByOwner(usuarioId: string) {
    if (!usuarioId) {
      throw new UnauthorizedException('Identidad de usuario requerida');
    }

    const items = await this.reporteModel
      .find({ usuarioId })
      .sort({ creadoEn: -1 })
      .lean()
      .exec();

    return {
      data: items,
      meta: {
        total: items.length,
      },
    };
  }

  /**
   * Permite al propietario de un reporte actualizar su estado cuando el caso se resuelve
   * (PATCH /api/v1/reports/:id/status).
   * - Verifica estrictamente `reporte.usuarioId === usuarioId` (extraído del JWT).
   * - No permite modificar reportes cerrados por administración ni reportes ya resueltos.
   * - Para `tipoReporte === 'PERDIDA'`: permite marcar `estadoCaso = 'REUNIDA_CON_SU_FAMILIA'`
   *   y cierra la publicación activa (`estadoPublicacion = 'CERRADO_POR_USUARIO'`).
   * - Para `tipoReporte === 'ENCONTRADA'`: permite cerrar el caso (`estadoPublicacion = 'CERRADO_POR_USUARIO'`,
   *   con opción de actualizar `estadoCaso` a `'REUNIDA_CON_SU_FAMILIA'` o conservar `'ENCONTRADA'`).
   * - Conserva intactos los avistamientos asociados en la colección `avistamientos`.
   */
  async updateOwnReportStatus(
    reportId: string,
    dto: UpdateOwnReportStatusDto,
    usuarioId: string,
  ) {
    if (!usuarioId) {
      throw new UnauthorizedException('Identidad de usuario requerida');
    }

    if (!Types.ObjectId.isValid(reportId)) {
      throw new BadRequestException('El id del reporte no es un ObjectId válido.');
    }

    const reporte = await this.reporteModel.findById(reportId).lean().exec();
    if (!reporte) {
      throw new NotFoundException(`Reporte con id ${reportId} no encontrado.`);
    }

    if (reporte.usuarioId !== usuarioId) {
      throw new ForbiddenException(
        'No tienes permiso para modificar un reporte que pertenece a otro usuario.',
      );
    }

    if (
      reporte.estadoPublicacion === EstadoPublicacion.CERRADO_POR_ADMINISTRACION
    ) {
      throw new BadRequestException(
        'No es posible modificar un reporte cerrado por moderación administrativa.',
      );
    }

    if (
      reporte.estadoPublicacion === EstadoPublicacion.CERRADO_POR_USUARIO ||
      reporte.estadoCaso === EstadoCaso.REUNIDA_CON_SU_FAMILIA
    ) {
      throw new BadRequestException(
        'El reporte ya fue marcado como resuelto o cerrado previamente.',
      );
    }

    if (!dto.estadoCaso && !dto.estadoPublicacion) {
      throw new BadRequestException(
        'Debes indicar el nuevo estado del reporte para actualizarlo.',
      );
    }

    // TAREA-S4-08 (RF-32, RB-24): Si el cliente envía explícitamente confirmacionReunificacion: false,
    // se rechaza la transición a REUNIDA_CON_SU_FAMILIA por falta de confirmación de entrega o familia.
    if (
      dto.estadoCaso === EstadoCaso.REUNIDA_CON_SU_FAMILIA &&
      dto.confirmacionReunificacion === false
    ) {
      throw new BadRequestException(
        'La transición a REUNIDA_CON_SU_FAMILIA exige confirmación expresa de la entrega o de la familia (RB-24).',
      );
    }

    let nextEstadoCaso: EstadoCaso = reporte.estadoCaso;
    let nextEstadoPublicacion: EstadoPublicacion =
      EstadoPublicacion.CERRADO_POR_USUARIO;

    if (reporte.tipoReporte === TipoReporte.PERDIDA) {
      if (
        dto.estadoCaso !== undefined &&
        dto.estadoCaso !== EstadoCaso.REUNIDA_CON_SU_FAMILIA
      ) {
        throw new BadRequestException(
          'Un reporte de mascota perdida solo puede marcarse como REUNIDA_CON_SU_FAMILIA por su propietario.',
        );
      }
      nextEstadoCaso = EstadoCaso.REUNIDA_CON_SU_FAMILIA;
      nextEstadoPublicacion = EstadoPublicacion.CERRADO_POR_USUARIO;
    } else if (reporte.tipoReporte === TipoReporte.ENCONTRADA) {
      if (
        dto.estadoCaso !== undefined &&
        dto.estadoCaso !== EstadoCaso.REUNIDA_CON_SU_FAMILIA &&
        dto.estadoCaso !== EstadoCaso.ENCONTRADA
      ) {
        throw new BadRequestException(
          'Transición de estadoCaso no permitida para un reporte de mascota encontrada.',
        );
      }
      nextEstadoCaso = dto.estadoCaso ?? reporte.estadoCaso;
      nextEstadoPublicacion = EstadoPublicacion.CERRADO_POR_USUARIO;
    }

    const updated = await this.reporteModel
      .findByIdAndUpdate(
        reportId,
        {
          $set: {
            estadoCaso: nextEstadoCaso,
            estadoPublicacion: nextEstadoPublicacion,
            actualizadoEn: new Date(),
          },
        },
        { new: true },
      )
      .lean()
      .exec();

    if (!updated) {
      throw new NotFoundException(`Reporte con id ${reportId} no encontrado.`);
    }

    return updated;
  }

  /**
   * TAREA-S4-08 (ACT-F08-05):
   * Verificación estricta de reunificación familiar (`REUNIDA_CON_SU_FAMILIA`)
   * exigiendo confirmación expresa de entrega o de la familia (RF-32, RB-24).
   * - Ni un avistamiento validado ni el cierre de una intervención pueden invocar
   *   una reunificación automática.
   * - Solo el propietario del reporte puede confirmar la entrega o reunificación familiar.
   */
  async confirmFamilyReunification(
    reportId: string,
    dto: ConfirmReunificationDto,
    usuarioId: string,
  ): Promise<Record<string, any>> {

    if (!usuarioId) {
      throw new UnauthorizedException('Identidad de usuario requerida');
    }

    if (!Types.ObjectId.isValid(reportId)) {
      throw new BadRequestException(
        'El id del reporte no es un ObjectId válido.',
      );
    }

    if (
      dto.confirmacionExpresa !== true ||
      (dto.tipoConfirmacion !== 'CONFIRMACION_FAMILIA' &&
        dto.tipoConfirmacion !== 'CONSTANCIA_ENTREGA')
    ) {
      throw new BadRequestException(
        'Para declarar la reunificación familiar (REUNIDA_CON_SU_FAMILIA) es obligatoria la confirmación expresa de la familia o constancia de entrega (RF-32, RB-24).',
      );
    }

    const reporte = await this.reporteModel.findById(reportId).lean().exec();
    if (!reporte) {
      throw new NotFoundException(`Reporte con id ${reportId} no encontrado.`);
    }

    if (reporte.usuarioId !== usuarioId) {
      throw new ForbiddenException(
        'Solo el creador del reporte puede confirmar la reunificación o entrega familiar de la mascota (RB-24).',
      );
    }

    if (
      reporte.estadoPublicacion === EstadoPublicacion.CERRADO_POR_ADMINISTRACION
    ) {
      throw new BadRequestException(
        'No es posible confirmar reunificación sobre un reporte cerrado por moderación administrativa.',
      );
    }

    if (reporte.estadoCaso === EstadoCaso.REUNIDA_CON_SU_FAMILIA) {
      throw new BadRequestException(
        'El reporte ya se encuentra registrado como REUNIDA_CON_SU_FAMILIA.',
      );
    }

    const now = new Date();
    const updated = await this.reporteModel
      .findByIdAndUpdate(
        reportId,
        {
          $set: {
            estadoCaso: EstadoCaso.REUNIDA_CON_SU_FAMILIA,
            estadoPublicacion: EstadoPublicacion.CERRADO_POR_USUARIO,
            actualizadoEn: now,
          },
        },
        { new: true },
      )
      .lean()
      .exec();

    if (!updated) {
      throw new NotFoundException(`Reporte con id ${reportId} no encontrado.`);
    }

    return {
      ...updated,
      verificacionReunificacion: {
        confirmacionExpresa: true,
        tipoConfirmacion: dto.tipoConfirmacion,
        detalleConfirmacion: dto.detalleConfirmacion?.trim() || null,
        confirmadoPor: usuarioId,
        fechaConfirmacion: now,
      },
    };
  }

  /**
   * TAREA-S4-08 (ACT-F08-04):
   * Evalúa y procesa el ciclo de vida a 90 días de los reportes activos (RF-32, CU-20, RB-25).
   * - Detecta reportes con `estadoPublicacion === 'ACTIVO'` cuya última actualización/creación
   *   cumplió o superó los 90 días para emitir aviso de confirmación de vigencia.
   * - Cuando `inactivarSinConfirmacion === true`, transiciona la publicación a `INACTIVO`
   *   conservando intacto `estadoCaso` (`PERDIDA` / `ENCONTRADA`), pues la inactividad
   *   NUNCA significa que la mascota haya sido recuperada (RB-25).
   * - Mantiene documentada la Decisión Pendiente 3 del ERS 2.2 (plazo adicional de respuesta).
   */
  async process90DayLifecycle(dto: LifecycleCheckDto = {}) {
    const now = new Date();
    const cutoff90Days = new Date(
      now.getTime() -
        ReportsService.LIFECYCLE_NOTICE_DAYS * 24 * 60 * 60 * 1000,
    );

    const eligibleFilter: FilterQuery<ReporteMascotaDocument> = {
      estadoPublicacion: EstadoPublicacion.ACTIVO,
      actualizadoEn: { $lte: cutoff90Days },
    };

    const expiredActiveReports = await this.reporteModel
      .find(eligibleFilter)
      .sort({ creadoEn: 1 })
      .lean()
      .exec();

    const inactivatedIds: string[] = [];

    if (dto.inactivarSinConfirmacion === true) {
      for (const rep of expiredActiveReports) {
        const repId = String(rep._id);
        await this.reporteModel
          .findByIdAndUpdate(
            repId,
            {
              $set: {
                // RB-25: Solo cambia estadoPublicacion a INACTIVO; estadoCaso NO se altera a REUNIDA_CON_SU_FAMILIA
                estadoPublicacion: EstadoPublicacion.INACTIVO,
                actualizadoEn: now,
              },
            },
            { new: true },
          )
          .lean()
          .exec();
        inactivatedIds.push(repId);
      }
    }

    return {
      evaluatedAt: now,
      thresholdDays: ReportsService.LIFECYCLE_NOTICE_DAYS,
      cutoffDate: cutoff90Days,
      pendingGracePeriodDecision:
        'Decisión Pendiente 3 (ERS 2.2 Sec. 5.2): El plazo adicional de respuesta tras el aviso de 90 días permanece abierto; la inactivación conserva intacto el estadoCaso (RB-25).',
      noticesPendingConfirmation: expiredActiveReports.map((rep) => ({
        reporteId: String(rep._id),
        usuarioId: rep.usuarioId,
        tipoReporte: rep.tipoReporte,
        estadoCaso: rep.estadoCaso,
        estadoPublicacion: dto.inactivarSinConfirmacion
          ? EstadoPublicacion.INACTIVO
          : rep.estadoPublicacion,
        creadoEn: rep.creadoEn,
        actualizadoEn: rep.actualizadoEn,
        noticeMessage:
          'Han transcurrido 90 días desde la última confirmación de este reporte. Confirma si la búsqueda continúa activa.',
      })),
      meta: {
        totalReached90Days: expiredActiveReports.length,
        totalInactivated: inactivatedIds.length,
        inactivatedIds,
      },
    };
  }

  /**
   * TAREA-S4-08 (ACT-F08-04):
   * Permite al creador confirmar que la búsqueda continúa o reactivar un reporte
   * que pasó a condición `INACTIVO` por el ciclo de 90 días (RF-32, RB-25).
   * - PROHÍBE estrictamente reactivar reportes cerrados definitivamente por
   *   moderación administrativa (`CERRADO_POR_ADMINISTRACION`) o por reunificación
   *   familiar confirmada (`REUNIDA_CON_SU_FAMILIA` / `CERRADO_POR_USUARIO`).
   */
  async confirmContinueOrReactivate(reportId: string, usuarioId: string) {
    if (!usuarioId) {
      throw new UnauthorizedException('Identidad de usuario requerida');
    }

    if (!Types.ObjectId.isValid(reportId)) {
      throw new BadRequestException(
        'El id del reporte no es un ObjectId válido.',
      );
    }

    const reporte = await this.reporteModel.findById(reportId).lean().exec();
    if (!reporte) {
      throw new NotFoundException(`Reporte con id ${reportId} no encontrado.`);
    }

    if (reporte.usuarioId !== usuarioId) {
      throw new ForbiddenException(
        'No tienes permiso para reactivar o confirmar un reporte de otro usuario.',
      );
    }

    if (
      reporte.estadoPublicacion === EstadoPublicacion.CERRADO_POR_ADMINISTRACION
    ) {
      throw new BadRequestException(
        'No está permitido reactivar un reporte cerrado definitivamente por moderación administrativa (RF-32, RB-25).',
      );
    }

    if (
      reporte.estadoCaso === EstadoCaso.REUNIDA_CON_SU_FAMILIA ||
      reporte.estadoPublicacion === EstadoPublicacion.CERRADO_POR_USUARIO
    ) {
      throw new BadRequestException(
        'No está permitido reactivar un reporte cerrado definitivamente por reunificación o resolución del propietario (RF-32, RB-25).',
      );
    }

    const now = new Date();
    const updated = await this.reporteModel
      .findByIdAndUpdate(
        reportId,
        {
          $set: {
            estadoPublicacion: EstadoPublicacion.ACTIVO,
            actualizadoEn: now,
          },
        },
        { new: true },
      )
      .lean()
      .exec();

    if (!updated) {
      throw new NotFoundException(`Reporte con id ${reportId} no encontrado.`);
    }

    return updated;
  }
}

