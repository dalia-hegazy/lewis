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
  ApiCookieAuth,
  ApiNoContentResponse,
  ApiOkResponse,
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
import { ApiProblems, TAGS } from '../common/swagger.js';
import { BuyerAccountService } from './buyer-account.service.js';
import { BuyerIdentityService } from './buyer-identity.service.js';
import { BuyerSessionService } from './buyer-session.service.js';
import { BuyerSessionGuard, CurrentBuyer } from './buyer.guard.js';
import {
  BuyerSessionDto,
  ChallengeAcceptedDto,
  ChallengeDto,
  ConfirmDto,
  ForgotPasswordDto,
  MeDto,
  PasswordLoginDto,
  RegisterConfirmDto,
  RegisterDto,
  ResetPasswordDto,
} from './buyer.dto.js';

@ApiTags(TAGS.customerAuth)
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

  private accepted(challengeId: string): ChallengeAcceptedDto {
    return {
      accepted: true,
      challengeId,
      expiresInSeconds: this.identity.ttlSeconds,
    };
  }

  @Post('auth/register')
  @HttpCode(202)
  @RateLimit('challenge', 10)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary:
      '1 · Register: phone + email + password; sends an SMS code and an email code',
    description:
      'Same 202 whether or not the phone or email is already taken. Codes are sent only when neither belongs ' +
      'to an account. Starts a guest session (buyer cookie) if there is none: keep cookies for step 2. ' +
      'Calling it again re-sends fresh codes and voids the previous ones.',
  })
  @ApiAcceptedResponse({ type: ChallengeAcceptedDto })
  @ApiProblems(403, 422, 429)
  async register(
    @Body() dto: RegisterDto,
    @Req() req: AppRequest,
    @Res({ passthrough: true }) res: Response,
  ): Promise<ChallengeAcceptedDto> {
    const session = await this.current(req, res);
    const { challengeId } = await this.accounts.register(
      session,
      dto,
      req.requestId,
    );
    return this.accepted(challengeId);
  }

  @Post('auth/register/confirm')
  @HttpCode(200)
  @UseGuards(BuyerSessionGuard)
  @RateLimit('challenge', 20)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary:
      '2 · Register: confirm both codes; creates the account and signs in',
    description:
      'Both codes must match (5 tries per challenge). Rotates the buyer session and the CSRF secret: ' +
      'call GET /csrf-token again afterwards.',
  })
  @ApiCookieAuth('buyer')
  @ApiOkResponse({ type: BuyerSessionDto })
  @ApiProblems(401, 403, 409, 422)
  confirmRegistration(
    @Body() dto: RegisterConfirmDto,
    @CurrentBuyer() buyer: AuthenticatedBuyer,
    @Req() req: AppRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.rotatingCsrf(res, () =>
      this.identity.confirmRegistration(
        buyer,
        dto.challengeId,
        { phoneProof: dto.phoneProof, emailProof: dto.emailProof },
        res,
        req.requestId,
      ),
    );
  }

  @Post('auth/login')
  @HttpCode(200)
  @RateLimit('login', 20)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: '3 · Sign in with phone or email + password',
    description:
      'One 401 invalid_credentials for every failure. Repeated failures answer 429 login_throttled with ' +
      'Retry-After. Rotates the buyer session and the CSRF secret: call GET /csrf-token again afterwards.',
  })
  @ApiOkResponse({ type: BuyerSessionDto })
  @ApiProblems(401, 403, 422, 429)
  async login(
    @Body() dto: PasswordLoginDto,
    @Req() req: AppRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    const session = await this.current(req, res);
    return this.rotatingCsrf(res, () =>
      this.accounts.login(
        session,
        dto,
        res,
        req.ip ?? 'unknown',
        req.requestId,
      ),
    );
  }

  @Get('me')
  @UseGuards(BuyerSessionGuard)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: '4 · N03 · Signed-in buyer: id, masked email and phone',
  })
  @ApiCookieAuth('buyer')
  @ApiOkResponse({ type: MeDto })
  @ApiProblems(401, 403)
  me(@CurrentBuyer() buyer: AuthenticatedBuyer) {
    return this.identity.me(buyer);
  }

  @Post('auth/password/forgot')
  @HttpCode(202)
  @RateLimit('challenge', 10)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary:
      '5 · Forgot password: phone or email; SMS code to the number on file',
    description:
      'Same 202 for every input, so accounts cannot be discovered. Keep cookies: the reset must come from ' +
      'the same session.',
  })
  @ApiAcceptedResponse({ type: ChallengeAcceptedDto })
  @ApiProblems(403, 422, 429)
  async forgot(
    @Body() dto: ForgotPasswordDto,
    @Req() req: AppRequest,
    @Res({ passthrough: true }) res: Response,
  ): Promise<ChallengeAcceptedDto> {
    const session = await this.current(req, res);
    const { challengeId } = await this.accounts.forgot(
      session,
      dto.login,
      req.requestId,
    );
    return this.accepted(challengeId);
  }

  @Post('auth/password/reset')
  @HttpCode(204)
  @UseGuards(BuyerSessionGuard)
  @RateLimit('challenge', 20)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary:
      '6 · Reset password with the SMS code; signs the account out everywhere',
    description:
      'Emails a "password changed" notice. Sign in again afterwards.',
  })
  @ApiCookieAuth('buyer')
  @ApiNoContentResponse()
  @ApiProblems(401, 403, 409, 422)
  async reset(
    @Body() dto: ResetPasswordDto,
    @CurrentBuyer() buyer: AuthenticatedBuyer,
    @Req() req: AppRequest,
  ): Promise<void> {
    await this.accounts.reset(buyer, dto, req.requestId);
  }

  @Post('auth/challenges')
  @HttpCode(202)
  @RateLimit('challenge', 10)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary:
      '7 · N01 · Email code for checkout contact, order recovery, or code sign-in',
    description:
      'Same 202 for every email. signin works only for a fully registered account and never creates one. ' +
      'Finish with POST /auth/confirm.',
  })
  @ApiAcceptedResponse({ type: ChallengeAcceptedDto })
  @ApiProblems(403, 422, 429)
  async challenge(
    @Body() dto: ChallengeDto,
    @Req() req: AppRequest,
    @Res({ passthrough: true }) res: Response,
  ): Promise<ChallengeAcceptedDto> {
    const session = await this.current(req, res);
    const { challengeId } = await this.identity.start(
      session,
      dto,
      req.requestId,
    );
    return this.accepted(challengeId);
  }

  @Post('auth/confirm')
  @HttpCode(200)
  @UseGuards(BuyerSessionGuard)
  @RateLimit('challenge', 20)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: '8 · N02 · Confirm an N01 email code',
    description:
      'Rotates the buyer session and the CSRF secret: call GET /csrf-token again afterwards.',
  })
  @ApiCookieAuth('buyer')
  @ApiOkResponse({ type: BuyerSessionDto })
  @ApiProblems(401, 403, 409, 422)
  confirm(
    @Body() dto: ConfirmDto,
    @CurrentBuyer() buyer: AuthenticatedBuyer,
    @Req() req: AppRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.rotatingCsrf(res, () =>
      this.identity.confirm(
        buyer,
        dto.challengeId,
        dto.proof,
        res,
        req.requestId,
      ),
    );
  }

  private async rotatingCsrf<T>(res: Response, fn: () => Promise<T>) {
    const out = await fn();
    this.csrf.rotate(res);
    return out;
  }
}
