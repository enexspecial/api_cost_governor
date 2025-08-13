import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { CacheModule } from '@nestjs/cache-manager';
import { OptimizationService } from './optimization.service';
import { TokenService } from './token.service';
import { ProviderService } from './provider.service';
import { CostService } from './cost.service';
import { CachingService } from './caching.service';

@Module({
  imports: [ConfigModule, CacheModule],
  providers: [
    OptimizationService,
    TokenService,
    ProviderService,
    CostService,
    CachingService,
  ],
  exports: [
    OptimizationService,
    TokenService,
    ProviderService,
    CostService,
    CachingService,
  ],
})
export class OptimizationModule {}
