import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
} from 'class-validator';

export const normEmail = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

export class ChallengeDto {
  @ApiProperty({ example: 'buyer@example.com' })
  @Transform(normEmail)
  @IsEmail()
  @Length(3, 254)
  email!: string;

  @ApiProperty({ enum: ['signin', 'checkout', 'order_recovery'] })
  @IsIn(['signin', 'checkout', 'order_recovery'])
  purpose!: 'signin' | 'checkout' | 'order_recovery';

  @ApiPropertyOptional({
    example: 'LJ-7K2M9QXA',
    description: 'Required for order_recovery (U10)',
  })
  @IsOptional()
  @IsString()
  @Matches(/^LJ-[A-Z0-9]{8}$/)
  orderRef?: string;
}

export class ConfirmDto {
  @ApiProperty() @IsUUID() challengeId!: string;
  @ApiProperty({ example: '123456' })
  @IsString()
  @Matches(/^[0-9]{6}$/)
  proof!: string;
}

const PASSWORD_RULE = /^(?=.*[A-Za-z])(?=.*[0-9]).+$/;
const E164 = /^\+[1-9][0-9]{7,14}$/;
const normPhone = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.replace(/[\s()-]/g, '') : value;

export class AccountEmailDto {
  @ApiProperty({ example: 'buyer@example.com' })
  @Transform(normEmail)
  @IsNotEmpty({ message: 'email is required' })
  @IsEmail({}, { message: 'email must be a valid email address' })
  @Length(3, 254)
  email!: string;
}

export class RegisterDto extends AccountEmailDto {
  @ApiProperty({
    minLength: 8,
    maxLength: 128,
    writeOnly: true,
    description: 'At least 8 characters with a letter and a number.',
  })
  @IsNotEmpty({ message: 'password is required' })
  @IsString()
  @Length(8, 128, { message: 'password must be 8 to 128 characters' })
  @Matches(PASSWORD_RULE, {
    message: 'password must contain a letter and a number',
  })
  password!: string;

  @ApiPropertyOptional({
    example: '+201012345678',
    description: 'E.164 mobile number (+20… or +1…).',
  })
  @IsOptional()
  @Transform(normPhone)
  @IsString()
  @Matches(E164, { message: 'phone must be in E.164 form, e.g. +201012345678' })
  phone?: string;
}

export class PasswordLoginDto extends AccountEmailDto {
  @ApiProperty({ maxLength: 256, writeOnly: true })
  @IsNotEmpty({ message: 'password is required' })
  @IsString()
  @Length(1, 256)
  password!: string;
}

export class ResetPasswordDto extends ConfirmDto {
  @ApiProperty({
    minLength: 8,
    maxLength: 128,
    writeOnly: true,
    description: 'At least 8 characters with a letter and a number.',
  })
  @IsNotEmpty({ message: 'password is required' })
  @IsString()
  @Length(8, 128, { message: 'password must be 8 to 128 characters' })
  @Matches(PASSWORD_RULE, {
    message: 'password must contain a letter and a number',
  })
  password!: string;
}
