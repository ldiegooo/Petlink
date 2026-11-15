import {
  Injectable,
  UnauthorizedException,
  NotFoundException,
  Logger,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, FilterQuery } from 'mongoose';
import {
  ReporteMascota,
  ReporteMascotaDocument,
} from './schemas/reporte-mascota.schema';
import { CreateReportDto } from './dto/create-report.dto';
import { QueryReportsDto, TipoReporteFiltro } from './dto/query-reports.dto';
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
    const { tipo, especie, texto, page = 1, limit = 10 } = queryDto;

    const filter: FilterQuery<ReporteMascotaDocument> = {
      estadoPublicacion: EstadoPublicacion.ACTIVO,
    };

    // Filtro por tipo de reporte: acepta 'lost' / 'found' o 'PERDIDA' / 'ENCONTRADA'
    if (tipo) {
      if (
        tipo.toLowerCase() === TipoReporteFiltro.LOST ||
        tipo.toUpperCase() === TipoReporte.PERDIDA
      ) {
        filter.tipoReporte = TipoReporte.PERDIDA;
      } else if (
        tipo.toLowerCase() === TipoReporteFiltro.FOUND ||
        tipo.toUpperCase() === TipoReporte.ENCONTRADA
      ) {
        filter.tipoReporte = TipoReporte.ENCONTRADA;
      }
    }

    // Filtro por especie
    if (especie) {
      filter['mascota.especie'] = { $regex: new RegExp(`^${especie.trim()}$`, 'i') };
    }

    // Búsqueda por texto descriptivo en descripción, nombre o raza
    if (texto && texto.trim() !== '') {
      const searchRegex = new RegExp(texto.trim(), 'i');
      filter.$or = [
        { descripcion: { $regex: searchRegex } },
        { 'mascota.nombre': { $regex: searchRegex } },
        { 'mascota.raza': { $regex: searchRegex } },
        { 'mascota.color': { $regex: searchRegex } },
        { 'mascota.caracteristicasDistintivas': { $regex: searchRegex } },
      ];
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
}
