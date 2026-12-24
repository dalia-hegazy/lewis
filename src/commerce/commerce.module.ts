import { Global, Module } from '@nestjs/common';
import { CatalogModule } from '../catalog/catalog.module.js';
import { FeedModule } from '../feed/feed.module.js';
import { CartService } from './cart.service.js';
import { CheckoutService } from './checkout.service.js';
import { CommerceController } from './commerce.controller.js';
import { OrderAccess } from './order-access.service.js';
import { OrdersService } from './orders.service.js';
import { SaleEffects } from './sale-effects.service.js';
import { StockService } from './stock.service.js';

@Global()
@Module({
  imports: [CatalogModule, FeedModule],
  controllers: [CommerceController],
  providers: [
    StockService,
    CartService,
    CheckoutService,
    OrdersService,
    OrderAccess,
    SaleEffects,
  ],
  exports: [StockService, OrdersService, OrderAccess, SaleEffects],
})
export class CommerceModule {}
