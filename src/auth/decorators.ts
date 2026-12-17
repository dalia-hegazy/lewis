import {
  applyDecorators,
  createParamDecorator,
  ExecutionContext,
  SetMetadata,
  UseGuards,
} from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiForbiddenResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type {
  AppRequest,
  AuthenticatedStaff,
  StaffRole,
} from '../common/request-context.js';
import { ROLES_KEY } from './roles.constants.js';
import { RolesGuard } from './roles.guard.js';
import { StaffAuthGuard } from './session.guard.js';

export const StaffOnly = (...roles: StaffRole[]) =>
  applyDecorators(
    SetMetadata(ROLES_KEY, roles),
    UseGuards(StaffAuthGuard, RolesGuard),
    ApiCookieAuth('staff'),
    ApiUnauthorizedResponse({
      description: 'Missing, expired or revoked session',
    }),
    ApiForbiddenResponse({ description: 'Role not allowed, or CSRF rejected' }),
  );

export const CurrentStaff = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthenticatedStaff => {
    const staff = ctx.switchToHttp().getRequest<AppRequest>().staff;
    if (!staff)
      throw new Error('CurrentStaff used on a route without StaffOnly()');
    return staff;
  },
);
