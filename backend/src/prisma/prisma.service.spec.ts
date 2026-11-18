import * as net from 'node:net';
import * as tls from 'node:tls';
import { Injectable, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../app.module';
import { PrismaModule } from './prisma.module';
import { PrismaService } from './prisma.service';

const SYNTHETIC_DATABASE_URL =
  'postgresql://postgres:synthetic_offline_secret@127.0.0.1:5432/petlink_unit_test?schema=public';

describe('PrismaService & PrismaModule (ACT-F04-01)', () => {
  let netConnectSpy: jest.SpyInstance;
  let tlsConnectSpy: jest.SpyInstance;

  beforeEach(() => {
    netConnectSpy = jest.spyOn(net.Socket.prototype, 'connect');
    tlsConnectSpy = jest.spyOn(tls, 'connect');
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('Pruebas unitarias de PrismaService (validación explícita de configuración)', () => {
    it('1. debe rechazar explícitamente la inicialización cuando DATABASE_URL no está definida (sin usar "" silencioso)', () => {
      const mockConfigService = {
        get: jest.fn().mockReturnValue(undefined),
      } as unknown as ConfigService;

      expect(() => new PrismaService(mockConfigService)).toThrow(
        /\[PrismaService\] Configuración inválida: DATABASE_URL no está definida o está vacía/,
      );
      expect(netConnectSpy).not.toHaveBeenCalled();
    });

    it('2. debe rechazar explícitamente la inicialización cuando DATABASE_URL es cadena vacía o solo espacios', () => {
      const emptyConfigService = {
        get: jest.fn().mockReturnValue('   '),
      } as unknown as ConfigService;

      expect(() => new PrismaService(emptyConfigService)).toThrow(
        /\[PrismaService\] Configuración inválida: DATABASE_URL no está definida o está vacía/,
      );
      expect(netConnectSpy).not.toHaveBeenCalled();
    });

    it('3. debe rechazar protocolos inválidos sin filtrar el valor sensible en el mensaje de error', () => {
      const secretInvalidValue =
        'mysql://usuario_secreto:clave_secreta@host/db';
      const invalidProtocolConfig = {
        get: jest.fn().mockReturnValue(secretInvalidValue),
      } as unknown as ConfigService;

      let capturedError: Error | undefined;
      try {
        new PrismaService(invalidProtocolConfig);
      } catch (err) {
        capturedError = err as Error;
      }

      expect(capturedError).toBeDefined();
      expect(capturedError?.message).toMatch(
        /DATABASE_URL debe comenzar con el protocolo postgresql:\/\/ o postgres:\/\//,
      );
      expect(capturedError?.message).not.toContain('clave_secreta');
      expect(netConnectSpy).not.toHaveBeenCalled();
    });

    it('4. debe instanciarse correctamente con una DATABASE_URL válida sin abrir conexiones TCP y ejecutar $disconnect en onModuleDestroy', async () => {
      const validConfigService = {
        get: jest.fn().mockReturnValue(SYNTHETIC_DATABASE_URL),
      } as unknown as ConfigService;

      const service = new PrismaService(validConfigService);
      expect(service).toBeDefined();
      expect(service.constructor).toBe(PrismaService);
      expect(typeof service.$connect).toBe('function');
      expect(typeof service.$disconnect).toBe('function');
      expect(typeof service.onModuleDestroy).toBe('function');
      expect(netConnectSpy).not.toHaveBeenCalled();
      expect(tlsConnectSpy).not.toHaveBeenCalled();

      const disconnectSpy = jest
        .spyOn(service, '$disconnect')
        .mockResolvedValue(undefined);

      await service.onModuleDestroy();
      expect(disconnectSpy).toHaveBeenCalledTimes(1);
      expect(netConnectSpy).not.toHaveBeenCalled();
    });
  });

  describe('Pruebas de integración DI con NestJS (PrismaModule y AppModule sin conexión TCP)', () => {
    const originalDatabaseUrl = process.env.DATABASE_URL;

    beforeEach(() => {
      process.env.DATABASE_URL = SYNTHETIC_DATABASE_URL;
    });

    afterEach(() => {
      if (originalDatabaseUrl === undefined) {
        delete process.env.DATABASE_URL;
      } else {
        process.env.DATABASE_URL = originalDatabaseUrl;
      }
    });

    it('5. debe exponer PrismaService globalmente a otros módulos vía PrismaModule sin abrir sockets TCP', async () => {
      @Injectable()
      class ConsumerTestService {
        constructor(public readonly prisma: PrismaService) {}
      }

      @Module({
        providers: [ConsumerTestService],
      })
      class ConsumerTestModule {}

      const moduleRef: TestingModule = await Test.createTestingModule({
        imports: [
          ConfigModule.forRoot({
            isGlobal: true,
            ignoreEnvFile: true,
            load: [() => ({ DATABASE_URL: SYNTHETIC_DATABASE_URL })],
          }),
          PrismaModule,
          ConsumerTestModule,
        ],
      }).compile();

      await moduleRef.init();

      const consumer = moduleRef.get(ConsumerTestService);
      expect(consumer.prisma).toBeDefined();
      expect(consumer.prisma.constructor).toBe(PrismaService);
      expect(typeof consumer.prisma.$disconnect).toBe('function');
      expect(netConnectSpy).not.toHaveBeenCalled();
      expect(tlsConnectSpy).not.toHaveBeenCalled();

      await moduleRef.close();
      expect(netConnectSpy).not.toHaveBeenCalled();
    });

    it('6. debe inicializar y cerrar AppModule completo resolviendo PrismaService sin conexiones TCP', async () => {
      const moduleRef: TestingModule = await Test.createTestingModule({
        imports: [AppModule],
      }).compile();

      await moduleRef.init();

      const prismaService = moduleRef.get(PrismaService);
      expect(prismaService).toBeDefined();
      expect(prismaService.constructor).toBe(PrismaService);
      expect(netConnectSpy).not.toHaveBeenCalled();
      expect(tlsConnectSpy).not.toHaveBeenCalled();

      const disconnectSpy = jest.spyOn(prismaService, '$disconnect');
      await moduleRef.close();

      expect(disconnectSpy).toHaveBeenCalledTimes(1);
      expect(netConnectSpy).not.toHaveBeenCalled();
      expect(tlsConnectSpy).not.toHaveBeenCalled();
    });
  });
});
