import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleDestroy {
  constructor(private readonly configService: ConfigService) {
    const databaseUrl = PrismaService.resolveDatabaseUrl(configService);
    const adapter = new PrismaPg({ connectionString: databaseUrl });

    super({ adapter });
  }

  private static resolveDatabaseUrl(configService: ConfigService): string {
    const rawUrl = configService.get<string>('DATABASE_URL');

    if (typeof rawUrl !== 'string' || rawUrl.trim().length === 0) {
      throw new Error(
        '[PrismaService] Configuración inválida: DATABASE_URL no está definida o está vacía. Configure una cadena de conexión válida antes de inicializar PrismaService.',
      );
    }

    const trimmedUrl = rawUrl.trim();
    if (
      !trimmedUrl.startsWith('postgresql://') &&
      !trimmedUrl.startsWith('postgres://')
    ) {
      throw new Error(
        '[PrismaService] Configuración inválida: DATABASE_URL debe comenzar con el protocolo postgresql:// o postgres://.',
      );
    }

    return trimmedUrl;
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
