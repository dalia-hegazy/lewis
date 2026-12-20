import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Inject,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import {
  ApiBody,
  ApiHeader,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiAcceptedResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { BuyerSessionService } from '../buyer/buyer-session.service.js';
import { Problems } from '../common/problem.js';
import type {
  AppRequest,
  AuthenticatedStaff,
} from '../common/request-context.js';
import { AUTH_CONFIG, type AuthConfig } from './auth.config.js';
import { AuthService, type RequestMeta } from './auth.service.js';
import { CookieService } from './cookie.service.js';
import { CsrfService } from './csrf.service.js';
import { CurrentStaff, StaffOnly } from './decorators.js';
import { LoginDto, OtpRequestDto } from './dto/login.dto.js';
import {
  CsrfTokenDto,
  OtpRequestedDto,
  ProblemDto,
  SessionDto,
} from './dto/responses.dto.js';

const csrfHeader = ApiHeader({
  name: 'X-CSRFToken',
  required: false,
  description:
    'REQUIRED by the server. From GET /csrf-token. The /docs page adds it for you.',
});
const problem = (status: number, description: string) =>
  ApiResponse({ status, description, type: ProblemDto });

const meta = (req: AppRequest): RequestMeta => ({
  ip: req.ip ?? 'unknown',
  requestId: req.requestId,
});

@ApiTags('Identity')
@Controller()
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly cookies: CookieService,
    private readonly csrf: CsrfService,
    @Inject(AUTH_CONFIG) private readonly cfg: AuthConfig,
    private readonly buyers: BuyerSessionService,
  ) {}

  @Get('csrf-token')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Get a CSRF token (also sets the HttpOnly secret cookie)',
  })
  @ApiOkResponse({ type: CsrfTokenDto })
  csrfToken(
    @Req() req: AppRequest,
    @Res({ passthrough: true }) res: Response,
  ): CsrfTokenDto {
    return { csrfToken: this.csrf.issue(req, res) };
  }

  @Post('sessions/otp-requests')
  @HttpCode(202)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Sign-in step 1: check the password and send an SMS code',
    description:
      'Always answers 202, whether or not the login exists, so logins cannot be enumerated. ' +
      'A code is sent only if the password is right and the account is enabled with a phone number.',
  })
  @csrfHeader
  @ApiBody({ type: OtpRequestDto })
  @ApiAcceptedResponse({ type: OtpRequestedDto })
  @problem(403, 'CSRF rejected')
  @problem(422, 'Invalid fields')
  @problem(429, 'Throttled. Observe Retry-After')
  async requestOtp(
    @Body() dto: OtpRequestDto,
    @Req() req: AppRequest,
  ): Promise<OtpRequestedDto> {
    await this.auth.requestOtp(dto.login, dto.password, meta(req));
    return { expiresInSeconds: Math.round(this.cfg.otpTtlMs / 1000) };
  }

  @Post('sessions')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'B07 · Sign-in step 2: verify password + SMS code',
    description:
      'Rotates the session cookie and the CSRF secret. Call GET /csrf-token again afterwards.',
  })
  @csrfHeader
  @ApiBody({ type: LoginDto })
  @ApiOkResponse({
    type: SessionDto,
    description: 'Sets the __Host-staff cookie',
  })
  @problem(401, 'Sign-in failed (same answer for every reason)')
  @problem(403, 'CSRF rejected')
  @problem(422, 'Invalid fields')
  @problem(429, 'Throttled. Observe Retry-After')
  async login(
    @Body() dto: LoginDto,
    @Req() req: AppRequest,
    @Res({ passthrough: true }) res: Response,
  ): Promise<SessionDto> {
    const result = await this.auth.login(
      dto.login,
      dto.password,
      dto.otp,
      meta(req),
    );
    this.cookies.setSession(res, result.token, result.expiresAt);
    this.csrf.rotate(res);
    return { role: result.role, expiresAt: result.expiresAt.toISOString() };
  }

  @Get('session')
  @StaffOnly()
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary:
      'B08 · Current session (checks enabled, expiry and epoch every call)',
  })
  @ApiOkResponse({ type: SessionDto })
  session(@CurrentStaff() staff: AuthenticatedStaff): SessionDto {
    return {
      role: staff.role,
      expiresAt: staff.sessionExpiresAt.toISOString(),
    };
  }

  @Post('session/step-up-otp')
  @StaffOnly()
  @HttpCode(202)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Step-up: send a fresh SMS code to the signed-in staff member',
    description:
      'Required before publish (B29), refund decisions (X21) and coverage decisions (N26).',
  })
  @csrfHeader
  @ApiAcceptedResponse({ type: OtpRequestedDto })
  @problem(429, 'Throttled. Observe Retry-After')
  async stepUp(
    @CurrentStaff() staff: AuthenticatedStaff,
    @Req() req: AppRequest,
  ): Promise<OtpRequestedDto> {
    await this.auth.requestStepUp(staff, meta(req));
    return { expiresInSeconds: Math.round(this.cfg.otpTtlMs / 1000) };
  }

  @Delete('session')
  @HttpCode(204)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary:
      'B09 / N04 · Sign out: revoke this staff and/or buyer session and expire the cookies',
    description:
      'Staff and buyer sessions are independent; whichever cookie is present is revoked.',
  })
  @csrfHeader
  @ApiNoContentResponse()
  @problem(401, 'No live session')
  @problem(403, 'CSRF rejected')
  async logout(
    @Req() req: AppRequest,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    const token: unknown = req.cookies?.[this.cfg.sessionCookie];
    const staff =
      typeof token === 'string' ? await this.auth.authenticate(token) : null;
    const buyer = await this.buyers.authenticate(
      req.cookies?.[this.buyers.cookieName],
    );
    if (!staff && !buyer) {
      if (token !== undefined) this.cookies.clearSession(res);
      throw Problems.unauthenticated();
    }
    if (staff) {
      await this.auth.logout(staff, meta(req));
      this.cookies.clearSession(res);
    }
    if (buyer) await this.buyers.revoke(buyer.sessionId, res);
    this.csrf.rotate(res);
  }
}
