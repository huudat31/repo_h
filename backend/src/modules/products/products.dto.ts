import { Transform } from 'class-transformer';
import { IsBoolean, IsIn, IsInt, IsNumber, IsOptional, IsString, IsUUID, Matches, Max, MaxLength, Min } from 'class-validator';

export const productSorts = ['newest', 'price_asc', 'price_desc', 'rating_desc', 'best_selling'] as const;
export type ProductSort = typeof productSorts[number];

const optionalText = ({ value }: { value: unknown }) => typeof value === 'string' ? value.trim() || undefined : value;

function optionalNumber(input: { value: unknown }) {
  const value = optionalText(input);
  if (typeof value !== 'string') return value;
  return /^\d+(?:\.\d+)?$/.test(value) ? Number(value) : value;
}

function optionalBoolean(input: { value: unknown }) {
  const value = optionalText(input);
  if (value === 'true') return true;
  if (value === 'false') return false;
  return value;
}

export class CatalogScopeQueryDto {
  @Transform(optionalText)
  @IsOptional()
  @IsUUID()
  categoryId?: string;
}

export class ListProductsQueryDto extends CatalogScopeQueryDto {
  @Transform(optionalText)
  @IsOptional()
  @IsString()
  @MaxLength(120)
  search?: string;

  @Transform(optionalText)
  @IsOptional()
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  @MaxLength(100)
  brandSlug?: string;

  @Transform(optionalBoolean)
  @IsOptional()
  @IsBoolean()
  hasInverter?: boolean;

  @Transform(optionalBoolean)
  @IsOptional()
  @IsBoolean()
  onSale?: boolean;

  @Transform(optionalNumber)
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(10_000_000_000)
  minPrice?: number;

  @Transform(optionalNumber)
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(10_000_000_000)
  maxPrice?: number;

  @Transform(optionalNumber)
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100_000)
  minPower?: number;

  @Transform(optionalNumber)
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100_000)
  maxPower?: number;

  @Transform(optionalNumber)
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(5)
  minRating?: number;

  @Transform(optionalNumber)
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(10_000)
  page?: number;

  @Transform(optionalNumber)
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @Transform(optionalText)
  @IsOptional()
  @IsIn(productSorts)
  sort?: ProductSort;
}

export class CompareProductsQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(512)
  ids?: string;
}
