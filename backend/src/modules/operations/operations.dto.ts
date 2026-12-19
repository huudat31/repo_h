import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { OrderStatus, Role } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEmail,
  IsEnum,
  IsIn,
  IsInt,
  IsISO8601,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const trimOrNull = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  return trimmed.length ? trimmed : null;
};
const lowerTrim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim().toLowerCase() : value);
const upperTrim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim().toUpperCase() : value);
const wholeDong = { maxDecimalPlaces: 0 };

export class ListQuery {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100000)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(150)
  search?: string;
}

export class OrdersQuery extends ListQuery {
  @IsOptional()
  @IsEnum(OrderStatus)
  status?: OrderStatus;
}

export class UsersQuery extends ListQuery {
  @IsOptional()
  @IsEnum(Role)
  role?: Role;
}

export class AuditLogsQuery extends ListQuery {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(40)
  resource?: string;
}

export class ReportsQuery {
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsISO8601({ strict: true })
  from?: string;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsISO8601({ strict: true })
  to?: string;
}

export class InventoryAdjustment {
  @IsUUID()
  productId: string;

  @IsOptional()
  @IsUUID()
  variantId?: string;

  @IsIn(['RECEIPT', 'COUNT'])
  kind: 'RECEIPT' | 'COUNT';

  @IsInt()
  @Min(0)
  @Max(1000000)
  quantity: number;

  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(300)
  reason: string;
}

export class VariantPriceUpdate {
  @ApiProperty({ example: 5490000 })
  @IsNumber(wholeDong)
  @Min(1)
  @Max(10000000000)
  price!: number;
}

export class VariantCreate extends VariantPriceUpdate {
  @ApiProperty({ example: 'Bản Bạc Inox (1.8L)' })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name: string;

  @ApiProperty({ example: 'TS-CAFE-PRO20-SLV' })
  @Transform(trim)
  @Matches(/^[A-Z0-9][A-Z0-9._-]{0,63}$/i)
  sku: string;

  @ApiPropertyOptional({ example: 15, default: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1_000_000)
  stock?: number;
}

export class VariantUpdate {
  @ApiPropertyOptional({ example: 'Bản Bạc Inox 2.0L' })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name?: string;

  @ApiPropertyOptional({ example: 'TS-CAFE-PRO20-SLV2' })
  @IsOptional()
  @Transform(trim)
  @Matches(/^[A-Z0-9][A-Z0-9._-]{0,63}$/i)
  sku?: string;

  @ApiPropertyOptional({ example: 5290000 })
  @IsOptional()
  @IsNumber(wholeDong)
  @Min(1)
  @Max(10000000000)
  price?: number;
}

export class ProductUpdate {
  @ApiPropertyOptional({ example: 'Nồi chiên không dầu Philips 6.2L' })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(180)
  name?: string;

  @ApiPropertyOptional({ example: 'noi-chien-philips-6-2l' })
  @IsOptional()
  @Transform(trim)
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  @MaxLength(100)
  slug?: string;

  @ApiPropertyOptional({ example: 'PH-AIRFRY-62' })
  @IsOptional()
  @Transform(trim)
  @Matches(/^[A-Z0-9][A-Z0-9._-]{0,63}$/i)
  sku?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  categoryId?: string;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @Transform(trimOrNull)
  @IsUUID()
  brandId?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @Transform(trimOrNull)
  @IsString()
  @MaxLength(500)
  shortDescription?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(5000)
  description?: string;

  @ApiPropertyOptional({ example: 3990000 })
  @IsOptional()
  @IsNumber(wholeDong)
  @Min(1)
  @Max(10000000000)
  price?: number;

  @ApiPropertyOptional({ nullable: true, example: 4590000 })
  @IsOptional()
  @IsNumber(wholeDong)
  @Min(1)
  @Max(10000000000)
  originalPrice?: number | null;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(12)
  @IsString({ each: true })
  @MaxLength(2048, { each: true })
  @Matches(/^(https?:\/\/[^\s]+|\/(?!\/)[^\s]+)$/i, { each: true })
  images?: string[];

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @Transform(trimOrNull)
  @MaxLength(2048)
  @Matches(/^(https:\/\/[^/\s@]+\/|\/(?!\/))[^\s?#]+\.(glb|gltf)(?:\?[^\s#]*)?$/i)
  model3dUrl?: string | null;

  @ApiPropertyOptional({ example: 5 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1000000)
  lowStockThreshold?: number;

  @ApiPropertyOptional({ nullable: true, example: 1800 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100000)
  powerWatts?: number | null;

  @ApiPropertyOptional({ example: 24 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(120)
  warrantyMonths?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isPublished?: boolean;
}

export class ProductCreate extends ProductUpdate {
  @ApiProperty({ example: 'noi-chien-philips-6-2l' })
  @Transform(trim)
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  @MaxLength(100)
  slug: string;

  @ApiProperty({ example: 'PH-AIRFRY-62' })
  @Transform(trim)
  @Matches(/^[A-Z0-9][A-Z0-9._-]{0,63}$/i)
  sku: string;

  @ApiProperty()
  @IsUUID()
  categoryId: string;

  @ApiPropertyOptional({ example: 10 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1_000_000)
  stock?: number;

  @ApiPropertyOptional({ type: [VariantCreate] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(40)
  @ValidateNested({ each: true })
  @Type(() => VariantCreate)
  variants?: VariantCreate[];
}

export class UserUpdate {
  @ApiPropertyOptional({ example: 'Nguyễn Văn B' })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  fullName?: string;

  @ApiPropertyOptional({ example: 'nhanvien@techstore.vn' })
  @IsOptional()
  @Transform(lowerTrim)
  @IsEmail()
  @MaxLength(254)
  email?: string;

  @ApiPropertyOptional({ nullable: true, example: '0909123456' })
  @IsOptional()
  @Transform(trimOrNull)
  @Matches(/^\+?[0-9 -]{8,20}$/)
  phone?: string | null;

  @ApiPropertyOptional({ description: 'Đặt lại mật khẩu mới (tối thiểu 10 ký tự)' })
  @IsOptional()
  @IsString()
  @MinLength(10)
  @MaxLength(72)
  password?: string;

  @ApiPropertyOptional({ enum: [Role.STAFF, Role.CUSTOMER] })
  @IsOptional()
  @IsIn([Role.STAFF, Role.CUSTOMER])
  role?: Role;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UserCreate {
  @ApiProperty({ example: 'Nguyễn Minh Khôi' })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  fullName: string;

  @ApiProperty({ example: 'staff.new@techstore.vn' })
  @Transform(lowerTrim)
  @IsEmail()
  @MaxLength(254)
  email: string;

  @ApiProperty({ minLength: 10 })
  @IsString()
  @MinLength(10)
  @MaxLength(72)
  password: string;

  @ApiPropertyOptional({ example: '0912345678' })
  @IsOptional()
  @Transform(trimOrNull)
  @Matches(/^\+?[0-9 -]{8,20}$/)
  phone?: string | null;

  @ApiProperty({ enum: [Role.STAFF, Role.CUSTOMER] })
  @IsIn([Role.STAFF, Role.CUSTOMER])
  role: Role;
}

export class BrandCreate {
  @ApiProperty({ example: 'Lock&Lock' })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name: string;

  @ApiProperty({ example: 'lock-and-lock' })
  @Transform(trim)
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  @MaxLength(100)
  slug: string;

  @ApiPropertyOptional({ nullable: true, example: 'Hàn Quốc' })
  @IsOptional()
  @Transform(trimOrNull)
  @IsString()
  @MaxLength(100)
  origin?: string | null;

  @ApiPropertyOptional({ nullable: true, example: '/images/brands/lock.png' })
  @IsOptional()
  @Transform(trimOrNull)
  @IsString()
  @MaxLength(2048)
  @Matches(/^(https?:\/\/[^\s]+|\/(?!\/)[^\s]+)$/i)
  logoUrl?: string | null;
}

export class BrandUpdate extends PartialType(BrandCreate) {}

export class ServiceAddonCreate {
  @ApiProperty({ example: 'Lắp đặt tận nhà nội thành' })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name: string;

  @ApiProperty({ example: 'INSTALL_PRO' })
  @Transform(upperTrim)
  @Matches(/^[A-Z0-9_-]+$/)
  @MaxLength(40)
  code: string;

  @ApiProperty({ example: 250000 })
  @IsNumber(wholeDong)
  @Min(0)
  @Max(10000000000)
  price: number;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @Transform(trimOrNull)
  @IsString()
  @MaxLength(1000)
  description?: string | null;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class ServiceAddonUpdate extends PartialType(ServiceAddonCreate) {}

export class CategoryCreate {
  @ApiProperty({ example: 'Thiết bị nhà bếp' })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name: string;

  @ApiProperty({ example: 'thiet-bi-nha-bep' })
  @Transform(trim)
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  @MaxLength(100)
  slug: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(1000)
  description?: string;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @Transform(trimOrNull)
  @IsUUID()
  parentId?: string | null;
}

export class CategoryUpdate extends PartialType(CategoryCreate) {}

export class VoucherCreate {
  @ApiProperty({ example: 'GIAM200K' })
  @Transform(upperTrim)
  @Matches(/^[A-Z0-9_-]+$/)
  @MaxLength(40)
  code: string;

  @ApiProperty({ example: 'Giảm 200.000đ cho đơn từ 1.5 triệu' })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  title: string;

  @ApiProperty({ enum: ['FIXED', 'PERCENT'] })
  @IsIn(['FIXED', 'PERCENT'])
  discountType: 'FIXED' | 'PERCENT';

  @ApiProperty({ example: 200000 })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(10000000000)
  discountValue: number;

  @ApiPropertyOptional({ example: 1500000 })
  @IsOptional()
  @IsNumber(wholeDong)
  @Min(0)
  @Max(10000000000)
  minOrderValue?: number;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsNumber(wholeDong)
  @Min(1)
  @Max(10000000000)
  maxDiscount?: number | null;

  @ApiPropertyOptional({ example: 100 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1000000)
  usageLimit?: number;

  @ApiPropertyOptional({ nullable: true, example: 1, description: 'Số lần tối đa mỗi khách hàng được dùng mã' })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1000)
  maxPerUser?: number | null;

  @ApiProperty({ example: '2026-12-17T00:00:00.000Z' })
  @IsISO8601({ strict: true })
  validFrom: string;

  @ApiProperty({ example: '2027-01-17T00:00:00.000Z' })
  @IsISO8601({ strict: true })
  validTo: string;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class VoucherUpdate extends PartialType(VoucherCreate) {}

export class FlashSaleCreate {
  @ApiProperty()
  @IsUUID()
  productId: string;

  @ApiPropertyOptional({ nullable: true, description: 'ID biến thể cụ thể (để trống nếu áp dụng toàn sản phẩm)' })
  @IsOptional()
  @Transform(trimOrNull)
  @IsUUID()
  variantId?: string | null;

  @ApiProperty({ example: 4690000 })
  @IsNumber(wholeDong)
  @Min(1)
  @Max(10000000000)
  salePrice: number;

  @ApiProperty({ example: '2026-12-17T00:00:00.000Z' })
  @IsISO8601({ strict: true })
  startsAt: string;

  @ApiProperty({ example: '2026-12-24T00:00:00.000Z' })
  @IsISO8601({ strict: true })
  endsAt: string;

  @ApiPropertyOptional({ nullable: true, example: 10 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1000000)
  quantityLimit?: number | null;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class FlashSaleUpdate extends PartialType(FlashSaleCreate) {}
