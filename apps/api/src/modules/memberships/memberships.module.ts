import { Module } from '@nestjs/common';
import { MembershipsController } from './memberships.controller';
import { MembershipsService } from './memberships.service';
import { TokensModule } from '../tokens/tokens.module';
import { BillingModule } from '../billing/billing.module';

@Module({
  imports: [TokensModule, BillingModule],
  controllers: [MembershipsController],
  providers: [MembershipsService],
  exports: [MembershipsService],
})
export class MembershipsModule {}
