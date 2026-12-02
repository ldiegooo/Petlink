import {
  Injectable,
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  Optional,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import {
  DenunciaRetiroIndebido,
  DenunciaRetiroIndebidoDocument,
} from './schemas/denuncia-retiro-indebido.schema';
import { CreateUnlawfulRemovalDto } from './dto/create-unlawful-removal.dto';
import { ReviewUnlawfulRemovalDto } from './dto/review-unlawful-removal.dto';
import {
  EstadoRecepcionRetiroIndebido,
  EstadoRevisionRetiroIndebido,
} from './enums/unlawful-removal.enums';
import { UserCrossValidationService } from '../reports/services/user-cross-validation.service';
import { assertOwnedModerationEvidences } from '../reports/moderation-evidence.policy';

@Injectable()
export class UnlawfulRemovalsService {
  constructor(
    @InjectModel(DenunciaRetiroIndebido.name)
    private readonly unlawfulRemovalModel: Model<DenunciaRetiroIndebidoDocument>,
    private readonly userValidationService: UserCrossValidationService,
    @Optional()
    private readonly configService?: ConfigService,
  ) {}

  /**
   * TAREA-S4-06 (ACT-F11-03):
   * Registro confidencial de denuncia por retiro o traslado indebido (RF-30, CU-18, RB-26).
   * - Permite señalar a una persona con o sin cuenta en PETLINK.
   * - Si se indica un `usuarioId` de la persona señalada, NO se expone jamás al denunciante
   *   ni se valida públicamente para evitar enumeración de cuentas de terceros.
   * - Valida que todas las evidencias pertenezcan al almacenamiento autorizado de PETLINK.
   * - Devuelve al denunciante únicamente el acuse confidencial de estado general.
   */
  async create(dto: CreateUnlawfulRemovalDto, denuncianteId: string) {
    if (!denuncianteId) {
      throw new UnauthorizedException('Identidad de usuario requerida');
    }

    const supabaseUrl =
      this.configService?.get<string>('SUPABASE_URL') ??
      process.env.SUPABASE_URL;
    const validatedEvidences = assertOwnedModerationEvidences(
      dto.evidencias,
      denuncianteId,
      supabaseUrl,
    );

    const userExists =
      await this.userValidationService.validateUserExists(denuncianteId);
    if (!userExists) {
      throw new NotFoundException(
        `El usuario con id ${denuncianteId} no existe en PostgreSQL.`,
      );
    }

    const now = new Date();
    const nuevaDenuncia = new this.unlawfulRemovalModel({
      denuncianteId,
      personaSenalada: {
        usuarioId: dto.personaSenalada.usuarioId?.trim() || null,
        descripcion: dto.personaSenalada.descripcion.trim(),
      },
      descripcion: dto.descripcion.trim(),
      fechaEvento: new Date(dto.fechaEvento),
      ubicacion: dto.ubicacion,
      evidencias: validatedEvidences,
      estadoRecepcion: EstadoRecepcionRetiroIndebido.RECIBIDA,
      estadoRevision: EstadoRevisionRetiroIndebido.PENDIENTE,
      estadoResolucion: 'SIN_RESOLVER',
      revision: {
        revisadoPor: null,
        fechaRevision: null,
        observaciones: null,
      },
      creadoEn: now,
      actualizadoEn: now,
      versionEsquema: 1,
    });

    const guardada = await nuevaDenuncia.save();
    return this.toReporterStatusView(guardada.toObject());
  }

  /**
   * TAREA-S4-06 (ACT-F11-04):
   * Consulta por el denunciante del estado de sus denuncias por retiro indebido (RF-30, RB-26).
   * PRIVACIDAD ESTRICTA (RB-26):
   * - El denunciante solo consulta el estado general (`estadoRecepcion: RECIBIDA`,
   *   `estadoRevision: PENDIENTE | EN_REVISION`) y fechas.
   * - Se excluyen `personaSenalada`, `evidencias`, `ubicacion`, `revision` interna
   *   y cualquier dato sensible o reservado de terceros.
   */
  async findMine(denuncianteId: string) {
    if (!denuncianteId) {
      throw new UnauthorizedException('Identidad de usuario requerida');
    }

    const items = await this.unlawfulRemovalModel
      .find({ denuncianteId })
      .sort({ creadoEn: -1 })
      .lean()
      .exec();

    return {
      data: items.map((item) => this.toReporterStatusView(item)),
      meta: {
        total: items.length,
      },
    };
  }

  /**
   * Consulta individual de estado para el propio denunciante.
   * Garantiza que ningún tercero pueda consultar denuncias ajenas y que el denunciante
   * solo reciba la proyección confidencial de estado.
   */
  async findOneStatusForReporter(id: string, denuncianteId: string) {
    if (!denuncianteId) {
      throw new UnauthorizedException('Identidad de usuario requerida');
    }

    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException(
        'El id de la denuncia no es un ObjectId válido.',
      );
    }

    const item = await this.unlawfulRemovalModel.findById(id).lean().exec();
    if (!item) {
      throw new NotFoundException(`Denuncia con id ${id} no encontrada.`);
    }

    if (item.denuncianteId !== denuncianteId) {
      throw new ForbiddenException(
        'No tienes permiso para consultar el estado de una denuncia privada de otro usuario.',
      );
    }

    return this.toReporterStatusView(item);
  }

  /**
   * Consulta reservada exclusivamente para la Administración Central (RF-30, RB-26).
   * Permite visualizar el contenido y evidencias para iniciar su revisión.
   */
  async findAllForAdmin(status?: string) {
    const validStatuses = Object.values(
      EstadoRevisionRetiroIndebido,
    ) as string[];
    if (status && !validStatuses.includes(status)) {
      throw new BadRequestException(
        'status debe ser PENDIENTE o EN_REVISION.',
      );
    }

    const filter = status
      ? { estadoRevision: status as EstadoRevisionRetiroIndebido }
      : {};

    const items = await this.unlawfulRemovalModel
      .find(filter)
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
   * Inicia o actualiza el estado de revisión administrativa (`PENDIENTE`, `EN_REVISION`).
   * Respeta la Decisión Pendiente 2 del ERS 2.2 al no emitir dictámenes definitivos
   * (`PROCEDENTE` / `NO_PROCEDENTE`) hasta que se definan formalmente los perfiles facultados.
   */
  async updateReviewStatus(
    id: string,
    dto: ReviewUnlawfulRemovalDto,
    adminId: string,
  ) {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException(
        'El id de la denuncia no es un ObjectId válido.',
      );
    }

    const now = new Date();
    const updated = await this.unlawfulRemovalModel
      .findByIdAndUpdate(
        id,
        {
          $set: {
            estadoRevision: dto.estadoRevision,
            revision: {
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
      throw new NotFoundException(`Denuncia con id ${id} no encontrada.`);
    }

    return updated;
  }

  /**
   * Proyección confidencial para el denunciante (RB-26):
   * Expone únicamente estado general y marcas temporales, omitiendo datos de terceros,
   * personaSenalada, evidencias, ubicación exacta y notas internas de revisión.
   */
  private toReporterStatusView(doc: Record<string, any>) {
    return {
      _id: doc._id,
      id: String(doc._id),
      estadoRecepcion:
        doc.estadoRecepcion ?? EstadoRecepcionRetiroIndebido.RECIBIDA,
      estadoRevision:
        doc.estadoRevision ?? EstadoRevisionRetiroIndebido.PENDIENTE,
      fechaEvento: doc.fechaEvento,
      creadoEn: doc.creadoEn,
      actualizadoEn: doc.actualizadoEn,
    };
  }
}
