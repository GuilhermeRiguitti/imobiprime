import { Module } from '@nestjs/common';
import { DomainsController } from './domains.controller';
import { DomainsService } from './domains.service';
import { CloudflareService } from './cloudflare.service';

@Module({
  controllers: [DomainsController],
  providers: [DomainsService, CloudflareService],
  exports: [DomainsService],
})
export class DomainsModule {}
