import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import {
  ApiAcceptedResponse,
  ApiBody,
  ApiNoContentResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { CsrfService } from '../auth/csrf.service.js';
import { RateLimit, RateLimitGuard } from '../common/rate-limit.guard.js';
import type {
  AppRequest,
  AuthenticatedBuyer,
} from '../common/request-context.js';
import { BuyerAccountService } from './buyer-account.service.js';
import { BuyerIdentityService } from './buyer-identity.service.js';
import { BuyerSessionService } from './buyer-session.service.js';
import { BuyerSessionGuard, CurrentBuyer } from './buyer.guard.js';
import {
  AccountEmailDto,
  ChallengeDto,
  ConfirmDto,
  PasswordLoginDto,
  RegisterDto,
  ResetPasswordDto,
} from './buyer.dto.js';

@ApiTags('Buyer identity')
@Controller()
@UseGuards(RateLimitGuard)
export class BuyerController {
  constructor(
    private readonly identity: BuyerIdentityService,
    private readonly sessions: BuyerSessionService,
    private readonly csrf: CsrfService,
    private readonly accounts: BuyerAccountService,
  ) {}

  private async current(req: AppRequest, res: Response) {
    return (
      (await this.sessions.authenticate(
        req.cookies?.[this.sessions.cookieName],
      )) ?? (await this.sessions.createGuest(res))
    );
  }

  @Post('auth/challenges')
  @HttpCode(202)
  @RateLimit('challenge', 10)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary:
      'N01 · Start email verification (sign-in, guest checkout contact, or order recovery)',
    description:
      'Same 202 for every email. Starts a guest session if none. The code arrives by email.',
  })
  async challenge(
    @Body() dto: ChallengeDto,
    @Req() req: AppRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    const session = await this.current(req, res);
    const { challengeId } = await this.identity.start(
      session,
      dto,
      req.requestId,
    );
    return { accepted: true, challengeId };
  }

  @Post('auth/confirm')
  @HttpCode(200)
  @UseGuards(BuyerSessionGuard)
  @RateLimit('challenge', 20)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary:
      'N02 · Confirm the code once; rotates the buyer session (fetch a new CSRF token after)',
  })
  async confirm(
    @Body() dto: ConfirmDto,
    @CurrentBuyer() buyer: AuthenticatedBuyer,
    @Req() req: AppRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    const out = await this.identity.confirm(
      buyer,
      dto.challengeId,
      dto.proof,
      res,
      req.requestId,
    );
    this.csrf.rotate(res);
    return out;
  }

  @Post('auth/register')
  @HttpCode(202)
  @RateLimit('challenge', 10)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Create a password account (email and password required)',
    description:
      'Same 202 for every email. A code is emailed only when the email has no password account yet. ' +
      'Finish with POST /auth/confirm; the account and password exist only after the code is confirmed.',
  })
  @ApiBody({ type: RegisterDto })
  @ApiAcceptedResponse({ description: '{ accepted: true, challengeId }' })
  async register(
    @Body() dto: RegisterDto,
    @Req() req: AppRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    const session = await this.current(req, res);
    const { challengeId } = await this.accounts.register(
      session,
      dto,
      req.requestId,
    );
    return { accepted: true, challengeId };
  }

  @Post('auth/login')
  @HttpCode(200)
  @RateLimit('login', 20)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary:
      'Sign in with email and password; rotates the buyer session (fetch a new CSRF token after)',
    description:
      '401 invalid_credentials for every failure. Repeated failures answer 429 login_throttled with Retry-After.',
  })
  @ApiBody({ type: PasswordLoginDto })
  async login(
    @Body() dto: PasswordLoginDto,
    @Req() req: AppRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    const session = await this.current(req, res);
    const out = await this.accounts.login(
      session,
      dto,
      res,
      req.ip ?? 'unknown',
      req.requestId,
    );
    this.csrf.rotate(res);
    return out;
  }

  @Post('auth/password/forgot')
  @HttpCode(202)
  @RateLimit('challenge', 10)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Start a password reset (email required)',
    description:
      'Same 202 for every email, so accounts cannot be discovered. Finish with POST /auth/password/reset.',
  })
  @ApiBody({ type: AccountEmailDto })
  @ApiAcceptedResponse({ description: '{ accepted: true, challengeId }' })
  async forgot(
    @Body() dto: AccountEmailDto,
    @Req() req: AppRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    const session = await this.current(req, res);
    const { challengeId } = await this.accounts.forgot(
      session,
      dto.email,
      req.requestId,
    );
    return { accepted: true, challengeId };
  }

  @Post('auth/password/reset')
  @HttpCode(204)
  @UseGuards(BuyerSessionGuard)
  @RateLimit('challenge', 20)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary:
      'Set a new password with the emailed code; signs the account out everywhere',
  })
  @ApiBody({ type: ResetPasswordDto })
  @ApiNoContentResponse()
  async reset(
    @Body() dto: ResetPasswordDto,
    @CurrentBuyer() buyer: AuthenticatedBuyer,
    @Req() req: AppRequest,
  ): Promise<void> {
    await this.accounts.reset(buyer, dto, req.requestId);
  }

  @Get('me')
  @UseGuards(BuyerSessionGuard)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'N03 · Current buyer id and masked email' })
  me(@CurrentBuyer() buyer: AuthenticatedBuyer) {
    return this.identity.me(buyer);
  }
}
