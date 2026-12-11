import { Body, Controller, ForbiddenException, Get, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Role } from '@prisma/client';
import { WarrantyService } from './warranty.service';
import { RateLimit } from '../security/rate-limit';

type Actor = { user: { id: string; role: Role } };

@Controller('warranty')
export class WarrantyController {
  constructor(private readonly warrantyService: WarrantyService) {}

  @Get('lookup')
  @RateLimit({ name: 'warranty-lookup', addressLimit: 180, subject: (request) => request.query.keyword, subjectLimit: 15, windowMs: 60_000 })
  lookup(@Query('keyword') keyword: string) {
    return this.warrantyService.lookup(keyword);
  }

  @Get('requests')
  @UseGuards(AuthGuard('jwt'))
  requests(@Req() request: Actor) {
    return this.warrantyService.requests(request.user.id);
  }

  @Post('requests')
  @UseGuards(AuthGuard('jwt'))
  create(@Req() request: Actor, @Body() body: { orderItemId?: string; message?: string }) {
    return this.warrantyService.createRequest(request.user.id, body);
  }

  @Get('staff/requests')
  @UseGuards(AuthGuard('jwt'))
  staffRequests(@Req() request: Actor) {
    if (request.user.role === Role.CUSTOMER) throw new ForbiddenException();
    return this.warrantyService.requests();
  }

  @Patch('staff/requests/:id')
  @UseGuards(AuthGuard('jwt'))
  respond(@Req() request: Actor, @Param('id') id: string, @Body() body: { status?: string; response?: string }) {
    if (request.user.role === Role.CUSTOMER) throw new ForbiddenException();
    return this.warrantyService.respond(id, body);
  }
}
