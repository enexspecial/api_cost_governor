import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AnalyticsService } from './analytics.service';
import { MetricsService } from './metrics.service';

@Module({
  imports: [ConfigModule],
  providers: [AnalyticsService, MetricsService],
  exports: [AnalyticsService, MetricsService],
})
export class AnalyticsModule {}
