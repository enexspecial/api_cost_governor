import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { CacheModule } from '@nestjs/cache-manager';
import { ScheduleModule } from '@nestjs/schedule';
import { TerminusModule } from '@nestjs/terminus';

import { GatewayModule } from './gateway/gateway.module';
import { OptimizationModule } from './optimization/optimization.module';
import { SafetyModule } from './safety/safety.module';
import { AnalyticsModule } from './analytics/analytics.module';
import { AuthModule } from './auth/auth.module';
import { HealthModule } from './health/health.module';

import { DatabaseModule } from './common/database/database.module';
import { RedisModule } from './common/redis/redis.module';
import { LoggerModule } from './common/logger/logger.module';

@Module({
  imports: [
    // Configuration
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env.local', '.env'],
    }),
    
    // Rate limiting
    ThrottlerModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (configService) => ({
        ttl: configService.get('RATE_LIMIT_TTL', 60),
        limit: configService.get('RATE_LIMIT_LIMIT', 100),
      }),
      inject: [ConfigService],
    }),
    
    // Caching
    CacheModule.registerAsync({
      imports: [ConfigModule],
      useFactory: (configService) => ({
        isGlobal: true,
        ttl: 60 * 60 * 1000, // 1 hour default
        max: 1000,
      }),
      inject: [ConfigService],
    }),
    
    // Scheduling
    ScheduleModule.forRoot(),
    
    // Health checks
    TerminusModule,
    
    // Common modules
    DatabaseModule,
    RedisModule,
    LoggerModule,
    
    // Feature modules
    GatewayModule,
    OptimizationModule,
    SafetyModule,
    AnalyticsModule,
    AuthModule,
    HealthModule,
  ],
})
export class AppModule {}
