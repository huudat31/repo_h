import { Transform } from 'class-transformer';
import { IsBoolean, IsEmail, IsInt, IsOptional, IsString, Length, MaxLength, Min } from 'class-validator';

const trim = ({ value }: { value: unknown }) => typeof value === 'string' ? value.trim() : value;
const email = ({ value }: { value: unknown }) => typeof value === 'string' ? value.trim().toLowerCase() : value;

export class LoginDto {

  @Transform(email)
  @IsEmail()
  @MaxLength(254)
  email: string;

  @IsString()
  @Length(1, 72)
  password: string;
}

export class RegisterDto extends LoginDto {

  @IsString()
  @Length(8, 72)
  declare password: string;

  @Transform(trim)
  @IsString()
  @Length(2, 100)
  fullName: string;

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(24)
  phone?: string;
}

export class ChangePasswordDto {

  @IsString()
  @Length(1, 72)
  currentPassword: string;

  @IsString()
  @Length(8, 72)
  newPassword: string;
}

export class ForgotPasswordDto {
  @Transform(email)
  @IsEmail()
  @MaxLength(254)
  email: string;
}

export class ResetPasswordDto {
  @Transform(trim)
  @IsString()
  @Length(32, 128)
  token: string;

  @IsString()
  @Length(8, 72)
  newPassword: string;
}

export class SaveAddressDto {

  @Transform(trim)
  @IsString()
  @Length(2, 100)
  recipientName: string;

  @Transform(trim)
  @IsString()
  @Length(8, 24)
  phone: string;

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

  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;
}
