import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { SkipCsrf } from '../auth/csrf.guard.js';
import { Problems } from '../common/problem.js';
import { RateLimit, RateLimitGuard } from '../common/rate-limit.guard.js';
import { TAGS } from '../common/swagger.js';
import {
  EstimateDto,
  GroupsQuery,
  ProductsQuery,
  SLUG_RE,
} from './catalog.dto.js';
import { CatalogService } from './catalog.service.js';

@ApiTags(TAGS.catalog)
@Controller()
@UseGuards(RateLimitGuard)
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}

  @Get('site')
  @RateLimit('public', 120)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'B01 · Approved copy and contact fields of the live edition',
  })
  site() {
    return this.catalog.site();
  }

  @Get('groups')
  @RateLimit('public', 120)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'B02 · Published categories and collections' })
  groups(@Query() q: GroupsQuery) {
    return this.catalog.groups(q.kind);
  }

  @Get('products')
  @RateLimit('public', 120)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'B03 · Search and filter live, unblocked products (signed cursor)',
  })
  products(@Query() q: ProductsQuery) {
    return this.catalog.products(q);
  }

  @Get('products/:slug')
  @RateLimit('public', 120)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'B04 · Live product detail with images and size options',
  })
  product(@Param('slug') slug: string) {
    if (!SLUG_RE.test(slug) || slug.length > 90) throw Problems.notFound();
    return this.catalog.product(slug);
  }

  @Post('estimates')
  @SkipCsrf()
  @HttpCode(200)
  @RateLimit('estimate', 20)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary:
      'B06 · Budget calculator: metal-only weight and matching finished pieces',
    description:
      'Requires a fresh rate for the karat (503 RATE_STALE otherwise). Budget is never stored or logged.',
  })
  estimate(@Body() dto: EstimateDto) {
    return this.catalog.estimate(dto);
  }
}
