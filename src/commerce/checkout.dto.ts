import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  Equals,
  IsEmail,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Matches,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { normEmail } from '../buyer/buyer.dto.js';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : value;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export class AddressDto {
  @ApiProperty({ maxLength: 160 })
  @Transform(trim)
  @IsString()
  @Length(1, 160)
  fullName!: string;
  @ApiProperty({ maxLength: 255 })
  @Transform(trim)
  @IsString()
  @Length(1, 255)
  street!: string;
  @ApiProperty({ maxLength: 100 })
  @Transform(trim)
  @IsString()
  @Length(1, 100)
  city!: string;
  @ApiProperty({
    example: 'cairo',
    description: 'Shipping zone slug from the active coverage table',
  })
  @Matches(SLUG)
  @Length(1, 90)
  zone!: string;
  @ApiProperty({ example: 'EG' })
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @Matches(/^[A-Z]{2}$/)
  country!: string;
  @ApiPropertyOptional()
  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(1, 20)
  postal?: string;
}

export class DeliveryDto {
  @ApiProperty({ type: AddressDto })
  @ValidateNested()
  @Type(() => AddressDto)
  shipping!: AddressDto;
  @ApiPropertyOptional({
    type: AddressDto,
    description: 'Omit to bill to the shipping address',
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => AddressDto)
  billing?: AddressDto;
  @ApiProperty({ example: '+201000000000' })
  @Transform(({ value }) =>
    typeof value === 'string' ? value.replace(/[\s()-]/g, '') : value,
  )
  @Matches(/^\+?[0-9]{8,15}$/, {
    message: 'phone must be 8–15 digits, optionally starting with +',
  })
  phone!: string;
  @ApiPropertyOptional()
  @IsOptional()
  @Transform(normEmail)
  @IsEmail()
  @Length(3, 254)
  email?: string;
  @ApiProperty({ example: 'insured' })
  @Matches(SLUG)
  @Length(1, 90)
  method!: string;
  @ApiPropertyOptional({ example: 'WELCOME5' })
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @Matches(/^[A-Z0-9_-]{1,32}$/)
  coupon?: string;
}

export class CommitDto {
  @ApiProperty({ type: DeliveryDto })
  @ValidateNested()
  @Type(() => DeliveryDto)
  delivery!: DeliveryDto;
  @ApiProperty() @IsString() @Length(10, 200) quoteToken!: string;
  @ApiProperty({
    description: 'The policyRef from the offer, as accepted by the buyer',
  })
  @IsString()
  @Length(1, 200)
  acceptedPolicy!: string;
}

export class QuantityDto {
  @ApiProperty({ minimum: 1, maximum: 99 })
  @IsInt()
  @Min(1)
  @Max(99)
  qty!: number;
}

export class WhyDto {
  @ApiProperty({ maxLength: 100 })
  @Transform(trim)
  @IsString()
  @Length(1, 100)
  reason!: string;
}

export const NoExtra = Equals;
