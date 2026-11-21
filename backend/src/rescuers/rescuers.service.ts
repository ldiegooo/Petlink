import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import {
  lockRescuerRequestRow,
  lockUserRow,
  runSerializableTransaction,
} from '../prisma/prisma-concurrency.util';
import type {
  GlobalRole,
  RescuerRequestStatus,
} from '../generated/prisma/enums';
import type { AuthenticatedUser } from '../auth/jwt-auth.guard';
import { SupabaseJwtVerifier } from '../auth/supabase-jwt.verifier';
import type { CreateRescuerRequestDto } from './dto/create-rescuer-request.dto';
import type { ReviewRescuerRequestDto } from './dto/review-rescuer-request.dto';
import {
  assertOwnedRescuerInePath,
  parseStoredRescuerInePath,
} from './rescuer-ine.policy';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const INE_SIGNED_URL_EXPIRES_IN_SECONDS = 60;

/**
 * Token opcional para inyectar un generador de URLs firmadas en pruebas
 * sin realizar llamadas de red a Supabase Storage.
 */
export const SUPABASE_STORAGE_SIGNER = Symbol('SUPABASE_STORAGE_SIGNER');

export type StorageSignerFn = (params: {
  origin: string;
  serviceRoleKey: string;
  bucket: string;
  objectPath: string;
  expiresIn: number;
}) => Promise<string>;

/**
 * Máquina de estados explícita para solicitudes de rol global RESCATISTA (RF-25, RB-20):
 * - PENDIENTE -> APROBADA | RECHAZADA
 * - APROBADA -> SUSPENDIDA | REVOCADA
 * - SUSPENDIDA -> APROBADA | REVOCADA
 * - RECHAZADA -> (terminal para ese registro; el usuario puede crear otra solicitud)
 * - REVOCADA -> (terminal definitivo e irreversible; bloquea nuevas solicitudes)
 */
export const ALLOWED_RESCUER_REQUEST_TRANSITIONS: Record<
  RescuerRequestStatus,
  readonly RescuerRequestStatus[]
> = {
  PENDIENTE: ['APROBADA', 'RECHAZADA'],
  APROBADA: ['SUSPENDIDA', 'REVOCADA'],
  SUSPENDIDA: ['APROBADA', 'REVOCADA'],
  RECHAZADA: [],
  REVOCADA: [],
};

/**
 * Proyección de solicitudes de rescatista para el propio usuario solicitante.
 * JAMÁS incluye `inePath` (el acceso al INE es exclusivo mediante URL firmada para admin).
 */
export const RESCUER_REQUEST_OWNER_SELECT = {
  id: true,
  userId: true,
  phone: true,
  motivation: true,
  experience: true,
  status: true,
  reviewedAt: true,
  createdAt: true,
  updatedAt: true,
  reviews: {
    select: {
      id: true,
      previousStatus: true,
      newStatus: true,
      reason: true,
      createdAt: true,
    },
    orderBy: { createdAt: 'desc' as const },
  },
} as const;

/**
 * Proyección de solicitudes de rescatista para el Administrador.
 * JAMÁS incluye `inePath` en respuestas normales; el documento se consulta
 * exclusivamente mediante `GET /api/v1/admin/rescuers/:id/ine-url`.
 */
export const RESCUER_REQUEST_ADMIN_SELECT = {
  id: true,
  userId: true,
  phone: true,
  motivation: true,
  experience: true,
  status: true,
  reviewedAt: true,
  createdAt: true,
  updatedAt: true,
  user: {
    select: {
      id: true,
      email: true,
      role: true,
      isActive: true,
      profile: {
        select: {
          firstName: true,
          lastName: true,
          phone: true,
        },
      },
    },
  },
  reviews: {
    select: {
      id: true,
      requestId: true,
      reviewerId: true,
      previousStatus: true,
      newStatus: true,
      reason: true,
      createdAt: true,
    },
    orderBy: { createdAt: 'desc' as const },
  },
} as const;

const EXPECTED_RESCUER_REQUEST_UNIQUE_TARGETS = [
  'rescuer_requests_one_active_per_user_idx',
  'rescuer_requests_userid_key',
  'rescuer_requests',
  'rescuerrequest',
  'userid',
] as const;

@Injectable()
export class RescuersService {
  private readonly logger = new Logger(RescuersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
    @Optional()
    @Inject(SUPABASE_STORAGE_SIGNER)
    private readonly injectedSigner?: StorageSignerFn,
  ) {}

  /**
   * Solicitud del rol global RESCATISTA (POST /api/v1/rescuers/request).
   * - Valida `inePath` en bucket privado `rescuers-ine/<user.sub>/<uuid>.<ext>`.
   * - Bloquea primero la fila de `User` (`SELECT ... FOR UPDATE`).
   * - Exige que `Profile.firstName` y `Profile.lastName` estén completos en PostgreSQL (RF-25).
   * - Impide nuevas solicitudes si existe una previa en `REVOCADA` (403, RB-20),
   *   `SUSPENDIDA` (403), `PENDIENTE` (409) o `APROBADA` (409).
   * - Respuesta excluye `inePath`.
   */
  async createRequest(dto: CreateRescuerRequestDto, user: AuthenticatedUser) {
    const validatedInePath = assertOwnedRescuerInePath(dto.inePath, user.sub);

    return runSerializableTransaction(
      this.prisma,
      async (tx) => {
        // 1. Bloqueo exclusivo sobre la fila de User
        await lockUserRow(tx, user.userId);

        const dbUser = await tx.user.findUnique({
          where: { id: user.userId },
          select: {
            id: true,
            role: true,
            isActive: true,
            profile: {
              select: {
                firstName: true,
                lastName: true,
              },
            },
          },
        });

        if (!dbUser || !dbUser.isActive) {
          throw new ForbiddenException('Usuario inactivo o no encontrado');
        }

        // 2. Verificar que Profile tenga firstName y lastName completos (RF-25)
        const firstName = dbUser.profile?.firstName?.trim() ?? '';
        const lastName = dbUser.profile?.lastName?.trim() ?? '';
        if (firstName.length === 0 || lastName.length === 0) {
          throw new BadRequestException(
            'Su perfil está incompleto: debe contar con nombre y apellidos registrados en su perfil antes de solicitar el rol de rescatista (RF-25)',
          );
        }

        // 3. Revisar solicitudes previas del usuario (incluyendo REVOCADA permanente)
        const existingRequests = await tx.rescuerRequest.findMany({
          where: { userId: user.userId },
          select: { id: true, status: true },
        });

        if (existingRequests.some((r) => r.status === 'REVOCADA')) {
          throw new ForbiddenException(
            'Su permiso de rescatista fue revocado definitivamente y no puede volver a solicitarse (RB-20)',
          );
        }

        if (existingRequests.some((r) => r.status === 'SUSPENDIDA')) {
          throw new ForbiddenException(
            'Su estatus de rescatista se encuentra bajo suspensión administrativa temporal (RB-20)',
          );
        }

        if (dbUser.role !== 'USUARIO') {
          throw new ConflictException(
            `No puede solicitar el rol RESCATISTA porque su cuenta ya posee el rol ${dbUser.role}`,
          );
        }

        if (
          existingRequests.some(
            (r) => r.status === 'PENDIENTE' || r.status === 'APROBADA',
          )
        ) {
          throw new ConflictException(
            'Ya cuenta con una solicitud de rescatista pendiente o aprobada',
          );
        }

        return tx.rescuerRequest.create({
          data: {
            userId: user.userId,
            phone: dto.phone,
            inePath: validatedInePath,
            motivation: dto.motivation,
            experience: dto.experience ?? null,
            status: 'PENDIENTE',
          },
          select: RESCUER_REQUEST_OWNER_SELECT,
        });
      },
      {
        expectedUniqueTargets: EXPECTED_RESCUER_REQUEST_UNIQUE_TARGETS,
        uniqueConflictMessage:
          'Ya cuenta con una solicitud de rescatista activa o pendiente',
        logger: this.logger,
        operationErrorMessage:
          'No fue posible registrar la solicitud de rescatista en este momento.',
      },
    );
  }

  /**
   * Consulta el historial propio de solicitudes de rescatista
   * (GET /api/v1/rescuers/requests/mine).
   * - Permitido también cuando el rol global fue suspendido o revocado.
   * - Excluye `inePath`.
   */
  async findMine(user: AuthenticatedUser) {
    try {
      return await this.prisma.rescuerRequest.findMany({
        where: { userId: user.userId },
        select: RESCUER_REQUEST_OWNER_SELECT,
        orderBy: { createdAt: 'desc' },
      });
    } catch {
      this.logger.error('Error al consultar solicitudes propias de rescatista');
      throw new ServiceUnavailableException(
        'No fue posible consultar sus solicitudes en este momento.',
      );
    }
  }

  /**
   * Listado administrativo de solicitudes de rescatista
   * (GET /api/v1/admin/rescuers/requests).
   * - Exclusivo para ADMINISTRADOR.
   * - Excluye `inePath`.
   */
  async findAllForAdmin(statusFilter?: string) {
    const validStatuses: readonly string[] = [
      'PENDIENTE',
      'APROBADA',
      'RECHAZADA',
      'SUSPENDIDA',
      'REVOCADA',
    ];
    if (statusFilter !== undefined && !validStatuses.includes(statusFilter)) {
      throw new BadRequestException('Filtro de estado de solicitud inválido');
    }

    try {
      return await this.prisma.rescuerRequest.findMany({
        where: statusFilter
          ? { status: statusFilter as RescuerRequestStatus }
          : undefined,
        select: RESCUER_REQUEST_ADMIN_SELECT,
        orderBy: { createdAt: 'asc' },
      });
    } catch {
      this.logger.error('Error al listar solicitudes de rescatista para admin');
      throw new ServiceUnavailableException(
        'No fue posible consultar las solicitudes de rescatista en este momento.',
      );
    }
  }

  /**
   * Revisión administrativa de solicitud de rescatista
   * (PATCH /api/v1/admin/rescuers/:id/review).
   * Orden estricto de bloqueo y ejecución dentro de la transacción:
   * 1. Primera lectura ligera de la solicitud SOLO para identificar `userId`.
   * 2. Bloquea primero `User` (`SELECT ... FOR UPDATE`).
   * 3. Vuelve a consultar y bloquea la solicitud (`RescuerRequest`) antes de
   *    validar su estado y modificarla.
   * 4. Registra la revisión en `RescuerRequestReview` y sincroniza `User.role`
   *    conservando `User.isActive = true` (RB-20) y sin mutar `ShelterAffiliation`.
   */
  async reviewRequest(
    requestId: string,
    dto: ReviewRescuerRequestDto,
    admin: AuthenticatedUser,
  ) {
    if (!UUID_REGEX.test(requestId)) {
      throw new BadRequestException('Identificador de solicitud inválido');
    }

    const trimmedReason =
      typeof dto.reason === 'string' && dto.reason.trim().length > 0
        ? dto.reason.trim()
        : undefined;

    if (
      (dto.status === 'RECHAZADA' ||
        dto.status === 'SUSPENDIDA' ||
        dto.status === 'REVOCADA') &&
      (!trimmedReason || trimmedReason.length < 10)
    ) {
      throw new BadRequestException(
        'Debe proporcionar un motivo de al menos 10 caracteres para rechazar, suspender o revocar el rol de rescatista',
      );
    }

    return runSerializableTransaction(
      this.prisma,
      async (tx) => {
        // Paso 1: Primera lectura ligera de la solicitud SOLO para identificar el `userId`
        const lookup = await tx.rescuerRequest.findUnique({
          where: { id: requestId },
          select: { id: true, userId: true },
        });

        if (!lookup) {
          throw new NotFoundException('Solicitud de rescatista no encontrada');
        }

        // Paso 2: Bloquear primero `User` (orden canónico: User -> RescuerRequest)
        await lockUserRow(tx, lookup.userId);

        const targetUser = await tx.user.findUnique({
          where: { id: lookup.userId },
          select: { id: true, role: true, isActive: true },
        });

        if (!targetUser) {
          throw new NotFoundException('Usuario solicitante no encontrado');
        }

        if (targetUser.role === 'ADMINISTRADOR') {
          throw new ConflictException(
            'No se puede modificar el rol de una cuenta ADMINISTRADOR mediante solicitudes de rescatista',
          );
        }

        // Paso 3: Bloquear y volver a consultar la solicitud antes de validar su estado
        await lockRescuerRequestRow(tx, requestId);

        const currentRequest = await tx.rescuerRequest.findUnique({
          where: { id: requestId },
          select: { id: true, userId: true, status: true },
        });

        if (!currentRequest) {
          throw new NotFoundException('Solicitud de rescatista no encontrada');
        }

        if (currentRequest.status === dto.status) {
          throw new ConflictException(
            `La solicitud ya se encuentra en estado ${dto.status}`,
          );
        }

        const allowedNext =
          ALLOWED_RESCUER_REQUEST_TRANSITIONS[currentRequest.status] ?? [];
        if (!allowedNext.includes(dto.status)) {
          throw new BadRequestException(
            `Transición de estado no permitida: ${currentRequest.status} -> ${dto.status}`,
          );
        }

        const now = new Date();

        // Actualización condicional atómica sobre `rescuer_requests`
        const updateResult = await tx.rescuerRequest.updateMany({
          where: { id: requestId, status: currentRequest.status },
          data: {
            status: dto.status,
            reviewedAt: now,
          },
        });

        if (updateResult.count === 0) {
          throw new ConflictException(
            'El estado de la solicitud fue modificado concurrentemente por otro administrador',
          );
        }

        // Paso 4: Registrar auditoría inmutable en `RescuerRequestReview`
        const review = await tx.rescuerRequestReview.create({
          data: {
            requestId,
            reviewerId: admin.userId,
            previousStatus: currentRequest.status,
            newStatus: dto.status,
            reason: trimmedReason ?? null,
          },
        });

        // Paso 5: Sincronizar `User.role` conservando `User.isActive` (RB-20)
        const targetRole: GlobalRole =
          dto.status === 'APROBADA' ? 'RESCATISTA' : 'USUARIO';

        await tx.user.update({
          where: { id: targetUser.id },
          data: { role: targetRole },
        });

        const updatedRequest = await tx.rescuerRequest.findUnique({
          where: { id: requestId },
          select: RESCUER_REQUEST_ADMIN_SELECT,
        });

        return {
          request: updatedRequest,
          review,
        };
      },
      {
        logger: this.logger,
        operationErrorMessage:
          'No fue posible procesar la revisión de la solicitud de rescatista.',
      },
    );
  }

  /**
   * Genera una URL firmada efímera (60 s) para que un ADMINISTRADOR visualice
   * el documento INE almacenado en el bucket privado `rescuers-ine`
   * (GET /api/v1/admin/rescuers/:id/ine-url).
   * - Nunca devuelve `inePath` crudo ni URLs públicas (`/object/public/`).
   */
  async getIneSignedUrl(requestId: string): Promise<{
    requestId: string;
    expiresIn: number;
    signedUrl: string;
  }> {
    if (!UUID_REGEX.test(requestId)) {
      throw new BadRequestException('Identificador de solicitud inválido');
    }

    let record: { id: string; inePath: string } | null;
    try {
      record = await this.prisma.rescuerRequest.findUnique({
        where: { id: requestId },
        select: { id: true, inePath: true },
      });
    } catch {
      this.logger.error('Error al consultar ruta INE en PostgreSQL');
      throw new ServiceUnavailableException(
        'No fue posible consultar el documento INE en este momento.',
      );
    }

    if (!record) {
      throw new NotFoundException('Solicitud de rescatista no encontrada');
    }

    const { bucket, objectPath } = parseStoredRescuerInePath(record.inePath);

    const issuer = SupabaseJwtVerifier.resolveIssuer(
      this.configService.get<string>('SUPABASE_URL'),
    );
    const serviceRoleKey = this.configService
      .get<string>('SUPABASE_SERVICE_ROLE_KEY')
      ?.trim();

    if (!issuer || !serviceRoleKey) {
      this.logger.error(
        'Configuración incompleta para firmar acceso privado a Storage (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY)',
      );
      throw new ServiceUnavailableException(
        'El servicio de almacenamiento privado no está configurado en el servidor.',
      );
    }

    const origin = issuer.replace(/\/auth\/v1$/, '');
    const signer: StorageSignerFn =
      this.injectedSigner ?? RescuersService.defaultSupabaseStorageSigner;

    try {
      const signedUrl = await signer({
        origin,
        serviceRoleKey,
        bucket,
        objectPath,
        expiresIn: INE_SIGNED_URL_EXPIRES_IN_SECONDS,
      });

      RescuersService.assertValidIneSignedUrl(
        signedUrl,
        origin,
        bucket,
        objectPath,
      );

      return {
        requestId: record.id,
        expiresIn: INE_SIGNED_URL_EXPIRES_IN_SECONDS,
        signedUrl,
      };
    } catch {
      this.logger.error('No fue posible generar la URL firmada del INE');
      throw new ServiceUnavailableException(
        'No fue posible generar el acceso temporal al documento INE.',
      );
    }
  }

  /**
   * Valida que la URL firmada pertenezca exactamente al `origin` de Supabase,
   * utilice el endpoint `/storage/v1/object/sign/<bucket>/<objectPath>`,
   * incluya un token firmado en query y nunca sea una URL pública.
   */
  static assertValidIneSignedUrl(
    signedUrl: unknown,
    expectedOrigin: string,
    expectedBucket: string,
    expectedObjectPath: string,
  ): void {
    if (typeof signedUrl !== 'string' || signedUrl.trim().length === 0) {
      throw new Error('Empty signed URL');
    }
    if (signedUrl.includes('/object/public/') || signedUrl.includes('..')) {
      throw new Error('Public or traversal URL is not allowed');
    }

    let parsed: URL;
    try {
      parsed = new URL(signedUrl);
    } catch {
      throw new Error('Malformed signed URL');
    }

    if (parsed.origin !== expectedOrigin) {
      throw new Error('Signed URL origin mismatch');
    }

    const expectedPathname = `/storage/v1/object/sign/${expectedBucket}/${expectedObjectPath}`;
    if (parsed.pathname !== expectedPathname) {
      throw new Error('Signed URL bucket or object path mismatch');
    }

    const tokenParam = parsed.searchParams.get('token');
    if (!tokenParam || tokenParam.trim().length === 0) {
      throw new Error('Signed URL missing signature token parameter');
    }
  }

  private static async defaultSupabaseStorageSigner({
    origin,
    serviceRoleKey,
    bucket,
    objectPath,
    expiresIn,
  }: {
    origin: string;
    serviceRoleKey: string;
    bucket: string;
    objectPath: string;
    expiresIn: number;
  }): Promise<string> {
    const endpoint = `${origin}/storage/v1/object/sign/${bucket}/${objectPath}`;
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: serviceRoleKey,
        Authorization: `Bearer ${serviceRoleKey}`,
      },
      body: JSON.stringify({ expiresIn }),
      signal: AbortSignal.timeout(5000),
    });

    if (!response.ok) {
      throw new Error(`Storage sign failed with status ${response.status}`);
    }

    const payload = (await response.json()) as { signedURL?: string };
    if (!payload.signedURL || typeof payload.signedURL !== 'string') {
      throw new Error('Missing signedURL in storage response');
    }

    return payload.signedURL.startsWith('http')
      ? payload.signedURL
      : `${origin}/storage/v1${payload.signedURL}`;
  }
}
