import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy } from 'passport-api-key';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class ApiKeyStrategy extends PassportStrategy(Strategy, 'api-key') {
  constructor(private readonly configService: ConfigService) {
    super({
      apiKeyHeader: 'X-API-Key',
      passReqToCallback: true,
    });
  }

  async validate(req: any, apiKey: string) {
    // Validate API key from configuration
    const validApiKey = this.configService.get<string>('API_SECRET_KEY');
    
    if (apiKey === validApiKey) {
      return {
        id: 'api_key_user',
        userId: 'api_key_user',
        type: 'api_key',
        permissions: ['read', 'write'],
      };
    }
    
    return false;
  }
}
