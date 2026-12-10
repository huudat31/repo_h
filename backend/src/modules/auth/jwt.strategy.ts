import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { PrismaService } from '../prisma/prisma.service';

export function getJwtSecret(config: ConfigService) {
  const secret = config.get<string>('JWT_SECRET');
  if (!secret || (config.get('NODE_ENV') === 'production' && (secret.length < 32 || secret === 'super-secret-jwt-key-2026-ecommerce'))) {
    throw new Error('Configure JWT_SECRET before starting the API');
  }
  return secret;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(config: ConfigService, private prisma: PrismaService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: getJwtSecret(config),
    });
  }

  async validate(payload: { sub?: string; ver?: number }) {
    if (!payload.sub) throw new UnauthorizedException('Phiên đăng nhập không hợp lệ');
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
