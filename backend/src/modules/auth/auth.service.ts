import { createHash, randomBytes } from 'node:crypto';
import { BadRequestException, ConflictException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Prisma, User } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { MailService } from '../notifications/mail.service';
import { PrismaService } from '../prisma/prisma.service';
import { ChangePasswordDto, ForgotPasswordDto, LoginDto, RegisterDto, ResetPasswordDto, SaveAddressDto } from './auth.dto';

const ACCESS_TTL_SECONDS = 15 * 60;
const REFRESH_TTL_SECONDS = 7 * 24 * 60 * 60;
const RESET_TOKEN_TTL_MS = 15 * 60 * 1000;

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private config: ConfigService,
    private mail: MailService,
  ) {}

  async register(data: RegisterDto) {
    this.checkPasswordLength(data.password);
    const existing = await this.prisma.user.findFirst({ where: { email: { equals: data.email, mode: 'insensitive' } } });
    if (existing) throw new ConflictException('Email đã được đăng ký');
    const hashedPassword = await bcrypt.hash(data.password, 12);

    try {
      const user = await this.prisma.user.create({
        data: { email: data.email, password: hashedPassword, fullName: data.fullName, phone: data.phone },
      });
      return this.issueTokens(user);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('Email đã được đăng ký');
      }
      throw error;
    }
  }

  async login(data: LoginDto) {
    this.checkPasswordLength(data.password);
    const user = await this.prisma.user.findUnique({ where: { email: data.email } })
      ?? await this.prisma.user.findFirst({ where: { email: { equals: data.email, mode: 'insensitive' } } });
    if (!user?.isActive || !(await bcrypt.compare(data.password, user.password))) {
      throw new UnauthorizedException('Email hoặc mật khẩu không chính xác');
    }
    return this.issueTokens(user);
  }

  async refresh(refreshToken?: string) {
    if (!refreshToken) {
      throw new UnauthorizedException('Phiên làm việc đã hết hạn. Vui lòng đăng nhập lại.');
    }
    let payload: { sub?: string; ver?: number; typ?: string };
    try {
      payload = this.jwtService.verify(refreshToken);
    } catch {
      throw new UnauthorizedException('Phiên làm việc đã hết hạn. Vui lòng đăng nhập lại.');
    }
    if (!payload.sub || payload.typ !== 'refresh') {
      throw new UnauthorizedException('Token làm mới không hợp lệ.');
    }
    const user = await this.prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user?.isActive || user.tokenVersion !== (payload.ver ?? 0)) {
      throw new UnauthorizedException('Phiên làm việc đã bị thu hồi. Vui lòng đăng nhập lại.');
    }
    return this.issueTokens(user);
  }

  async resolveSession(tokens: { accessToken?: string; refreshToken?: string }) {
    if (tokens.accessToken) {
      try {
        const payload = this.jwtService.verify<{ sub?: string; ver?: number; typ?: string }>(tokens.accessToken);
        if (payload.sub && (!payload.typ || payload.typ === 'access')) {
          const user = await this.prisma.user.findUnique({ where: { id: payload.sub } });
          if (user?.isActive && user.tokenVersion === (payload.ver ?? 0)) {
            return { authenticated: true as const, user: this.toPublicUser(user), rotated: null };
          }
        }
      } catch {
        // Fall through to refresh cookie if access token expired
      }
    }
    if (tokens.refreshToken) {
      try {
        const issued = await this.refresh(tokens.refreshToken);
        return { authenticated: true as const, user: issued.user, rotated: issued };
      } catch {
        // Invalid or revoked refresh token
      }
    }
    return { authenticated: false as const, user: null, rotated: null };
  }

  async logout(tokens: { accessToken?: string; refreshToken?: string }) {
    const candidates = [tokens.refreshToken, tokens.accessToken].filter((value): value is string => Boolean(value));
    for (const raw of candidates) {
      try {
        const payload = this.jwtService.verify<{ sub?: string; ver?: number }>(raw);
        if (payload.sub) {
          await this.prisma.user.updateMany({
            where: { id: payload.sub, tokenVersion: payload.ver ?? 0 },
            data: { tokenVersion: { increment: 1 } },
          });
          return { revoked: true };
        }
      } catch {
        // Try next candidate
      }
    }
    return { revoked: false };
  }

  private toPublicUser(user: User) {
    return {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      phone: user.phone,
      role: user.role,
    };
  }

  async forgotPassword(dto: ForgotPasswordDto) {
    const generic = {
      sent: true,
      message: 'Nếu email tồn tại trong hệ thống, liên kết đặt lại mật khẩu có hiệu lực 15 phút đã được gửi.',
    };
    const user = await this.prisma.user.findFirst({
      where: { email: { equals: dto.email, mode: 'insensitive' }, isActive: true },
      select: { id: true, email: true, fullName: true },
    });
    if (!user) return generic;

    const rawToken = randomBytes(32).toString('hex');
    const tokenHash = this.hashToken(rawToken);
    const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS);

    await this.prisma.$transaction(async (tx) => {
      await tx.passwordResetToken.deleteMany({ where: { userId: user.id } });
      await tx.passwordResetToken.create({
        data: { userId: user.id, tokenHash, expiresAt },
      });
    });

    const appUrl = (this.config.get<string>('NEXT_PUBLIC_APP_URL') || 'http://localhost:3000').replace(/\/+$/, '');
    const resetUrl = `${appUrl}/tai-khoan?mode=reset&token=${rawToken}`;
    await this.mail.sendPasswordResetEmail(user.email, user.fullName, resetUrl);
    return generic;
  }

  async resetPassword(dto: ResetPasswordDto) {
    this.checkPasswordLength(dto.newPassword);
    const tokenHash = this.hashToken(dto.token);
    const password = await bcrypt.hash(dto.newPassword, 12);

    await this.prisma.$transaction(async (tx) => {
      const record = await tx.passwordResetToken.findUnique({
        where: { tokenHash },
        include: { user: { select: { id: true, isActive: true } } },
      });
      if (!record || record.usedAt || record.expiresAt <= new Date() || !record.user.isActive) {
        throw new BadRequestException('Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn.');
      }
      await tx.passwordResetToken.update({
        where: { id: record.id },
        data: { usedAt: new Date() },
      });
      await tx.user.update({
        where: { id: record.userId },
        data: { password, tokenVersion: { increment: 1 } },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

    return { success: true, message: 'Đặt lại mật khẩu thành công. Vui lòng đăng nhập lại.' };
  }

  async changePassword(userId: string, dto: ChangePasswordDto) {
    this.checkPasswordLength(dto.currentPassword);
    this.checkPasswordLength(dto.newPassword);
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || !(await bcrypt.compare(dto.currentPassword, user.password))) {
      throw new BadRequestException('Mật khẩu hiện tại không chính xác');
    }
    if (dto.currentPassword === dto.newPassword) {
      throw new BadRequestException('Chọn mật khẩu mới khác mật khẩu hiện tại');
    }
    const password = await bcrypt.hash(dto.newPassword, 12);
    const changed = await this.prisma.user.updateMany({
      where: { id: userId, tokenVersion: user.tokenVersion, isActive: true },
      data: { password, tokenVersion: { increment: 1 } },
    });
    if (changed.count === 0) throw new ConflictException('Tài khoản đã thay đổi. Vui lòng đăng nhập lại');
    return { success: true };
  }

  listAddresses(userId: string) {
    return this.prisma.address.findMany({
      where: { userId },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
    });
  }

  saveAddress(userId: string, dto: SaveAddressDto, id?: string) {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "users" WHERE id = ${userId} FOR UPDATE`;
      const current = id ? await tx.address.findFirst({ where: { id, userId } }) : null;
      if (id && !current) throw new NotFoundException('Không tìm thấy địa chỉ');

      const existingDefault = await tx.address.findFirst({ where: { userId, isDefault: true } });
      const isDefault = Boolean(dto.isDefault || current?.isDefault || !existingDefault);
      if (isDefault) {
        await tx.address.updateMany({ where: { userId, isDefault: true }, data: { isDefault: false } });
      }
      const data = {
        ...dto,
        provinceId: dto.provinceId ?? 0,
        districtId: dto.districtId ?? 0,
        districtName: dto.districtName ?? '',
        wardCode: dto.wardCode ?? '',
        isDefault,
      };
      if (current) return tx.address.update({ where: { id: current.id }, data });
      return tx.address.create({ data: { ...data, userId } });
    });
  }

  deleteAddress(userId: string, id: string) {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "users" WHERE id = ${userId} FOR UPDATE`;
      const address = await tx.address.findFirst({ where: { id, userId } });
      if (!address) throw new NotFoundException('Không tìm thấy địa chỉ');
      await tx.address.delete({ where: { id } });
      if (address.isDefault) {
        const next = await tx.address.findFirst({ where: { userId }, orderBy: { createdAt: 'asc' } });
        if (next) await tx.address.update({ where: { id: next.id }, data: { isDefault: true } });
      }
      return { success: true };
    });
  }

  private hashToken(raw: string) {
    return createHash('sha256').update(raw).digest('hex');
  }

  private checkPasswordLength(password: string) {
    if (Buffer.byteLength(password, 'utf8') > 72) {
      throw new BadRequestException('Mật khẩu vượt quá độ dài cho phép');
    }
  }

  private issueTokens(user: User) {
    const token = this.jwtService.sign(
      { sub: user.id, ver: user.tokenVersion, typ: 'access' },
      { expiresIn: ACCESS_TTL_SECONDS },
    );
    const refreshToken = this.jwtService.sign(
      { sub: user.id, ver: user.tokenVersion, typ: 'refresh' },
      { expiresIn: REFRESH_TTL_SECONDS },
    );
    const { id, email, fullName, phone, role } = user;
    return {
      user: { id, email, fullName, phone, role },
      token,
      refreshToken,
      accessMaxAgeMs: ACCESS_TTL_SECONDS * 1000,
      refreshMaxAgeMs: REFRESH_TTL_SECONDS * 1000,
    };
  }
}
