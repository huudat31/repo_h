import { PartialType } from '@nestjs/swagger';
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

const trim = ({ value }: { value: unknown }) => typeof value === 'string' ? value.trim() : value;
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
  @IsNumber(wholeDong)
  @Min(1)
  @Max(10000000000)
  price!: number;
}

export class ProductUpdate {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(180)
  name?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(5000)
  description?: string;

  @IsOptional()
  @IsNumber(wholeDong)
  @Min(1)
  @Max(10000000000)
  price?: number;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(12)
  @IsString({ each: true })
  @MaxLength(2048, { each: true })
  @Matches(/^(https?:\/\/[^\s]+|\/(?!\/)[^\s]+)$/i, { each: true })
  images?: string[];

  @IsOptional()
  @Transform(trim)
  @MaxLength(2048)
  @Matches(/^(https:\/\/[^/\s@]+\/|\/(?!\/))[^\s?#]+\.(glb|gltf)(?:\?[^\s#]*)?$/i)
  model3dUrl?: string | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1000000)
  lowStockThreshold?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100000)
  powerWatts?: number | null;

  @IsOptional()
  @IsBoolean()
  isPublished?: boolean;
}

class NewProductVariant extends VariantPriceUpdate {
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name: string;

  @Transform(trim)
  @Matches(/^[A-Z0-9][A-Z0-9._-]{0,63}$/i)
  sku: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1_000_000)
  stock?: number;
}

export class ProductCreate extends ProductUpdate {
  @Transform(trim)
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  @MaxLength(100)
  slug: string;

  @Transform(trim)
  @Matches(/^[A-Z0-9][A-Z0-9._-]{0,63}$/i)
  sku: string;

  @IsUUID()
  categoryId: string;

  @IsOptional()
  @IsUUID()
  brandId?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1_000_000)
  stock?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(120)
  warrantyMonths?: number;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(40)
  @ValidateNested({ each: true })
  @Type(() => NewProductVariant)
  variants?: NewProductVariant[];
}

export class UserUpdate {
  @IsOptional()
  @IsIn([Role.STAFF, Role.CUSTOMER])
  role?: Role;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UserCreate {
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  fullName: string;

  @Transform(({ value }) => typeof value === 'string' ? value.trim().toLowerCase() : value)
  @IsEmail()
  @MaxLength(254)
  email: string;

  @IsString()
  @MinLength(10)
  @MaxLength(72)
  password: string;

  @IsOptional()
  @Transform(trim)
  @Matches(/^\+?[0-9 -]{8,20}$/)
  phone?: string;

  @IsIn([Role.STAFF, Role.CUSTOMER])
  role: Role;
}

export class CategoryCreate {
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name: string;

  @Transform(trim)
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  @MaxLength(100)
  slug: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(1000)
  description?: string;

  @IsOptional()
  @IsUUID()
  parentId?: string | null;
}

export class CategoryUpdate extends PartialType(CategoryCreate) {}

export class VoucherCreate {
  @Transform(({ value }) => typeof value === 'string' ? value.trim().toUpperCase() : value)
  @Matches(/^[A-Z0-9_-]+$/)
  @MaxLength(40)
  code: string;

  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  title: string;

  @IsIn(['FIXED', 'PERCENT'])
  discountType: 'FIXED' | 'PERCENT';

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(10000000000)
  discountValue: number;

  @IsOptional()
  @IsNumber(wholeDong)
  @Min(0)
  @Max(10000000000)
  minOrderValue?: number;

  @IsOptional()
  @IsNumber(wholeDong)
  @Min(1)
  @Max(10000000000)
  maxDiscount?: number | null;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1000000)
  usageLimit?: number;

  @IsISO8601({ strict: true })
  validFrom: string;

  @IsISO8601({ strict: true })
  validTo: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class VoucherUpdate extends PartialType(VoucherCreate) {}

export class FlashSaleCreate {
  @IsUUID()
  productId: string;

  @IsNumber(wholeDong)
  @Min(1)
  @Max(10000000000)
  salePrice: number;

  @IsISO8601({ strict: true })
  startsAt: string;

  @IsISO8601({ strict: true })
  endsAt: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1000000)
  quantityLimit?: number | null;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class FlashSaleUpdate extends PartialType(FlashSaleCreate) {}
