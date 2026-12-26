import { Module } from '@nestjs/common';
import {
  COMMERCE_CONFIG,
  type CommerceConfig,
} from '../commerce/commerce.config.js';
import {
  PLATFORM_CONFIG,
  type PlatformConfig,
} from '../platform/platform.config.js';
import { DevPaymentPage } from './dev-payment.page.js';
import { PAYMENT_GATEWAY, type PaymentGateway } from './gateway.js';
import { MockGateway } from './mock.gateway.js';
import {
  DevPaymentController,
  PaymentsController,
} from './payments.controller.js';
import { PaymentsService } from './payments.service.js';
import { loadPaymobConfig, PaymobGateway } from './paymob.gateway.js';

function createGateway(
  cfg: CommerceConfig,
  platform: PlatformConfig,
): PaymentGateway {
  switch (cfg.paymentProvider) {
    case 'mock':
      return new MockGateway(
        platform.publicBaseUrl,
        process.env.MOCK_PAYMENT_SECRET ?? 'mock-payment-secret-dev-only',
      );
    case 'paymob':
      return new PaymobGateway(loadPaymobConfig());
    default:
      throw new Error(
        `Unknown PAYMENT_PROVIDER "${cfg.paymentProvider}". Add its adapter in payments.module.ts.`,
      );
  }
}

const devControllers =
  process.env.NODE_ENV !== 'production' &&
  (process.env.PAYMENT_PROVIDER ?? 'mock') === 'mock'
    ? [DevPaymentController, DevPaymentPage]
    : [];

@Module({
  controllers: [PaymentsController, ...devControllers],
  providers: [
    {
      provide: PAYMENT_GATEWAY,
      inject: [COMMERCE_CONFIG, PLATFORM_CONFIG],
      useFactory: createGateway,
    },
    PaymentsService,
  ],
  exports: [PAYMENT_GATEWAY, PaymentsService],
})
export class PaymentsModule {}
