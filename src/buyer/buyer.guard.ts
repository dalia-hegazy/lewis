import {
  CanActivate,
  createParamDecorator,
  ExecutionContext,
  Injectable,
} from '@nestjs/common';
import { Problems } from '../common/problem.js';
import type {
  AppRequest,
  AuthenticatedBuyer,
} from '../common/request-context.js';
import { BuyerSessionService } from './buyer-session.service.js';

@Injectable()
export class BuyerSessionGuard implements CanActivate {
  constructor(private readonly sessions: BuyerSessionService) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest<AppRequest>();
    const buyer = await this.sessions.authenticate(
      req.cookies?.[this.sessions.cookieName],
    );
    if (!buyer) throw Problems.unauthenticated();
    req.buyer = buyer;
    return true;
  }
}

@Injectable()
export class OptionalBuyerGuard implements CanActivate {
  constructor(private readonly sessions: BuyerSessionService) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest<AppRequest>();
    const buyer = await this.sessions.authenticate(
      req.cookies?.[this.sessions.cookieName],
    );
    if (buyer) req.buyer = buyer;
    return true;
  }
}

export const CurrentBuyer = createParamDecorator(
  (_d: unknown, ctx: ExecutionContext): AuthenticatedBuyer | undefined =>
    ctx.switchToHttp().getRequest<AppRequest>().buyer,
);
