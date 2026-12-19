import { ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Role } from '@prisma/client';
import { Request } from 'express';
import { ACCESS_COOKIE_NAME } from './jwt.strategy';

export interface SessionUser {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  role: Role;
}

export type SessionRequest = Request & { user?: SessionUser };

@Injectable()
export class OptionalJwtGuard extends AuthGuard('jwt') {
  canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<SessionRequest>();
    const hasToken = Boolean(request.headers.authorization || request.cookies?.[ACCESS_COOKIE_NAME]);
    return hasToken ? super.canActivate(context) : true;
  }
}

@Injectable()
export class StaffGuard extends AuthGuard('jwt') {
  async canActivate(context: ExecutionContext) {
    await super.canActivate(context);
    const { user } = context.switchToHttp().getRequest<SessionRequest>();
    if (user?.role !== Role.STAFF && user?.role !== Role.ADMIN) {
      throw new ForbiddenException('Cần quyền nhân viên hoặc quản trị viên');
    }
    return true;
  }
}
