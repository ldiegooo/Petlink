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
import { UpdateOwnReportStatusDto } from './dto/update-report-status.dto';
import { UserCrossValidationService } from './services/user-cross-validation.service';
import { TipoReporte } from './enums/report-type.enum';
import { EstadoCaso } from './enums/case-status.enum';
import { EstadoPublicacion } from './enums/publication-status.enum';

@Injectable()
export class ReportsService {
  private readonly logger = new Logger(ReportsService.name);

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

    // Filtro por especie
    if (especie) {
      filter['mascota.especie'] = { $regex: new RegExp(`^${especie.trim()}$`, 'i') };
    }

    // Búsqueda por texto descriptivo en descripción, ubicación/contacto, nombre o raza
    if (texto && texto.trim() !== '') {
      const searchRegex = new RegExp(texto.trim(), 'i');
      const textOr = [
        { descripcion: { $regex: searchRegex } },
        { contactoReferencia: { $regex: searchRegex } },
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

    const totalPages = Math.ceil(total / limit);

    return {
      data: items,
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
   * Obtiene un reporte por su ID
   */
  async findById(id: string) {
    const reporte = await this.reporteModel.findById(id).lean().exec();
    if (!reporte) {
      throw new NotFoundException(`Reporte con id ${id} no encontrado.`);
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
}
