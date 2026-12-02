import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { AppModule } from './app.module';
import {
  createHttpSecurityMiddleware,
  parseFrontendOrigins,
} from './config/http-security.util';
import { createGlobalValidationPipe } from './config/validation-pipe.config';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const configService = app.get(ConfigService);

  const nodeEnv = configService.get<string>('NODE_ENV', 'development');
  const isProd = nodeEnv === 'production';
  const apiPrefix = configService.get<string>('API_PREFIX', 'api/v1');

  // Confiar en el primer salto del proxy inverso TLS (Render)
  const expressApp = app.getHttpAdapter().getInstance();
  if (typeof expressApp?.set === 'function') {
    expressApp.set('trust proxy', 1);
  }

  // Cabeceras de seguridad y exigencia de HTTPS vía X-Forwarded-Proto en producción
  // (permitiendo el healthcheck interno de Render en /api/v1/health)
  app.use(createHttpSecurityMiddleware({ isProd, apiPrefix }));

  const rawFrontendUrls = configService.get<string>(
    'FRONTEND_URL',
    isProd ? '' : 'http://localhost:5173',
  );
  const allowedOrigins = parseFrontendOrigins(rawFrontendUrls, {
    requireHttps: isProd,
    forbidLocalhost: isProd,
  });

  if (!allowedOrigins || allowedOrigins.length === 0) {
    throw new Error(
      '[ConfigValidationError] FRONTEND_URL inválida o ausente para la configuración de CORS.',
    );
  }

  app.enableCors({
    origin: allowedOrigins.length === 1 ? allowedOrigins[0] : allowedOrigins,
    credentials: true,
  });

  app.useGlobalPipes(createGlobalValidationPipe());
  app.setGlobalPrefix(apiPrefix);

  const port = configService.get<number>('PORT', 3000);
  await app.listen(port, '0.0.0.0');
}
bootstrap();
