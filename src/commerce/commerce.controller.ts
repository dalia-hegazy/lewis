import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Param,
  Post,
  Put,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Length, Max, Min } from 'class-validator';
import {
  BuyerSessionGuard,
  CurrentBuyer,
  OptionalBuyerGuard,
} from '../buyer/buyer.guard.js';
import {
  requireIdempotencyKey,
  requireIfMatch,
  setEtag,
} from '../common/http.js';
import { RateLimit, RateLimitGuard } from '../common/rate-limit.guard.js';
import { TAGS } from '../common/swagger.js';
import type {
  AppRequest,
  AuthenticatedBuyer,
} from '../common/request-context.js';
import { CartService } from './cart.service.js';
import { CheckoutService } from './checkout.service.js';
import { CommitDto, DeliveryDto, QuantityDto, WhyDto } from './checkout.dto.js';
import { OrdersService } from './orders.service.js';

const idemHeader = ApiHeader({
  name: 'Idempotency-Key',
  required: true,
  description: '8–128 chars; reuse on retry',
});
const ifMatchHeader = ApiHeader({
  name: 'If-Match',
  required: true,
  description: 'Cart revision from ETag, e.g. "3"',
});

class PageQuery {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(48) limit?: number;
  @IsOptional() @IsString() @Length(1, 512) cursor?: string;
}

@Controller()
@UseGuards(RateLimitGuard)
export class CommerceController {
  constructor(
    private readonly carts: CartService,
    private readonly checkout: CheckoutService,
    private readonly orders: OrdersService,
  ) {}

  @Post('carts')
  @ApiTags(TAGS.cart)
  @UseGuards(OptionalBuyerGuard)
  @RateLimit('cart-create', 10)
  @Header('Cache-Control', 'no-store')
  @idemHeader
  @ApiOperation({
    summary:
      'X01 · Create (or return) the owned cart; starts a guest session if none',
  })
  async createCart(
    @CurrentBuyer() buyer: AuthenticatedBuyer | undefined,
    @Req() req: AppRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { status, cart } = await this.carts.create(
      buyer,
      res,
      requireIdempotencyKey(req),
    );
    res.status(status);
    setEtag(res, cart.revision);
    return cart;
  }

  @Get('cart')
  @ApiTags(TAGS.cart)
  @UseGuards(BuyerSessionGuard)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'X02 · Current cart with revision (ETag) and expiry',
  })
  async getCart(
    @CurrentBuyer() buyer: AuthenticatedBuyer,
    @Res({ passthrough: true }) res: Response,
  ) {
    const cart = await this.carts.get(buyer);
    setEtag(res, cart.revision);
    return cart;
  }

  @Put('cart/lines/:sku')
  @ApiTags(TAGS.cart)
  @UseGuards(BuyerSessionGuard)
  @Header('Cache-Control', 'no-store')
  @ifMatchHeader
  @idemHeader
  @ApiOperation({
    summary: 'X03 · Set the absolute quantity of a SKU (no stock is reserved)',
  })
  async setLine(
    @Param('sku') sku: string,
    @Body() dto: QuantityDto,
    @CurrentBuyer() buyer: AuthenticatedBuyer,
    @Req() req: AppRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    const cart = await this.carts.setQty(
      buyer,
      sku,
      dto.qty,
      requireIfMatch(req),
      requireIdempotencyKey(req),
    );
    setEtag(res, cart.revision);
    return cart;
  }

  @Delete('cart/lines/:sku')
  @ApiTags(TAGS.cart)
  @UseGuards(BuyerSessionGuard)
  @Header('Cache-Control', 'no-store')
  @ifMatchHeader
  @idemHeader
  @ApiOperation({ summary: 'X04 · Remove a SKU from the open cart' })
  async removeLine(
    @Param('sku') sku: string,
    @CurrentBuyer() buyer: AuthenticatedBuyer,
    @Req() req: AppRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    const cart = await this.carts.remove(
      buyer,
      sku,
      requireIfMatch(req),
      requireIdempotencyKey(req),
    );
    setEtag(res, cart.revision);
    return cart;
  }

  @Post('cart/quote')
  @ApiTags(TAGS.cart)
  @HttpCode(200)
  @UseGuards(BuyerSessionGuard)
  @RateLimit('quote', 30)
  @Header('Cache-Control', 'no-store')
  @ifMatchHeader
  @ApiOperation({
    summary:
      'X05 · Server-priced, signed, short-lived offer for one destination',
  })
  quote(
    @Body() dto: DeliveryDto,
    @CurrentBuyer() buyer: AuthenticatedBuyer,
    @Req() req: AppRequest,
  ) {
    return this.checkout.quote(buyer, dto, requireIfMatch(req));
  }

  @Post('orders')
  @ApiTags(TAGS.cart)
  @UseGuards(BuyerSessionGuard)
  @RateLimit('order', 10)
  @Header('Cache-Control', 'no-store')
  @ifMatchHeader
  @idemHeader
  @ApiOperation({
    summary:
      'X06 · Accept the unchanged offer: create the order and reserve stock once',
  })
  async commit(
    @Body() dto: CommitDto,
    @CurrentBuyer() buyer: AuthenticatedBuyer,
    @Req() req: AppRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { saleId, status } = await this.checkout.commit(
      buyer,
      dto,
      requireIfMatch(req),
      requireIdempotencyKey(req),
      req.requestId,
    );
    res.status(status);
    return this.orders.view(saleId);
  }

  @Get('orders/:id')
  @ApiTags(TAGS.orders)
  @UseGuards(BuyerSessionGuard)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'X07 · Owned order status (no address)' })
  getOrder(@Param('id') id: string, @CurrentBuyer() buyer: AuthenticatedBuyer) {
    return this.orders.get(buyer, id);
  }

  @Post('orders/:id/cancel')
  @ApiTags(TAGS.orders)
  @HttpCode(200)
  @UseGuards(BuyerSessionGuard)
  @Header('Cache-Control', 'no-store')
  @idemHeader
  @ApiOperation({
    summary: 'X09 · Cancel an unpaid order (payment must not be in progress)',
  })
  cancel(
    @Param('id') id: string,
    @Body() dto: WhyDto,
    @CurrentBuyer() buyer: AuthenticatedBuyer,
    @Req() req: AppRequest,
  ) {
    return this.orders.cancel(
      buyer,
      id,
      dto.reason,
      requireIdempotencyKey(req),
    );
  }

  @Get('me/orders')
  @ApiTags(TAGS.orders)
  @UseGuards(BuyerSessionGuard)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'N05 · My orders, newest first (verified buyers)' })
  myOrders(@CurrentBuyer() buyer: AuthenticatedBuyer, @Query() q: PageQuery) {
    return this.orders.mine(buyer, q.limit, q.cursor);
  }
}
