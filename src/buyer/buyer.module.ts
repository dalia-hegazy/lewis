import { Global, Module } from '@nestjs/common';
import {
  COMMERCE_CONFIG,
  loadCommerceConfig,
} from '../commerce/commerce.config.js';
import { BuyerAccountService } from './buyer-account.service.js';
import { BuyerIdentityService } from './buyer-identity.service.js';
import { BuyerSessionService } from './buyer-session.service.js';
import { BuyerController } from './buyer.controller.js';
import { BuyerSessionGuard, OptionalBuyerGuard } from './buyer.guard.js';

@Global()
@Module({
  controllers: [BuyerController],
  providers: [
    { provide: COMMERCE_CONFIG, useFactory: () => loadCommerceConfig() },
    BuyerSessionService,
    BuyerIdentityService,
    BuyerAccountService,
    BuyerSessionGuard,
    OptionalBuyerGuard,
  ],
  exports: [
    COMMERCE_CONFIG,
    BuyerSessionService,
    BuyerIdentityService,
    BuyerSessionGuard,
    OptionalBuyerGuard,
  ],
})
export class BuyerModule {}
