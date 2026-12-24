import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Matches,
  Max,
  Min,
} from 'class-validator';

export const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const bool = ({ value }: { value: unknown }) =>
  value === 'true' ? true : value === 'false' ? false : value;

export class GroupsQuery {
  @ApiPropertyOptional({ enum: ['category', 'collection'] })
  @IsOptional()
  @IsIn(['category', 'collection'])
  kind?: 'category' | 'collection';
}

export class ProductsQuery {
  @ApiPropertyOptional({ maxLength: 80 })
  @IsOptional()
  @IsString()
  @Length(1, 80)
  q?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @Matches(SLUG_RE)
  @Length(1, 90)
  group?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(24)
  karat?: number;
  @ApiPropertyOptional()
  @IsOptional()
  @Transform(bool)
  @IsBoolean()
  available?: boolean;
  @ApiPropertyOptional({ enum: ['name', 'weight', 'price'] })
  @IsOptional()
  @IsIn(['name', 'weight', 'price'])
  sort?: 'name' | 'weight' | 'price';
  @ApiPropertyOptional({ default: 24 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(48)
  limit?: number;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(1, 512)
  cursor?: string;
}

export class EstimateDto {
  @ApiProperty({
    example: 2000000,
    description: 'Budget in piastres (EGP minor units)',
  })
  @IsInt()
  @Min(1)
  @Max(9_000_000_000_000)
  budgetMinor!: number;

  @ApiProperty({ example: 21 }) @IsInt() @Min(1) @Max(24) karat!: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Matches(SLUG_RE)
  @Length(1, 90)
  category?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(1, 512)
  cursor?: string;
  @ApiPropertyOptional({ default: 24 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(48)
  limit?: number;
}
