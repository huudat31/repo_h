import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import type { Request } from 'express';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { PrismaService } from '../prisma/prisma.service';

export const ACCESS_COOKIE_NAME = 'ts_access';
export const REFRESH_COOKIE_NAME = 'ts_refresh';

export function getJwtSecret(config: ConfigService) {
  const secret = config.get<string>('JWT_SECRET');
  if (!secret || (config.get('NODE_ENV') === 'production' && (secret.length < 32 || secret === 'super-secret-jwt-key-2026-ecommerce'))) {
    throw new Error('Configure JWT_SECRET before starting the API');
  }
  return secret;
}

function extractAccessToken(request?: Request): string | null {
  const cookieToken = request?.cookies?.[ACCESS_COOKIE_NAME];
  if (typeof cookieToken === 'string' && cookieToken.length > 0) {
    return cookieToken;
  }
  return ExtractJwt.fromAuthHeaderAsBearerToken()(request ?? ({} as Request));
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(config: ConfigService, private prisma: PrismaService) {
    super({
      jwtFromRequest: extractAccessToken,
      ignoreExpiration: false,
      secretOrKey: getJwtSecret(config),
    });
  }

  async validate(payload: { sub?: string; ver?: number; typ?: string }) {
    if (!payload.sub || (payload.typ && payload.typ !== 'access')) {
      throw new UnauthorizedException('Phiên đăng nhập không hợp lệ');
    }
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: { id: true, email: true, fullName: true, phone: true, role: true, isActive: true, tokenVersion: true },
    });
    if (!user?.isActive || user.tokenVersion !== (payload.ver ?? 0)) {
      throw new UnauthorizedException('Phiên đăng nhập đã hết hiệu lực');
    }
    const { isActive, tokenVersion, ...session } = user;
    return session;
  }
}
