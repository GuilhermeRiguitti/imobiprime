import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { Role } from '../../contracts';

export type TenantContext = {
  tenantId: string;
  role: Role;
};

export const TenantCtx = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): TenantContext => {
    const request = ctx.switchToHttp().getRequest();
    return request.membership;
  },
);
