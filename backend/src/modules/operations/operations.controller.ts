import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { SessionRequest, StaffGuard } from '../auth/auth.guards';
import {
  CategoryCreate,
  CategoryUpdate,
  FlashSaleCreate,
  FlashSaleUpdate,
  InventoryAdjustment,
  ListQuery,
  OrdersQuery,
  ProductCreate,
  ProductUpdate,
  VariantPriceUpdate,
  ReportsQuery,
  UserCreate,
  UsersQuery,
  UserUpdate,
  VoucherCreate,
  VoucherUpdate,
} from './operations.dto';
import { OperationsService } from './operations.service';
import { ReportsService } from './reports.service';

@ApiTags('operations')
@ApiBearerAuth()
@UseGuards(StaffGuard)
@Controller('operations')
export class OperationsController {
  constructor(
    private readonly operations: OperationsService,
    private readonly reporting: ReportsService,
  ) {}

  @Get('overview')
  overview() {
    return this.operations.overview();
  }

  @Get('orders')
  orders(@Query() query: OrdersQuery) {
    return this.operations.orders(query);
  }

  @Get('inventory')
  inventory(@Query() query: ListQuery) {
    return this.operations.inventory(query);
  }

  @Post('inventory/adjust')
  adjustInventory(@Req() { user }: SessionRequest, @Body() data: InventoryAdjustment) {
    return this.operations.adjustInventory(data, user.id);
  }

  @Patch('products/:id')
  updateProduct(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: ProductUpdate,
  ) {
    return this.operations.updateProduct(id, data);
  }

  @Post('products')
  createProduct(@Req() { user }: SessionRequest, @Body() data: ProductCreate) {
    return this.operations.createProduct(data, user.id);
  }

  @Get('products/:id/stock-history')
  stockHistory(@Param('id', ParseUUIDPipe) id: string) {
    return this.operations.stockHistory(id);
  }

  @Patch('products/:id/variants/:variantId')
  updateVariantPrice(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('variantId', ParseUUIDPipe) variantId: string,
    @Body() data: VariantPriceUpdate,
  ) {
    return this.operations.updateVariantPrice(id, variantId, data.price);
  }

  @Get('reports')
  reports(@Req() { user }: SessionRequest, @Query() query: ReportsQuery) {
    this.requireAdmin(user.role);
    return this.reporting.getReport(query);
  }

  @Get('users')
  users(@Req() { user }: SessionRequest, @Query() query: UsersQuery) {
    this.requireAdmin(user.role);
    return this.operations.users(query);
  }

  @Get('users/:id/orders')
  userOrders(@Req() { user }: SessionRequest, @Param('id', ParseUUIDPipe) id: string) {
    this.requireAdmin(user.role);
    return this.operations.userOrders(id);
  }

  @Post('users')
  createUser(@Req() { user }: SessionRequest, @Body() data: UserCreate) {
    this.requireAdmin(user.role);
    return this.operations.createUser(data);
  }

  @Patch('users/:id')
  updateUser(
    @Req() { user }: SessionRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UserUpdate,
  ) {
    this.requireAdmin(user.role);
    return this.operations.updateUser(id, data);
  }

  @Get('categories')
  categories(@Req() { user }: SessionRequest) {
    this.requireAdmin(user.role);
    return this.operations.categories();
  }

  @Post('categories')
  createCategory(@Req() { user }: SessionRequest, @Body() data: CategoryCreate) {
    this.requireAdmin(user.role);
    return this.operations.createCategory(data);
  }

  @Patch('categories/:id')
  updateCategory(
    @Req() { user }: SessionRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: CategoryUpdate,
  ) {
    this.requireAdmin(user.role);
    return this.operations.updateCategory(id, data);
  }

  @Get('vouchers')
  vouchers(@Req() { user }: SessionRequest) {
    this.requireAdmin(user.role);
    return this.operations.vouchers();
  }

  @Post('vouchers')
  createVoucher(@Req() { user }: SessionRequest, @Body() data: VoucherCreate) {
    this.requireAdmin(user.role);
    return this.operations.createVoucher(data);
  }

  @Patch('vouchers/:id')
  updateVoucher(
    @Req() { user }: SessionRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: VoucherUpdate,
  ) {
    this.requireAdmin(user.role);
    return this.operations.updateVoucher(id, data);
  }

  @Get('flash-sales')
  flashSales(@Req() { user }: SessionRequest) {
    this.requireAdmin(user.role);
    return this.operations.flashSales();
  }

  @Post('flash-sales')
  createFlashSale(@Req() { user }: SessionRequest, @Body() data: FlashSaleCreate) {
    this.requireAdmin(user.role);
    return this.operations.createFlashSale(data);
  }

  @Patch('flash-sales/:id')
  updateFlashSale(
    @Req() { user }: SessionRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: FlashSaleUpdate,
  ) {
    this.requireAdmin(user.role);
    return this.operations.updateFlashSale(id, data);
  }

  private requireAdmin(role: Role) {
    if (role !== Role.ADMIN) {
      throw new ForbiddenException('Tính năng này dành cho quản trị viên.');
    }
  }
}
