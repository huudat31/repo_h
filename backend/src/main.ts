import { randomUUID } from 'node:crypto';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { ValidationPipe, Logger } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import * as cookieParser from 'cookie-parser';
import helmet from 'helmet';
import type { NextFunction, Request, Response } from 'express';
import { AppModule } from './app.module';
import { DatabaseExceptionFilter } from './modules/prisma/database-exception.filter';

async function bootstrap() {
  const logger = new Logger('Bootstrap');
  const httpLogger = new Logger('HTTP');
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  if (!process.env.VERCEL) app.enableShutdownHooks();

  // Trust first reverse-proxy hop (Nginx / Vercel / Cloudflare) so req.ip reflects the real client IP.
  app.set('trust proxy', 1);

  const docsEnabled = process.env.NODE_ENV !== 'production' || process.env.ENABLE_API_DOCS === 'true';

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      contentSecurityPolicy: docsEnabled ? false : undefined,
    }),
  );
  app.use(cookieParser());

  // Attach X-Request-Id and emit structured HTTP access logs.
  app.use((req: Request, res: Response, next: NextFunction) => {
    const incomingId = req.headers['x-request-id'];
    const requestId =
      typeof incomingId === 'string' && /^[a-zA-Z0-9._-]{8,64}$/.test(incomingId)
        ? incomingId
        : randomUUID();
    res.setHeader('X-Request-Id', requestId);
    const startedAt = Date.now();
    res.on('finish', () => {
      const durationMs = Date.now() - startedAt;
      if (req.originalUrl === '/api/health' && res.statusCode < 400) return;
      const entry = JSON.stringify({
        requestId,
        method: req.method,
        path: req.originalUrl.split('?')[0],
        status: res.statusCode,
        durationMs,
        ip: req.ip,
      });
      if (res.statusCode >= 500) httpLogger.error(entry);
      else if (res.statusCode >= 400) httpLogger.warn(entry);
      else httpLogger.log(entry);
    });
    next();
  });

  const origins = (process.env.CORS_ORIGINS || 'http://localhost:3000').split(',').map((origin) => origin.trim());
  app.enableCors({
    origin: origins,
    credentials: true,
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS',
    allowedHeaders: ['Content-Type', 'Authorization', 'Idempotency-Key', 'X-Request-Id'],
  });

  // Global prefix
  app.setGlobalPrefix('api');
  app.useGlobalFilters(new DatabaseExceptionFilter());

  // Global validation pipe
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
    }),
  );

  // Swagger Documentation Setup
  if (docsEnabled) {
    const config = new DocumentBuilder()
      .setTitle('TechStore API')
      .setVersion('1.0')
      .addBearerAuth()
      .addCookieAuth('ts_access')
      .build();
    SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, config));
  }

  const port = process.env.PORT || 5000;
  await app.listen(port);
  logger.log(`🚀 Backend running at http://localhost:${port}/api`);
}

bootstrap();
