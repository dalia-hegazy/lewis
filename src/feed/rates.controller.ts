import { Controller, Get, Header, UseGuards } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RateLimit, RateLimitGuard } from '../common/rate-limit.guard.js';
import { TAGS } from '../common/swagger.js';
import { RatesService } from './rates.service.js';

@ApiTags(TAGS.rates)
@Controller()
@UseGuards(RateLimitGuard)
export class RatesController {
  constructor(private readonly rates: RatesService) {}

  @Get('rates')
  @RateLimit('public', 120)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary:
      'B05 · Gold market board: karats, source time, basis and freshness',
  })
  @ApiOkResponse({ description: 'Board' })
  async board() {
    const s = await this.rates.snapshot();
    const coin = await this.rates.coin();
    return {
      currency: 'EGP',
      rates: this.rates.cfg.boardKarats.map((k) => this.rates.view(s, k)),
      ...(coin ? { coin } : {}),
    };
  }
}
