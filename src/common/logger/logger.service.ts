import { Injectable, LoggerService as NestLoggerService } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as winston from 'winston';
import * as DailyRotateFile from 'winston-daily-rotate-file';

@Injectable()
export class LoggerService implements NestLoggerService {
  private logger: winston.Logger;

  constructor(private readonly configService: ConfigService) {
    this.initializeLogger();
  }

  private initializeLogger() {
    const logLevel = this.configService.get<string>('LOG_LEVEL', 'info');
    const logFilePath = this.configService.get<string>('LOG_FILE_PATH', 'logs/app.log');
    const nodeEnv = this.configService.get<string>('NODE_ENV', 'development');

    // Create logs directory if it doesn't exist
    const path = require('path');
    const fs = require('fs');
    const logDir = path.dirname(logFilePath);
    if (!fs.existsSync(logDir)) {
      fs.mkdirSync(logDir, { recursive: true });
    }

    // Define log format
    const logFormat = winston.format.combine(
      winston.format.timestamp(),
      winston.format.errors({ stack: true }),
      winston.format.json(),
      winston.format.prettyPrint(),
    );

    // Define console format for development
    const consoleFormat = winston.format.combine(
      winston.format.colorize(),
      winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
      winston.format.printf(({ timestamp, level, message, ...meta }) => {
        let metaStr = '';
        if (Object.keys(meta).length > 0) {
          metaStr = JSON.stringify(meta, null, 2);
        }
        return `${timestamp} [${level}]: ${message} ${metaStr}`;
      }),
    );

    // Create transports
    const transports: winston.transport[] = [];

    // Console transport
    if (nodeEnv !== 'production') {
      transports.push(
        new winston.transports.Console({
          format: consoleFormat,
          level: logLevel,
        }),
      );
    }

    // File transports
    transports.push(
      new DailyRotateFile({
        filename: logFilePath.replace('.log', '-%DATE%.log'),
        datePattern: 'YYYY-MM-DD',
        zippedArchive: true,
        maxSize: '20m',
        maxFiles: '14d',
        format: logFormat,
        level: logLevel,
      }),
    );

    // Error log file
    transports.push(
      new DailyRotateFile({
        filename: logFilePath.replace('.log', '-error-%DATE%.log'),
        datePattern: 'YYYY-MM-DD',
        zippedArchive: true,
        maxSize: '20m',
        maxFiles: '30d',
        format: logFormat,
        level: 'error',
      }),
    );

    // Create logger instance
    this.logger = winston.createLogger({
      level: logLevel,
      format: logFormat,
      transports,
      exitOnError: false,
    });

    // Handle uncaught exceptions
    this.logger.exceptions.handle(
      new DailyRotateFile({
        filename: logFilePath.replace('.log', '-exceptions-%DATE%.log'),
        datePattern: 'YYYY-MM-DD',
        zippedArchive: true,
        maxSize: '20m',
        maxFiles: '30d',
        format: logFormat,
      }),
    );

    // Handle unhandled rejections
    this.logger.rejections.handle(
      new DailyRotateFile({
        filename: logFilePath.replace('.log', '-rejections-%DATE%.log'),
        datePattern: 'YYYY-MM-DD',
        zippedArchive: true,
        maxSize: '20m',
        maxFiles: '30d',
        format: logFormat,
      }),
    );
  }

  log(message: string, context?: string, meta?: any) {
    this.logger.info(message, { context, ...meta });
  }

  error(message: string, trace?: string, context?: string, meta?: any) {
    this.logger.error(message, { trace, context, ...meta });
  }

  warn(message: string, context?: string, meta?: any) {
    this.logger.warn(message, { context, ...meta });
  }

  debug(message: string, context?: string, meta?: any) {
    this.logger.debug(message, { context, ...meta });
  }

  verbose(message: string, context?: string, meta?: any) {
    this.logger.verbose(message, { context, ...meta });
  }

  // Additional methods for structured logging
  logRequest(req: any, responseTime: number, statusCode: number, meta?: any) {
    this.log('HTTP Request', 'HTTP', {
      method: req.method,
      url: req.url,
      userAgent: req.get('User-Agent'),
      ip: req.ip,
      responseTime: `${responseTime}ms`,
      statusCode,
      ...meta,
    });
  }

  logError(error: Error, context?: string, meta?: any) {
    this.error(error.message, error.stack, context, meta);
  }

  logSecurity(event: string, userId?: string, meta?: any) {
    this.warn(`Security Event: ${event}`, 'SECURITY', {
      userId,
      timestamp: new Date().toISOString(),
      ...meta,
    });
  }

  logPerformance(operation: string, duration: number, meta?: any) {
    this.log(`Performance: ${operation}`, 'PERFORMANCE', {
      operation,
      duration: `${duration}ms`,
      timestamp: new Date().toISOString(),
      ...meta,
    });
  }

  logBusiness(event: string, userId?: string, meta?: any) {
    this.log(`Business Event: ${event}`, 'BUSINESS', {
      userId,
      timestamp: new Date().toISOString(),
      ...meta,
    });
  }

  // Get underlying Winston logger for advanced usage
  getWinstonLogger(): winston.Logger {
    return this.logger;
  }
}
