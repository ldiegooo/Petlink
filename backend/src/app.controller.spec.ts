import * as fs from 'node:fs';
import * as path from 'node:path';
import { INestApplication, RequestMethod } from '@nestjs/common';
import {
  HEADERS_METADATA,
  METHOD_METADATA,
  PATH_METADATA,
} from '@nestjs/common/constants';
import { Test, TestingModule } from '@nestjs/testing';
import { AppController } from './app.controller';
import { AppService } from './app.service';

describe('AppController', () => {
  let appController: AppController;

  beforeEach(async () => {
    const app: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [AppService],
    }).compile();

    appController = app.get<AppController>(AppController);
  });

  describe('root', () => {
    it('should return "Hello World!"', () => {
      expect(appController.getHello()).toBe('Hello World!');
    });
  });

  describe('health', () => {
    it('should return minimal health payload without sensitive server details', () => {
      const response = appController.getHealth();

      expect(response.status).toBe('ok');
      expect(response.service).toBe('petlink-backend');
      expect(Number.isNaN(Date.parse(response.timestamp))).toBe(false);
      expect(Object.keys(response).sort()).toEqual([
        'service',
        'status',
        'timestamp',
      ]);
    });

    it('should register GET /api/v1/health with Cache-Control: no-store matching render.yaml', async () => {
      const routePath = Reflect.getMetadata(
        PATH_METADATA,
        AppController.prototype.getHealth,
      );
      const requestMethod = Reflect.getMetadata(
        METHOD_METADATA,
        AppController.prototype.getHealth,
      );
      const headers = Reflect.getMetadata(
        HEADERS_METADATA,
        AppController.prototype.getHealth,
      );

      expect(routePath).toBe('health');
      expect(requestMethod).toBe(RequestMethod.GET);
      expect(headers).toEqual([{ name: 'Cache-Control', value: 'no-store' }]);

      const moduleRef: TestingModule = await Test.createTestingModule({
        controllers: [AppController],
        providers: [AppService],
      }).compile();

      const httpApp: INestApplication = moduleRef.createNestApplication();
      httpApp.setGlobalPrefix('api/v1');
      await httpApp.init();

      try {
        const renderYamlPath = path.resolve(__dirname, '..', 'render.yaml');
        const renderYaml = fs.readFileSync(renderYamlPath, 'utf-8');
        const healthPathMatch = renderYaml.match(/healthCheckPath:\s*(\S+)/);

        expect(healthPathMatch).not.toBeNull();
        const configuredPath = healthPathMatch![1];
        expect(configuredPath).toBe('/api/v1/health');

        // Verifica que Express registró exactamente GET /api/v1/health tras setGlobalPrefix
        const expressInstance = httpApp.getHttpAdapter().getInstance() as {
          _router?: {
            stack?: Array<{
              route?: { path?: string; methods?: Record<string, boolean> };
            }>;
          };
        };
        const registeredRoutes = (expressInstance._router?.stack ?? [])
          .filter((layer) => layer.route)
          .map((layer) => ({
            path: layer.route!.path,
            methods: layer.route!.methods,
          }));

        expect(registeredRoutes).toContainEqual(
          expect.objectContaining({
            path: configuredPath,
            methods: expect.objectContaining({ get: true }),
          }),
        );
      } finally {
        await httpApp.close();
      }
    });
  });
});
