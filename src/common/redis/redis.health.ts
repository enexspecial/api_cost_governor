import { Injectable } from '@nestjs/common';
import { HealthIndicator, HealthIndicatorResult, HealthCheckError } from '@nestjs/terminus';
import { RedisService } from './redis.service';

@Injectable()
export class RedisHealthIndicator extends HealthIndicator {
  constructor(private readonly redisService: RedisService) {
    super();
  }

  async isHealthy(key: string): Promise<HealthIndicatorResult> {
    try {
      const startTime = Date.now();
      
      // Test Redis connection with a simple PING
      const response = await this.redisService.ping();
      
      const responseTime = Date.now() - startTime;
      
      const isHealthy = response === 'PONG' && responseTime < 100; // Consider healthy if response time < 100ms
      
      const result = this.getStatus(key, isHealthy, {
        response: response,
        responseTime: `${responseTime}ms`,
        timestamp: new Date().toISOString(),
      });

      if (isHealthy) {
        return result;
      }

      throw new HealthCheckError(
        'Redis check failed',
        result,
      );
    } catch (error) {
      throw new HealthCheckError(
        'Redis check failed',
        this.getStatus(key, false, {
          error: error.message,
          timestamp: new Date().toISOString(),
        }),
      );
    }
  }
}
