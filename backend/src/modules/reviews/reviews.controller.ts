import { Controller, Get, Post, Patch, Param, Body, Query, Req, UseGuards, ForbiddenException } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Role } from '@prisma/client';
import { ReviewsService, CreateReviewDto } from './reviews.service';

type Actor = { user: { id: string; role: Role } };

@Controller('reviews')
export class ReviewsController {
  constructor(private readonly reviewsService: ReviewsService) {}

  @Get('product/:productId')
  findByProduct(@Param('productId') productId: string, @Query('hasImagesOnly') hasImagesOnly?: string) {
    return this.reviewsService.findByProduct(productId, hasImagesOnly === 'true');
  }

  @Post()
  @UseGuards(AuthGuard('jwt'))
  create(@Req() request: Actor, @Body() dto: CreateReviewDto) {
    return this.reviewsService.create(request.user.id, dto);
  }

  @Get('staff')
  @UseGuards(AuthGuard('jwt'))
  staffList(@Req() request: Actor) {
    if (request.user.role === Role.CUSTOMER) throw new ForbiddenException();
    return this.reviewsService.staffList();
  }

  @Patch(':id/reply')
  @UseGuards(AuthGuard('jwt'))
  reply(@Req() request: Actor, @Param('id') id: string, @Body('message') message: unknown) {
    if (request.user.role === Role.CUSTOMER) throw new ForbiddenException();
    return this.reviewsService.reply(id, message);
  }
}
