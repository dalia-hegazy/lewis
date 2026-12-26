import {
  Body,
  Controller,
  Headers,
  HttpCode,
  Param,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiBody, ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { SkipCsrf } from '../auth/csrf.guard.js';
import { BuyerSessionGuard, CurrentBuyer } from '../buyer/buyer.guard.js';
import { requireIdempotencyKey } from '../common/http.js';
import { RateLimit, RateLimitGuard } from '../common/rate-limit.guard.js';
import { TAGS } from '../common/swagger.js';
import type {
  AppRequest,
  AuthenticatedBuyer,
} from '../common/request-context.js';
import { SimulatePaymentDto } from './payments.dto.js';
import { PaymentsService } from './payments.service.js';

@Controller()
@UseGuards(RateLimitGuard)
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @Post('orders/:id/attempts')
  @ApiTags(TAGS.orders)
  @HttpCode(202)
  @UseGuards(BuyerSessionGuard)
  @RateLimit('attempt', 10)
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiOperation({
    summary: 'X08 · Start (or resume) the hosted payment for an awaiting order',
    description:
      'One unresolved attempt per order. Reusing the same Idempotency-Key resumes the same session.',
  })
  async attempt(
    @Param('id') id: string,
    @CurrentBuyer() buyer: AuthenticatedBuyer,
    @Req() req: AppRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    res.setHeader('Cache-Control', 'no-store');
    return this.payments.startAttempt(
      buyer,
      id,
      requireIdempotencyKey(req),
      req.requestId,
    );
  }

  @Post('hooks/payment/:provider')
  @ApiTags(TAGS.webhooks)
  @SkipCsrf()
  @RateLimit('hook', 600)
  @ApiOperation({
    summary:
      'X11 · Provider notification (signature-verified, persisted before acknowledgement)',
  })
  async hook(
    @Param('provider') provider: string,
    @Query() query: Record<string, unknown>,
    @Headers() headers: Record<string, unknown>,
    @Req() req: AppRequest,
    @Res() res: Response,
  ) {
    const ack = await this.payments.receiveWebhook(
      provider,
      req.rawBody,
      query,
      headers,
      req.requestId,
    );
    res.status(ack.status).json(ack.body);
  }
}

@ApiTags(TAGS.dev)
@Controller('dev/payments')
export class DevPaymentController {
  constructor(private readonly payments: PaymentsService) {}

  @Post(':merchantRef')
  @SkipCsrf()
  @HttpCode(303)
  @ApiOperation({
    summary:
      'DEV · Simulate the buyer finishing on the hosted page (outcome=captured|declined|pending)',
  })
  @ApiBody({ type: SimulatePaymentDto, required: false })
  async complete(
    @Param('merchantRef') ref: string,
    @Body() dto: SimulatePaymentDto,
    @Req() req: AppRequest,
    @Res() res: Response,
  ) {
    const r = await this.payments.simulate(
      ref,
      dto.outcome ?? 'captured',
      req.requestId,
    );
    res.redirect(303, r.returnUrl);
  }
}
