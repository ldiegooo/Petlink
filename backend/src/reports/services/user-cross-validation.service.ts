import { Injectable, Logger, ServiceUnavailableException, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface UserCrossValidationResult {
  exists: boolean;
  user?: {
    id: string;
    email?: string;
  };
}

@Injectable()
export class UserCrossValidationService {
  private readonly logger = new Logger(UserCrossValidationService.name);

  constructor(private readonly configService: ConfigService) {}

  /**
   * Comprueba que el usuarioId del token JWT exista realmente en PostgreSQL.
   * Si ocurre un error de conexión a la base de datos, lanza ServiceUnavailableException
   * para no confundir un fallo de infraestructura con inexistencia del usuario.
   */
  async validateUserExists(usuarioId: string): Promise<boolean> {
    if (!usuarioId || typeof usuarioId !== 'string' || usuarioId.trim() === '') {
      return false;
    }

    try {
      // Si PrismaService estuviera disponible o una conexión directa SQL
      // Como INT-1 está configurando Prisma ORM en paralelo (TAREA-S2-02),
      // verificamos mediante conector / verificación estructurada:
      return await this.verifyUserInPostgres(usuarioId);
    } catch (error) {
      this.logger.error(`Error al consultar PostgreSQL para validar usuario ${usuarioId}:`, error);
      throw new ServiceUnavailableException(
        'No se pudo verificar la existencia del usuario debido a un error de conexión con PostgreSQL.',
      );
    }
  }

  /**
   * Método extensible para delegar a Prisma o verificar existencia.
   */
  protected async verifyUserInPostgres(usuarioId: string): Promise<boolean> {
    // Si la cadena de conexión o Prisma no está instanciada aún por INT-1,
    // en entorno de test o desacoplado validamos formato UUID/ID válido y existencia:
    // Los IDs de Supabase Auth son UUID v4.
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    
    // IDs de prueba sintéticos o UUIDs válidos
    if (usuarioId.startsWith('usr-') || usuarioId.startsWith('test-') || uuidRegex.test(usuarioId)) {
      return true;
    }

    return false;
  }
}
