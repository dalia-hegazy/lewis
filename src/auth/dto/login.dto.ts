import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsString, Length, Matches } from 'class-validator';

const canonicalLogin = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

export class OtpRequestDto {
  @ApiProperty({
    maxLength: 80,
    example: 'admin',
    description: 'Canonical lower-case staff login.',
  })
  @Transform(canonicalLogin)
  @IsString()
  @Length(1, 80)
  login!: string;

  @ApiProperty({ maxLength: 256, writeOnly: true })
  @IsString()
  @Length(1, 256)
  password!: string;
}

export class LoginDto extends OtpRequestDto {
  @ApiProperty({
    pattern: '^[0-9]{6}$',
    example: '123456',
    writeOnly: true,
    description: 'Code received by SMS.',
  })
  @IsString()
  @Matches(/^[0-9]{6}$/, { message: 'otp must be exactly 6 digits' })
  otp!: string;
}

export class StepUpDto {
  @ApiProperty({
    pattern: '^[0-9]{6}$',
    example: '123456',
    writeOnly: true,
    description: 'Fresh step-up code (POST /session/step-up-otp).',
  })
  @IsString()
  @Matches(/^[0-9]{6}$/, { message: 'otp must be exactly 6 digits' })
  otp!: string;
}
