import {
  Body,
  Controller,
  Delete,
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
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { SessionRequest, StaffGuard } from '../auth/auth.guards';
import {
  AuditLogsQuery,
  BrandCreate,
  BrandUpdate,
  CategoryCreate,
  CategoryUpdate,
  FlashSaleCreate,
  FlashSaleUpdate,
  InventoryAdjustment,
  ListQuery,
  OrdersQuery,
  ProductCreate,
  ProductUpdate,
  ReportsQuery,
  ServiceAddonCreate,
  ServiceAddonUpdate,
  UserCreate,
  UsersQuery,
  UserUpdate,
  VariantCreate,
  VariantUpdate,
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

  @ApiOperation({ summary: 'Tổng quan đơn hàng & cảnh báo tồn kho' })
  @Get('overview')
  overview() {
    return this.operations.overview();
  }

  @ApiOperation({ summary: 'Danh sách đơn hàng vận hành' })
  @Get('orders')
  orders(@Query() query: OrdersQuery) {
    return this.operations.orders(query);
  }

  @ApiOperation({ summary: 'Danh sách sản phẩm & tồn kho' })
  @Get('inventory')
  inventory(@Query() query: ListQuery) {
    return this.operations.inventory(query);
  }

  @ApiOperation({ summary: 'Danh sách rút gọn toàn bộ sản phẩm & biến thể phục vụ dropdown chọn Flash sale' })
  @Get('catalog-options')
  catalogOptions() {
    return this.operations.catalogOptions();
  }

  @ApiOperation({ summary: 'Điều chỉnh tồn kho (Nhập kho / Kiểm kê)' })
  @Post('inventory/adjust')
  async adjustInventory(@Req() req: SessionRequest, @Body() data: InventoryAdjustment) {
    const result = await this.operations.adjustInventory(data, req.user!.id);
    await this.audit(req, 'ADJUST', 'inventory', data.productId, `${data.kind} ${data.quantity} SKU ${result.sku} (${data.reason})`);
    return result;
  }

  @ApiOperation({ summary: 'Tạo sản phẩm mới (kèm biến thể SKU tùy chọn)' })
  @Post('products')
  async createProduct(@Req() req: SessionRequest, @Body() data: ProductCreate) {
    const result = await this.operations.createProduct(data, req.user!.id);
    await this.audit(req, 'CREATE', 'product', result.id, `Tạo sản phẩm ${result.name} (${result.sku})`);
    return result;
  }

  @ApiOperation({ summary: 'Cập nhật đầy đủ thông tin sản phẩm' })
  @Patch('products/:id')
  async updateProduct(
    @Req() req: SessionRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: ProductUpdate,
  ) {
    const result = await this.operations.updateProduct(id, data);
    await this.audit(req, 'UPDATE', 'product', id, `Cập nhật sản phẩm ${result.name} (${result.sku})`);
    return result;
  }

  @ApiOperation({ summary: '[Admin] Xóa sản phẩm (chặn 409 nếu đã có đơn hàng/bảo hành)' })
  @Delete('products/:id')
  async deleteProduct(@Req() req: SessionRequest, @Param('id', ParseUUIDPipe) id: string) {
    this.requireAdmin(req.user!.role);
    const result = await this.operations.deleteProduct(id);
    await this.audit(req, 'DELETE', 'product', id, `Xóa sản phẩm ${result.label ?? id}`);
    return { deleted: result.deleted, id: result.id };
  }

  @ApiOperation({ summary: 'Lịch sử biến động tồn kho theo sản phẩm' })
  @Get('products/:id/stock-history')
  stockHistory(@Param('id', ParseUUIDPipe) id: string) {
    return this.operations.stockHistory(id);
  }

  @ApiOperation({ summary: 'Thêm biến thể SKU mới vào sản phẩm' })
  @Post('products/:id/variants')
  async createVariant(
    @Req() req: SessionRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: VariantCreate,
  ) {
    const result = await this.operations.createVariant(id, data, req.user!.id);
    await this.audit(req, 'CREATE', 'variant', result.id, `Thêm biến thể ${result.name} (${result.sku})`);
    return result;
  }

  @ApiOperation({ summary: 'Cập nhật tên, SKU hoặc giá biến thể sản phẩm' })
  @Patch('products/:id/variants/:variantId')
  async updateVariant(
    @Req() req: SessionRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('variantId', ParseUUIDPipe) variantId: string,
    @Body() data: VariantUpdate,
  ) {
    const result = await this.operations.updateVariant(id, variantId, data);
    await this.audit(req, 'UPDATE', 'variant', variantId, `Cập nhật biến thể ${result.name} (${result.sku})`);
    return result;
  }

  @ApiOperation({ summary: '[Admin] Xóa biến thể sản phẩm (chặn 409 nếu đã có đơn hàng)' })
  @Delete('products/:id/variants/:variantId')
  async deleteVariant(
    @Req() req: SessionRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('variantId', ParseUUIDPipe) variantId: string,
  ) {
    this.requireAdmin(req.user!.role);
    const result = await this.operations.deleteVariant(id, variantId);
    await this.audit(req, 'DELETE', 'variant', variantId, `Xóa biến thể ${result.label ?? variantId}`);
    return { deleted: result.deleted, id: result.id };
  }

  @ApiOperation({ summary: '[Admin] Báo cáo doanh thu, sản phẩm bán chạy và công nợ' })
  @Get('reports')
  reports(@Req() { user }: SessionRequest, @Query() query: ReportsQuery) {
    this.requireAdmin(user!.role);
    return this.reporting.getReport(query);
  }

  @ApiOperation({ summary: '[Admin] Nhật ký thao tác quản trị (Audit Logs)' })
  @Get('audit-logs')
  auditLogs(@Req() { user }: SessionRequest, @Query() query: AuditLogsQuery) {
    this.requireAdmin(user!.role);
    return this.operations.auditLogs(query);
  }

  @ApiOperation({ summary: '[Admin] Danh sách tài khoản người dùng' })
  @Get('users')
  users(@Req() { user }: SessionRequest, @Query() query: UsersQuery) {
    this.requireAdmin(user!.role);
    return this.operations.users(query);
  }

  @ApiOperation({ summary: '[Admin] Lịch sử đơn hàng của một tài khoản' })
  @Get('users/:id/orders')
  userOrders(@Req() { user }: SessionRequest, @Param('id', ParseUUIDPipe) id: string) {
    this.requireAdmin(user!.role);
    return this.operations.userOrders(id);
  }

  @ApiOperation({ summary: '[Admin] Tạo mới tài khoản nhân viên / khách hàng' })
  @Post('users')
  async createUser(@Req() req: SessionRequest, @Body() data: UserCreate) {
    this.requireAdmin(req.user!.role);
    const result = await this.operations.createUser(data);
    await this.audit(req, 'CREATE', 'user', result.id, `Tạo tài khoản ${result.email} (${result.role})`);
    return result;
  }

  @ApiOperation({ summary: '[Admin] Cập nhật thông tin, mật khẩu, phân quyền hoặc khóa tài khoản' })
  @Patch('users/:id')
  async updateUser(
    @Req() req: SessionRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UserUpdate,
  ) {
    this.requireAdmin(req.user!.role);
    const result = await this.operations.updateUser(id, data, req.user!.id);
    await this.audit(req, 'UPDATE', 'user', id, `Cập nhật tài khoản ${result.email} (${result.role}, active=${result.isActive})`);
    return result;
  }

  @ApiOperation({ summary: '[Admin] Xóa tài khoản (chặn 409 nếu đã có đơn hàng/bảo hành)' })
  @Delete('users/:id')
  async deleteUser(@Req() req: SessionRequest, @Param('id', ParseUUIDPipe) id: string) {
    this.requireAdmin(req.user!.role);
    const result = await this.operations.deleteUser(id, req.user!.id);
    await this.audit(req, 'DELETE', 'user', id, `Xóa tài khoản ${result.label ?? id}`);
    return { deleted: result.deleted, id: result.id };
  }

  @ApiOperation({ summary: '[Admin] Danh sách danh mục sản phẩm' })
  @Get('categories')
  categories(@Req() { user }: SessionRequest) {
    this.requireAdmin(user!.role);
    return this.operations.categories();
  }

  @ApiOperation({ summary: '[Admin] Tạo danh mục sản phẩm mới' })
  @Post('categories')
  async createCategory(@Req() req: SessionRequest, @Body() data: CategoryCreate) {
    this.requireAdmin(req.user!.role);
    const result = await this.operations.createCategory(data);
    await this.audit(req, 'CREATE', 'category', result.id, `Tạo danh mục ${result.name}`);
    return result;
  }

  @ApiOperation({ summary: '[Admin] Cập nhật danh mục sản phẩm' })
  @Patch('categories/:id')
  async updateCategory(
    @Req() req: SessionRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: CategoryUpdate,
  ) {
    this.requireAdmin(req.user!.role);
    const result = await this.operations.updateCategory(id, data);
    await this.audit(req, 'UPDATE', 'category', id, `Cập nhật danh mục ${result.name}`);
    return result;
  }

  @ApiOperation({ summary: '[Admin] Xóa danh mục (chặn 409 nếu còn sản phẩm/danh mục con)' })
  @Delete('categories/:id')
  async deleteCategory(@Req() req: SessionRequest, @Param('id', ParseUUIDPipe) id: string) {
    this.requireAdmin(req.user!.role);
    const result = await this.operations.deleteCategory(id);
    await this.audit(req, 'DELETE', 'category', id, `Xóa danh mục ${result.label ?? id}`);
    return { deleted: result.deleted, id: result.id };
  }

  @ApiOperation({ summary: '[Admin] Danh sách thương hiệu' })
  @Get('brands')
  brands(@Req() { user }: SessionRequest) {
    this.requireAdmin(user!.role);
    return this.operations.brands();
  }

  @ApiOperation({ summary: '[Admin] Tạo thương hiệu mới' })
  @Post('brands')
  async createBrand(@Req() req: SessionRequest, @Body() data: BrandCreate) {
    this.requireAdmin(req.user!.role);
    const result = await this.operations.createBrand(data);
    await this.audit(req, 'CREATE', 'brand', result.id, `Tạo thương hiệu ${result.name}`);
    return result;
  }

  @ApiOperation({ summary: '[Admin] Cập nhật thương hiệu' })
  @Patch('brands/:id')
  async updateBrand(
    @Req() req: SessionRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: BrandUpdate,
  ) {
    this.requireAdmin(req.user!.role);
    const result = await this.operations.updateBrand(id, data);
    await this.audit(req, 'UPDATE', 'brand', id, `Cập nhật thương hiệu ${result.name}`);
    return result;
  }

  @ApiOperation({ summary: '[Admin] Xóa thương hiệu (chặn 409 nếu đang gắn sản phẩm)' })
  @Delete('brands/:id')
  async deleteBrand(@Req() req: SessionRequest, @Param('id', ParseUUIDPipe) id: string) {
    this.requireAdmin(req.user!.role);
    const result = await this.operations.deleteBrand(id);
    await this.audit(req, 'DELETE', 'brand', id, `Xóa thương hiệu ${result.label ?? id}`);
    return { deleted: result.deleted, id: result.id };
  }

  @ApiOperation({ summary: '[Admin] Danh sách mã giảm giá (voucher)' })
  @Get('vouchers')
  vouchers(@Req() { user }: SessionRequest) {
    this.requireAdmin(user!.role);
    return this.operations.vouchers();
  }

  @ApiOperation({ summary: '[Admin] Tạo mã giảm giá mới' })
  @Post('vouchers')
  async createVoucher(@Req() req: SessionRequest, @Body() data: VoucherCreate) {
    this.requireAdmin(req.user!.role);
    const result = await this.operations.createVoucher(data);
    await this.audit(req, 'CREATE', 'voucher', result.id, `Tạo mã giảm giá ${result.code}`);
    return result;
  }

  @ApiOperation({ summary: '[Admin] Cập nhật mã giảm giá' })
  @Patch('vouchers/:id')
  async updateVoucher(
    @Req() req: SessionRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: VoucherUpdate,
  ) {
    this.requireAdmin(req.user!.role);
    const result = await this.operations.updateVoucher(id, data);
    await this.audit(req, 'UPDATE', 'voucher', id, `Cập nhật mã giảm giá ${result.code}`);
    return result;
  }

  @ApiOperation({ summary: '[Admin] Xóa mã giảm giá (chặn 409 nếu đã có lượt sử dụng)' })
  @Delete('vouchers/:id')
  async deleteVoucher(@Req() req: SessionRequest, @Param('id', ParseUUIDPipe) id: string) {
    this.requireAdmin(req.user!.role);
    const result = await this.operations.deleteVoucher(id);
    await this.audit(req, 'DELETE', 'voucher', id, `Xóa mã giảm giá ${result.label ?? id}`);
    return { deleted: result.deleted, id: result.id };
  }

  @ApiOperation({ summary: '[Admin] Danh sách chương trình Flash sale' })
  @Get('flash-sales')
  flashSales(@Req() { user }: SessionRequest) {
    this.requireAdmin(user!.role);
    return this.operations.flashSales();
  }

  @ApiOperation({ summary: '[Admin] Tạo chương trình Flash sale mới' })
  @Post('flash-sales')
  async createFlashSale(@Req() req: SessionRequest, @Body() data: FlashSaleCreate) {
    this.requireAdmin(req.user!.role);
    const result = await this.operations.createFlashSale(data);
    const targetName = result.product?.name
      ? `${result.product.name}${result.variant?.name ? ` · ${result.variant.name}` : ''}`
      : result.productId;
    await this.audit(req, 'CREATE', 'flash_sale', result.id, `Tạo Flash sale ${result.salePrice.toLocaleString('vi-VN')}đ cho ${targetName}`);
    return result;
  }

  @ApiOperation({ summary: '[Admin] Cập nhật chương trình Flash sale' })
  @Patch('flash-sales/:id')
  async updateFlashSale(
    @Req() req: SessionRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: FlashSaleUpdate,
  ) {
    this.requireAdmin(req.user!.role);
    const result = await this.operations.updateFlashSale(id, data);
    const targetName = result.product?.name
      ? `${result.product.name}${result.variant?.name ? ` · ${result.variant.name}` : ''}`
      : id;
    await this.audit(req, 'UPDATE', 'flash_sale', id, `Cập nhật Flash sale ${result.salePrice.toLocaleString('vi-VN')}đ cho ${targetName}`);
    return result;
  }

  @ApiOperation({ summary: '[Admin] Xóa Flash sale (chặn 409 nếu đã phát sinh đơn hàng)' })
  @Delete('flash-sales/:id')
  async deleteFlashSale(@Req() req: SessionRequest, @Param('id', ParseUUIDPipe) id: string) {
    this.requireAdmin(req.user!.role);
    const result = await this.operations.deleteFlashSale(id);
    await this.audit(req, 'DELETE', 'flash_sale', id, `Xóa Flash sale của ${result.label ?? id}`);
    return { deleted: result.deleted, id: result.id };
  }

  @ApiOperation({ summary: '[Admin] Danh sách dịch vụ đi kèm (Service Addons)' })
  @Get('addons')
  addons(@Req() { user }: SessionRequest) {
    this.requireAdmin(user!.role);
    return this.operations.addons();
  }

  @ApiOperation({ summary: '[Admin] Tạo dịch vụ đi kèm mới' })
  @Post('addons')
  async createAddon(@Req() req: SessionRequest, @Body() data: ServiceAddonCreate) {
    this.requireAdmin(req.user!.role);
    const result = await this.operations.createAddon(data);
    await this.audit(req, 'CREATE', 'addon', result.id, `Tạo dịch vụ ${result.code}`);
    return result;
  }

  @ApiOperation({ summary: '[Admin] Cập nhật dịch vụ đi kèm' })
  @Patch('addons/:id')
  async updateAddon(
    @Req() req: SessionRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: ServiceAddonUpdate,
  ) {
    this.requireAdmin(req.user!.role);
    const result = await this.operations.updateAddon(id, data);
    await this.audit(req, 'UPDATE', 'addon', id, `Cập nhật dịch vụ ${result.code}`);
    return result;
  }

  @ApiOperation({ summary: '[Admin] Xóa dịch vụ đi kèm (chặn 409 nếu đã có đơn hàng sử dụng)' })
  @Delete('addons/:id')
  async deleteAddon(@Req() req: SessionRequest, @Param('id', ParseUUIDPipe) id: string) {
    this.requireAdmin(req.user!.role);
    const result = await this.operations.deleteAddon(id);
    await this.audit(req, 'DELETE', 'addon', id, `Xóa dịch vụ ${result.label ?? id}`);
    return { deleted: result.deleted, id: result.id };
  }

  @ApiOperation({ summary: '[Admin] Xóa đánh giá sản phẩm vi phạm/spam' })
  @Delete('reviews/:id')
  async deleteReview(@Req() req: SessionRequest, @Param('id', ParseUUIDPipe) id: string) {
    this.requireAdmin(req.user!.role);
    const result = await this.operations.deleteReview(id);
    await this.audit(req, 'DELETE', 'review', id, `Xóa đánh giá ${result.label ?? id}`);
    return { deleted: result.deleted, id: result.id };
  }

  private async audit(req: SessionRequest, action: string, resource: string, resourceId: string | undefined, summary: string) {
    if (!req.user) return;
    await this.operations.logAudit(
      { id: req.user.id, email: req.user.email },
      { action, resource, resourceId, summary, ip: req.ip },
    );
  }

  private requireAdmin(role: Role) {
    if (role !== Role.ADMIN) {
      throw new ForbiddenException('Tính năng này dành cho quản trị viên.');
    }
  }
}
