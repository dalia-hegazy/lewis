import { applyDecorators } from '@nestjs/common';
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
  ValidateBy,
} from 'class-validator';

export const normEmail = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

/** Canonical mobile numbers accepted at launch: Egypt (+201…) and USA/NANP (+1…). */
export const MOBILE_E164 = /^(\+201[0125][0-9]{8}|\+1[2-9][0-9]{9})$/;
const EMAIL_SHAPE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const PASSWORD_RULE = /^(?=.*[A-Za-z])(?=.*[0-9]).+$/;
const CODE = /^[0-9]{6}$/;

const stripPhone = (v: string) => v.replace(/[\s().-]/g, '');
const normPhone = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? stripPhone(value) : value;
const normLogin = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') return value;
  const v = value.trim();
  return v.includes('@') ? v.toLowerCase() : stripPhone(v);
};

export type LoginIdentifier = { email: string } | { phone: string };

export function parseLogin(login: string): LoginIdentifier {
  return login.includes('@') ? { email: login } : { phone: login };
}

const IsLoginIdentifier = () =>
  ValidateBy({
    name: 'isLoginIdentifier',
    validator: {
      validate: (v: unknown) =>
        typeof v === 'string' &&
        v.length <= 254 &&
        (v.includes('@') ? EMAIL_SHAPE.test(v) : MOBILE_E164.test(v)),
      defaultMessage: () =>
        'login must be an email or a mobile number in E.164 form, e.g. +201012345678',
    },
  });

const PasswordField = () =>
  applyDecorators(
    ApiProperty({
      minLength: 8,
      maxLength: 128,
      writeOnly: true,
      description: 'At least 8 characters with a letter and a number.',
    }),
    IsNotEmpty({ message: 'password is required' }),
    IsString(),
    Length(8, 128, { message: 'password must be 8 to 128 characters' }),
    Matches(PASSWORD_RULE, {
      message: 'password must contain a letter and a number',
    }),
  );

const CodeField = (name: string, description: string) =>
  applyDecorators(
    ApiProperty({
      pattern: '^[0-9]{6}$',
      example: '123456',
      writeOnly: true,
      description,
    }),
    IsString(),
    Matches(CODE, { message: `${name} must be exactly 6 digits` }),
  );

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
  @ApiProperty({ format: 'uuid' }) @IsUUID() challengeId!: string;
  @CodeField('proof', 'Code received by email.') proof!: string;
}

export class RegisterDto {
  @ApiProperty({
    example: '+201012345678',
    description:
      'Mobile in E.164 (+201… Egypt or +1… USA). Spaces, dashes and brackets are ignored.',
  })
  @Transform(normPhone)
  @IsNotEmpty({ message: 'phone is required' })
  @IsString()
  @Matches(MOBILE_E164, {
    message: 'phone must be a mobile number in E.164 form, e.g. +201012345678',
  })
  phone!: string;

  @ApiProperty({ example: 'buyer@example.com' })
  @Transform(normEmail)
  @IsNotEmpty({ message: 'email is required' })
  @IsEmail({}, { message: 'email must be a valid email address' })
  @Length(3, 254)
  email!: string;

  @PasswordField() password!: string;
}

export class RegisterConfirmDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() challengeId!: string;
  @CodeField('phoneProof', 'Code received by SMS.') phoneProof!: string;
  @CodeField('emailProof', 'Code received by email.') emailProof!: string;
}

export class PasswordLoginDto {
  @ApiProperty({
    example: '+201012345678',
    description: 'The account email, or its mobile number in E.164.',
  })
  @Transform(normLogin)
  @IsNotEmpty({ message: 'login is required' })
  @IsLoginIdentifier()
  login!: string;

  @ApiProperty({ maxLength: 256, writeOnly: true })
  @IsNotEmpty({ message: 'password is required' })
  @IsString()
  @Length(1, 256)
  password!: string;
}

export class ForgotPasswordDto {
  @ApiProperty({
    example: '+201012345678',
    description: 'The account email, or its mobile number in E.164.',
  })
  @Transform(normLogin)
  @IsNotEmpty({ message: 'login is required' })
  @IsLoginIdentifier()
  login!: string;
}

export class ResetPasswordDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() challengeId!: string;
  @CodeField('proof', 'Code received by SMS.') proof!: string;
  @PasswordField() password!: string;
}

export class ChallengeAcceptedDto {
  @ApiProperty({ example: true }) accepted!: true;
  @ApiProperty({
    format: 'uuid',
    description:
      'Always returned, even when nothing was sent, so accounts cannot be discovered.',
  })
  challengeId!: string;
  @ApiProperty({ example: 300 }) expiresInSeconds!: number;
}

export class BuyerSessionDto {
  @ApiProperty({ enum: ['guest', 'buyer'] }) scope!: 'guest' | 'buyer';
  @ApiProperty({ format: 'date-time' }) expiresAt!: string;
}

export class MeDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ example: 'b***@example.com' }) maskedEmail!: string;
  @ApiProperty({ example: '+20 ••• ••• 5678', nullable: true })
  maskedPhone!: string | null;
}
