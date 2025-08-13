import { Injectable } from '@nestjs/common';
import { HealthIndicator, HealthIndicatorResult, HealthCheckError } from '@nestjs/terminus';
import { DatabaseService } from './database.service';

@Injectable()
export class DatabaseHealthIndicator extends HealthIndicator {
  constructor(private readonly databaseService: DatabaseService) {
    super();
  }

  async isHealthy(key: string): Promise<HealthIndicatorResult> {
    try {
      const startTime = Date.now();
      
      // Test database connection with a simple query
      await this.databaseService.count('api_requests');
      
      const responseTime = Date.now() - startTime;
      
      const isHealthy = responseTime < 1000; // Consider healthy if response time < 1 second
      
      const result = this.getStatus(key, isHealthy, {
        responseTime: `${responseTime}ms`,
        timestamp: new Date().toISOString(),
      });

      if (isHealthy) {
        return result;
      }

      throw new HealthCheckError(
        'Database check failed',
        result,
      );
    } catch (error) {
      throw new HealthCheckError(
        'Database check failed',
        this.getStatus(key, false, {
          error: error.message,
          timestamp: new Date().toISOString(),
        }),
      );
    }
  }
}
