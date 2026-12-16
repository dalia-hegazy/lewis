import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Problems } from '../common/problem.js';
import type { AppRequest, StaffRole } from '../common/request-context.js';
import { ROLES_KEY } from './roles.constants.js';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<StaffRole[] | undefined>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!required || required.length === 0) return true;
    const staff = context.switchToHttp().getRequest<AppRequest>().staff;
    if (!staff || !required.includes(staff.role)) throw Problems.forbidden();
    return true;
  }
}
