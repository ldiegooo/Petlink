import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

export interface UserCrossValidationResult {
  exists: boolean;
  user?: {
    id: string;
    email?: string;
  };
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@Injectable()
export class UserCrossValidationService {
  private readonly logger = new Logger(UserCrossValidationService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Comprueba que el UID de Supabase (claim `sub` del JWT) corresponda a un
   * usuario existente y activo en PostgreSQL (`public.users.supabaseUid`).
   * Si ocurre un error de conexión a la base de datos, lanza ServiceUnavailableException
   * para no confundir un fallo de infraestructura con inexistencia del usuario.
   */
  async validateUserExists(supabaseUid: string): Promise<boolean> {
    if (typeof supabaseUid !== 'string' || !UUID_REGEX.test(supabaseUid)) {
      return false;
    }

    try {
      const user = await this.prisma.user.findUnique({
        where: { supabaseUid },
        select: { isActive: true },
      });
      return user?.isActive === true;
    } catch {
      this.logger.error('Error al consultar PostgreSQL para validar usuario');
      throw new ServiceUnavailableException(
        'No se pudo verificar la existencia del usuario debido a un error de conexión con PostgreSQL.',
      );
    }
  }
}
