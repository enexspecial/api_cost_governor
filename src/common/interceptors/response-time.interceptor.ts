import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  Logger,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';

@Injectable()
export class ResponseTimeInterceptor implements NestInterceptor {
  private readonly logger = new Logger(ResponseTimeInterceptor.name);

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest();
    const startTime = Date.now();

    return next.handle().pipe(
      tap(() => {
        const responseTime = Date.now() - startTime;
        
        // Log slow responses
        if (responseTime > 5000) { // 5 seconds
          this.logger.warn(
            `Slow response detected: ${responseTime}ms`,
            {
              url: request.url,
              method: request.method,
              responseTime,
              timestamp: new Date().toISOString(),
            }
          );
        }

        // Add response time header
        const response = context.switchToHttp().getResponse();
        response.setHeader('X-Response-Time', `${responseTime}ms`);
      })
    );
  }
}
