import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { GatewayController } from './gateway.controller';
import { GatewayService } from './gateway.service';
import { ProxyService } from './proxy.service';
import { RequestValidationService } from './request-validation.service';
import { ResponseTransformationService } from './response-transformation.service';
import { OptimizationModule } from '../optimization/optimization.module';
import { SafetyModule } from '../safety/safety.module';
import { AnalyticsModule } from '../analytics/analytics.module';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [
    ConfigModule,
    ThrottlerModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (configService) => ({
        ttl: configService.get('RATE_LIMIT_TTL', 60),
        limit: configService.get('RATE_LIMIT_LIMIT', 100),
      }),
      inject: [ConfigService],
    }),
    OptimizationModule,
    SafetyModule,
    AnalyticsModule,
    AuthModule,
  ],
  controllers: [GatewayController],
  providers: [
    GatewayService,
    ProxyService,
    RequestValidationService,
    ResponseTransformationService,
  ],
  exports: [GatewayService, ProxyService],
})
export class GatewayModule {}
