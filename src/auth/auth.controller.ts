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
  ApiAcceptedResponse,
  ApiBody,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { BuyerSessionService } from '../buyer/buyer-session.service.js';
import { Problems } from '../common/problem.js';
import { ApiProblems, TAGS } from '../common/swagger.js';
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
  SessionDto,
} from './dto/responses.dto.js';

const meta = (req: AppRequest): RequestMeta => ({
  ip: req.ip ?? 'unknown',
  requestId: req.requestId,
});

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
  @ApiTags(TAGS.session)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: '1 · Get a CSRF token (sets the HttpOnly secret cookie)',
    description:
      'Send the token as X-CSRFToken on every POST/PUT/PATCH/DELETE. Fetch a new one after any sign-in, ' +
      'registration confirm or sign-out, because those rotate the secret.',
  })
  @ApiOkResponse({ type: CsrfTokenDto })
  csrfToken(
    @Req() req: AppRequest,
    @Res({ passthrough: true }) res: Response,
  ): CsrfTokenDto {
    return { csrfToken: this.csrf.issue(req, res) };
  }

  @Post('sessions/otp-requests')
  @ApiTags(TAGS.staffAuth)
  @HttpCode(202)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: '1 · Sign-in step 1: check login + password, send an SMS code',
    description:
      'Always answers 202, whether or not the login exists, so logins cannot be enumerated. ' +
      'A code is sent only if the password is right and the account is enabled with a phone number.',
  })
  @ApiBody({ type: OtpRequestDto })
  @ApiAcceptedResponse({ type: OtpRequestedDto })
  @ApiProblems(403, 422, 429)
  async requestOtp(
    @Body() dto: OtpRequestDto,
    @Req() req: AppRequest,
  ): Promise<OtpRequestedDto> {
    await this.auth.requestOtp(dto.login, dto.password, meta(req));
    return { expiresInSeconds: Math.round(this.cfg.otpTtlMs / 1000) };
  }

  @Post('sessions')
  @ApiTags(TAGS.staffAuth)
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: '2 · B07 · Sign-in step 2: login + password + SMS code',
    description:
      'Rotates the session cookie and the CSRF secret. Call GET /csrf-token again afterwards.',
  })
  @ApiBody({ type: LoginDto })
  @ApiOkResponse({ type: SessionDto, description: 'Sets the staff cookie' })
  @ApiProblems(401, 403, 422, 429)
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
    return {
      login: dto.login,
      role: result.role,
      expiresAt: result.expiresAt.toISOString(),
    };
  }

  @Get('session')
  @ApiTags(TAGS.staffAuth)
  @StaffOnly()
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: '3 · B08 · Current staff session',
    description:
      'Checks enabled, idle timeout, absolute expiry and auth epoch on every call.',
  })
  @ApiOkResponse({ type: SessionDto })
  session(@CurrentStaff() staff: AuthenticatedStaff): SessionDto {
    return {
      login: staff.login,
      role: staff.role,
      expiresAt: staff.sessionExpiresAt.toISOString(),
    };
  }

  @Post('session/step-up-otp')
  @ApiTags(TAGS.staffAuth)
  @StaffOnly()
  @HttpCode(202)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: '4 · Step-up: send a fresh SMS code to the signed-in staff member',
    description:
      'Required before publish (B29), refund decisions (X21) and coverage decisions (N26).',
  })
  @ApiAcceptedResponse({ type: OtpRequestedDto })
  @ApiProblems(401, 403, 422, 429)
  async stepUp(
    @CurrentStaff() staff: AuthenticatedStaff,
    @Req() req: AppRequest,
  ): Promise<OtpRequestedDto> {
    await this.auth.requestStepUp(staff, meta(req));
    return { expiresInSeconds: Math.round(this.cfg.otpTtlMs / 1000) };
  }

  @Delete('session')
  @ApiTags(TAGS.session)
  @HttpCode(204)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: '2 · B09 / N04 · Sign out (staff and/or customer)',
    description:
      'Revokes whichever live session cookie is present (staff, buyer, or both) and rotates the CSRF secret.',
  })
  @ApiNoContentResponse()
  @ApiProblems(401, 403)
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
