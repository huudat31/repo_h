import { BadRequestException, ConflictException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Prisma, User } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { ChangePasswordDto, LoginDto, RegisterDto, SaveAddressDto } from './auth.dto';

@Injectable()
export class AuthService {
  constructor(private prisma: PrismaService, private jwtService: JwtService) {}

  async register(data: RegisterDto) {
    this.checkPasswordLength(data.password);
    const existing = await this.prisma.user.findFirst({ where: { email: { equals: data.email, mode: 'insensitive' } } });
    if (existing) throw new ConflictException('Email đã được đăng ký');
    const hashedPassword = await bcrypt.hash(data.password, 12);

    try {
      const user = await this.prisma.user.create({
        data: { email: data.email, password: hashedPassword, fullName: data.fullName, phone: data.phone },
      });
      return this.session(user);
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
    return this.session(user);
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

  private checkPasswordLength(password: string) {
    if (Buffer.byteLength(password, 'utf8') > 72) {
      throw new BadRequestException('Mật khẩu vượt quá độ dài cho phép');
    }
  }

  private session(user: User) {
    const token = this.jwtService.sign({ sub: user.id, ver: user.tokenVersion });
    const { id, email, fullName, phone, role } = user;
    return { user: { id, email, fullName, phone, role }, token };
  }
}
