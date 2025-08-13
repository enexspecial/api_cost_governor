import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly apiKeys = new Map<string, any>();

  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {
    this.initializeApiKeys();
  }

  /**
   * Initialize API keys from configuration
   */
  private initializeApiKeys(): void {
    const apiSecretKey = this.configService.get<string>('API_SECRET_KEY');
    if (apiSecretKey) {
      this.apiKeys.set(apiSecretKey, {
        id: 'default_api_key',
        userId: 'default_user',
        permissions: ['read', 'write'],
        isActive: true,
      });
    }
  }

  /**
   * Validate authentication token (JWT or API key)
   */
  async validateToken(token: string): Promise<any> {
    try {
      // Try to validate as JWT first
      try {
        const payload = await this.jwtService.verifyAsync(token);
        return {
          id: payload.sub,
          userId: payload.sub,
          type: 'jwt',
          permissions: payload.permissions || ['read', 'write'],
        };
      } catch (jwtError) {
        // If JWT validation fails, try API key
        return this.validateApiKey(token);
      }
    } catch (error) {
      this.logger.error('Token validation failed', error);
      throw new UnauthorizedException('Invalid token');
    }
  }

  /**
   * Validate API key
   */
  private validateApiKey(apiKey: string): any {
    const keyData = this.apiKeys.get(apiKey);
    if (!keyData || !keyData.isActive) {
      throw new UnauthorizedException('Invalid API key');
    }

    return {
      id: keyData.id,
      userId: keyData.userId,
      type: 'api_key',
      permissions: keyData.permissions,
    };
  }

  /**
   * Generate JWT token for user
   */
  async generateToken(user: any): Promise<string> {
    const payload = {
      sub: user.id,
      email: user.email,
      permissions: user.permissions || ['read', 'write'],
    };

    return this.jwtService.signAsync(payload);
  }

  /**
   * Add API key
   */
  addApiKey(key: string, userData: any): void {
    this.apiKeys.set(key, {
      ...userData,
      isActive: true,
      createdAt: new Date(),
    });
    this.logger.log(`API key added for user: ${userData.userId}`);
  }

  /**
   * Remove API key
   */
  removeApiKey(key: string): boolean {
    const removed = this.apiKeys.delete(key);
    if (removed) {
      this.logger.log('API key removed');
    }
    return removed;
  }

  /**
   * Get API key information
   */
  getApiKeyInfo(key: string): any | null {
    return this.apiKeys.get(key) || null;
  }

  /**
   * List all API keys (for admin purposes)
   */
  listApiKeys(): Array<{ key: string; info: any }> {
    const keys: Array<{ key: string; info: any }> = [];
    for (const [key, info] of this.apiKeys.entries()) {
      keys.push({ key, info });
    }
    return keys;
  }
}
