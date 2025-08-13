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
export class RequestLoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger(RequestLoggingInterceptor.name);

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest();
    const { method, url, body, headers } = request;
    const userAgent = headers['user-agent'] || '';
    const ip = request.ip || request.connection?.remoteAddress || 'unknown';

    this.logger.log(
      `Incoming ${method} request to ${url}`,
      {
        method,
        url,
        ip,
        userAgent,
        body: body ? JSON.stringify(body).substring(0, 200) + '...' : 'no body',
        timestamp: new Date().toISOString(),
      }
    );

    const now = Date.now();
    return next.handle().pipe(
      tap(() => {
        const responseTime = Date.now() - now;
        this.logger.log(
          `Request completed in ${responseTime}ms`,
          {
            method,
            url,
            responseTime,
            timestamp: new Date().toISOString(),
          }
        );
      })
    );
  }
}
