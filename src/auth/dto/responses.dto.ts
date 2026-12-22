import { ApiProperty } from '@nestjs/swagger';
import { STAFF_ROLES, type StaffRole } from '../../common/request-context.js';

export class SessionDto {
  @ApiProperty({ example: 'admin' })
  login!: string;

  @ApiProperty({ enum: STAFF_ROLES })
  role!: StaffRole;

  @ApiProperty({ format: 'date-time' })
  expiresAt!: string;
}

export class CsrfTokenDto {
  @ApiProperty({
    description:
      'Send this in the X-CSRFToken header of every POST/PUT/PATCH/DELETE.',
  })
  csrfToken!: string;
}

export class OtpRequestedDto {
  @ApiProperty({ example: 300 })
  expiresInSeconds!: number;
}

export class ProblemDto {
  @ApiProperty() type!: string;
  @ApiProperty() title!: string;
  @ApiProperty() status!: number;
  @ApiProperty() code!: string;
  @ApiProperty({ format: 'uuid' }) requestId!: string;
  @ApiProperty({
    required: false,
    description: 'Field name to message (validation errors)',
  })
  fields?: Record<string, string>;
}
