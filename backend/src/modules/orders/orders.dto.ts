import { Type, Transform } from 'class-transformer';
import {
  ArrayMaxSize, ArrayMinSize, IsArray, IsBoolean, IsDefined, IsEnum, IsIn, IsInt, IsOptional,
  IsString, IsUUID, Length, Matches, Max, MaxLength, Min, ValidateNested,
} from 'class-validator';
import { OrderStatus, PaymentProvider, ReturnStatus, ShippingCarrier } from '@prisma/client';

const trim = ({ value }: { value: unknown }) => typeof value === 'string' ? value.trim() : value;

export class ShippingAddressDto {

  @Transform(trim)
  @IsString()
  @Length(1, 100)
  provinceName: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  provinceId?: number;

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(100)
  districtName?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  districtId?: number;

  @Transform(trim)
  @IsString()
  @Length(1, 100)
  wardName: string;

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(24)
  wardCode?: string;

  @Transform(trim)
  @IsString()
  @Length(2, 250)
  detailAddress: string;
}

export class OrderLineDto {

  @IsUUID()
  productId: string;

  @IsOptional()
  @IsUUID()
  variantId?: string;

  @IsInt()
  @Min(1)
  @Max(100)
  quantity: number;
}

export class CreateOrderDto {

  @Transform(trim)
  @IsString()
  @Length(2, 100)
  recipientName: string;

  @Transform(trim)
  @IsString()
  @Matches(/^\+?[0-9][0-9 .()-]{7,20}$/)
  recipientPhone: string;

  @IsDefined()
  @ValidateNested()
  @Type(() => ShippingAddressDto)
  shippingAddress: ShippingAddressDto;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => OrderLineDto)
  items: OrderLineDto[];

  @IsEnum(PaymentProvider)
  paymentProvider: PaymentProvider;

  @IsOptional()
  @IsEnum(ShippingCarrier)
  shippingCarrier?: ShippingCarrier;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @IsString({ each: true })
  @MaxLength(64, { each: true })
  addonCodes?: string[];

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(64)
  voucherCode?: string;

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;

  @IsOptional()
  @IsUUID()
  idempotencyKey?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(Number.MAX_SAFE_INTEGER)
  expectedFinalAmount?: number;
}

export class StaffOrdersQuery {

  @IsOptional()
  @IsEnum(OrderStatus)
  status?: OrderStatus;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10000) page = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100) pageSize = 20;
}

export class UpdateOrderStatusDto {

  @IsEnum(OrderStatus)
  status: OrderStatus;

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}

export class RequestOrderDecisionDto {

  @Transform(trim)
  @IsString()
  @Length(3, 500)
  reason: string;
}

export class GuestCancelOrderDto extends RequestOrderDecisionDto {

  @Transform(trim)
  @IsString()
  @Matches(/^\+?[0-9][0-9 .()-]{7,20}$/)
  phone: string;
}

export class ReturnDecisionDto {

  @IsIn([ReturnStatus.APPROVED, ReturnStatus.REJECTED])
  status: typeof ReturnStatus.APPROVED | typeof ReturnStatus.REJECTED;

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;

  @IsOptional()
  @IsBoolean()
  restock?: boolean;
}

export class PaymentReferenceDto {

  @Transform(trim)
  @IsOptional()
  @IsString()
  @Length(3, 100)
  reference?: string;
}
