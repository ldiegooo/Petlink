import {
  Injectable,
  BadRequestException,
  NotFoundException,
  Optional,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import {
  ReporteMaltrato,
  ReporteMaltratoDocument,
} from './schemas/reporte-maltrato.schema';
import { CreateAbuseReportDto } from './dto/create-abuse-report.dto';
import { ModerateAbuseReportDto } from './dto/moderate-abuse-report.dto';
import { EstadoRevisionMaltrato } from './enums/abuse-report-status.enum';
import { UserCrossValidationService } from '../reports/services/user-cross-validation.service';
import { assertOwnedModerationEvidences } from '../reports/moderation-evidence.policy';

@Injectable()
export class AbuseReportsService {
  constructor(
    @InjectModel(ReporteMaltrato.name)
    private readonly abuseReportModel: Model<ReporteMaltratoDocument>,
    private readonly userValidationService: UserCrossValidationService,
    @Optional()
    private readonly configService?: ConfigService,
  ) {}

  /**
   * TAREA-S4-05 (ACT-F11-01):
   * Registra una denuncia de maltrato animal por usuario autenticado (RF-22, CU-11).
   * Valida la existencia del usuario en PostgreSQL, verifica que las evidencias
   * pertenezcan a Supabase Storage de PETLINK dentro de la carpeta del usuario
   * y genera timestamps inmutables en servidor.
   */
  async create(dto: CreateAbuseReportDto, usuarioId: string) {
    if (!usuarioId) {
      throw new UnauthorizedException('Identidad de usuario requerida');
    }

    const supabaseUrl =
      this.configService?.get<string>('SUPABASE_URL') ??
      process.env.SUPABASE_URL;
    const validatedEvidences = assertOwnedModerationEvidences(
      dto.evidencias,
      usuarioId,
      supabaseUrl,
    );

    const userExists =
      await this.userValidationService.validateUserExists(usuarioId);
    if (!userExists) {
      throw new NotFoundException(
        `El usuario con id ${usuarioId} no existe en PostgreSQL.`,
      );
    }

    const now = new Date();
    const fechaReporte = dto.fechaReporte ? new Date(dto.fechaReporte) : now;

    const nuevoReporte = new this.abuseReportModel({
      usuarioId,
      descripcion: dto.descripcion.trim(),
      tipoSituacion: dto.tipoSituacion?.trim() || null,
      ubicacion: dto.ubicacion,
      fechaReporte,
      evidencias: validatedEvidences,
      estadoRevision: EstadoRevisionMaltrato.PENDIENTE,
      moderacion: {
        revisadoPor: null,
        fechaRevision: null,
        observaciones: null,
      },
      creadoEn: now,
      actualizadoEn: now,
      versionEsquema: 1,
    });

    const guardado = await nuevoReporte.save();
    return guardado.toObject();
  }

  /**
   * Consulta las denuncias de maltrato enviadas por el propio usuario autenticado.
   * Utiliza el índice compuesto `usuarioId_1_creadoEn_-1`.
   */
  async findByUser(usuarioId: string) {
    if (!usuarioId) {
      throw new UnauthorizedException('Identidad de usuario requerida');
    }

    const items = await this.abuseReportModel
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
   * TAREA-S4-05 (ACT-F11-02):
   * Consulta global de denuncias de maltrato para la Administración Central (RF-23).
   * Utiliza el índice compuesto `estadoRevision_1_fechaReporte_-1`.
   */
  async findAllForAdmin(status?: string) {
    const validStatuses = Object.values(EstadoRevisionMaltrato) as string[];
    if (status && !validStatuses.includes(status)) {
      throw new BadRequestException(
        'status debe ser PENDIENTE, EN_REVISION, ATENDIDO o DESCARTADO.',
      );
    }

    const filter = status
      ? { estadoRevision: status as EstadoRevisionMaltrato }
      : {};

    const items = await this.abuseReportModel
      .find(filter)
      .sort({ fechaReporte: -1 })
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
   * TAREA-S4-05 (ACT-F11-02):
   * Moderación de denuncia de maltrato animal por la Administración Central
   * (PENDIENTE, EN_REVISION, ATENDIDO, DESCARTADO) (RF-23, CU-11).
   */
  async moderate(
    reportId: string,
    dto: ModerateAbuseReportDto,
    adminId: string,
  ) {
    if (!Types.ObjectId.isValid(reportId)) {
      throw new BadRequestException(
        'El id de la denuncia de maltrato no es un ObjectId válido.',
      );
    }

    const now = new Date();
    const updated = await this.abuseReportModel
      .findByIdAndUpdate(
        reportId,
        {
          $set: {
            estadoRevision: dto.estadoRevision,
            moderacion: {
              revisadoPor: adminId,
              fechaRevision: now,
              observaciones: dto.observaciones?.trim() || null,
            },
            actualizadoEn: now,
          },
        },
        { new: true },
      )
      .lean()
      .exec();

    if (!updated) {
      throw new NotFoundException(
        `Denuncia de maltrato con id ${reportId} no encontrada.`,
      );
    }

    return updated;
  }
}
