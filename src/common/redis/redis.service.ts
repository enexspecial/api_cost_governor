import { Injectable, Logger, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient, RedisClientType } from 'redis';

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private redisClient: RedisClientType;
  private isConnected = false;

  constructor(private readonly configService: ConfigService) {}

  async onModuleInit() {
    await this.initializeConnection();
  }

  async onModuleDestroy() {
    await this.disconnect();
  }

  private async initializeConnection() {
    try {
      const redisUrl = this.configService.get<string>('REDIS_URL');
      const redisHost = this.configService.get<string>('REDIS_HOST', 'localhost');
      const redisPort = this.configService.get<number>('REDIS_PORT', 6379);
      const redisPassword = this.configService.get<string>('REDIS_PASSWORD');
      const redisDb = this.configService.get<number>('REDIS_DB', 0);

      if (redisUrl) {
        this.redisClient = createClient({
          url: redisUrl,
        });
      } else {
        this.redisClient = createClient({
          socket: {
            host: redisHost,
            port: redisPort,
          },
          password: redisPassword,
          database: redisDb,
        });
      }

      // Event handlers
      this.redisClient.on('error', (error) => {
        this.logger.error('Redis connection error', error);
        this.isConnected = false;
      });

      this.redisClient.on('connect', () => {
        this.logger.log('Redis connecting...');
      });

      this.redisClient.on('ready', () => {
        this.logger.log('✅ Redis connection established successfully');
        this.isConnected = true;
      });

      this.redisClient.on('end', () => {
        this.logger.log('Redis connection ended');
        this.isConnected = false;
      });

      await this.redisClient.connect();
    } catch (error) {
      this.logger.error('Failed to initialize Redis connection', error);
      throw error;
    }
  }

  private async disconnect() {
    if (this.redisClient && this.isConnected) {
      try {
        await this.redisClient.quit();
        this.logger.log('Redis connection closed');
      } catch (error) {
        this.logger.error('Error closing Redis connection', error);
      }
    }
  }

  getClient(): RedisClientType {
    if (!this.redisClient || !this.isConnected) {
      throw new Error('Redis not connected');
    }
    return this.redisClient;
  }

  async get<T = any>(key: string): Promise<T | null> {
    try {
      const value = await this.redisClient.get(key);
      return value ? JSON.parse(value) : null;
    } catch (error) {
      this.logger.error(`Redis GET failed for key: ${key}`, error);
      return null;
    }
  }

  async set(key: string, value: any, ttl?: number): Promise<void> {
    try {
      const serializedValue = JSON.stringify(value);
      if (ttl) {
        await this.redisClient.setEx(key, ttl, serializedValue);
      } else {
        await this.redisClient.set(key, serializedValue);
      }
    } catch (error) {
      this.logger.error(`Redis SET failed for key: ${key}`, error);
      throw error;
    }
  }

  async del(key: string): Promise<number> {
    try {
      return await this.redisClient.del(key);
    } catch (error) {
      this.logger.error(`Redis DEL failed for key: ${key}`, error);
      return 0;
    }
  }

  async exists(key: string): Promise<boolean> {
    try {
      const result = await this.redisClient.exists(key);
      return result === 1;
    } catch (error) {
      this.logger.error(`Redis EXISTS failed for key: ${key}`, error);
      return false;
    }
  }

  async expire(key: string, ttl: number): Promise<boolean> {
    try {
      return await this.redisClient.expire(key, ttl);
    } catch (error) {
      this.logger.error(`Redis EXPIRE failed for key: ${key}`, error);
      return false;
    }
  }

  async ttl(key: string): Promise<number> {
    try {
      return await this.redisClient.ttl(key);
    } catch (error) {
      this.logger.error(`Redis TTL failed for key: ${key}`, error);
      return -1;
    }
  }

  async incr(key: string): Promise<number> {
    try {
      return await this.redisClient.incr(key);
    } catch (error) {
      this.logger.error(`Redis INCR failed for key: ${key}`, error);
      throw error;
    }
  }

  async incrBy(key: string, increment: number): Promise<number> {
    try {
      return await this.redisClient.incrBy(key, increment);
    } catch (error) {
      this.logger.error(`Redis INCRBY failed for key: ${key}`, error);
      throw error;
    }
  }

  async hGet(key: string, field: string): Promise<string | null> {
    try {
      return await this.redisClient.hGet(key, field);
    } catch (error) {
      this.logger.error(`Redis HGET failed for key: ${key}, field: ${field}`, error);
      return null;
    }
  }

  async hSet(key: string, field: string, value: string): Promise<number> {
    try {
      return await this.redisClient.hSet(key, field, value);
    } catch (error) {
      this.logger.error(`Redis HSET failed for key: ${key}, field: ${field}`, error);
      throw error;
    }
  }

  async hGetAll(key: string): Promise<Record<string, string>> {
    try {
      return await this.redisClient.hGetAll(key);
    } catch (error) {
      this.logger.error(`Redis HGETALL failed for key: ${key}`, error);
      return {};
    }
  }

  async keys(pattern: string): Promise<string[]> {
    try {
      return await this.redisClient.keys(pattern);
    } catch (error) {
      this.logger.error(`Redis KEYS failed for pattern: ${pattern}`, error);
      return [];
    }
  }

  async flushDb(): Promise<void> {
    try {
      await this.redisClient.flushDb();
      this.logger.log('Redis database flushed');
    } catch (error) {
      this.logger.error('Redis FLUSHDB failed', error);
      throw error;
    }
  }

  async ping(): Promise<string> {
    try {
      return await this.redisClient.ping();
    } catch (error) {
      this.logger.error('Redis PING failed', error);
      throw error;
    }
  }

  async info(): Promise<Record<string, any>> {
    try {
      const info = await this.redisClient.info();
      const lines = info.split('\r\n');
      const result: Record<string, any> = {};
      
      lines.forEach(line => {
        if (line && !line.startsWith('#')) {
          const [key, value] = line.split(':');
          if (key && value) {
            result[key] = value;
          }
        }
      });
      
      return result;
    } catch (error) {
      this.logger.error('Redis INFO failed', error);
      return {};
    }
  }
}
