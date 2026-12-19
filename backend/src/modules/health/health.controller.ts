import { Controller, Get, Header, ServiceUnavailableException } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { PrismaService } from '../prisma/prisma.service';

const READINESS_TIMEOUT_MS = 3_000;

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  async readiness() {
    let timer: ReturnType<typeof setTimeout>;
    try {
      const timeout = new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('Readiness timeout')), READINESS_TIMEOUT_MS);
      });
      await Promise.race([
        this.prisma.$queryRaw`SELECT "powerWatts", "model3dUrl" FROM "products" LIMIT 1`,
        timeout,
      ]);
      return { status: 'ok', database: 'up' };
    } catch {
      throw new ServiceUnavailableException({ status: 'unavailable', database: 'down' });
    } finally {
      clearTimeout(timer);
    }
  }
}
