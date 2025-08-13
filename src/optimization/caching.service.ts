import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Inject } from '@nestjs/common';
import { Cache } from 'cache-manager';
import { AIRequest, AIResponse } from '../types/ai-providers.types';

@Injectable()
export class CachingService {
  private readonly logger = new Logger(CachingService.name);
  private readonly defaultTTL = 3600; // 1 hour in seconds

  constructor(
    @Inject(CACHE_MANAGER) private cacheManager: Cache,
    private readonly configService: ConfigService,
  ) {}

  /**
   * Generate cache key for a request
   */
  private generateCacheKey(request: AIRequest): string {
    // Create a deterministic cache key based on request parameters
    const keyComponents = [
      request.endpoint,
      request.model,
      request.prompt,
      request.maxTokens || 'default',
      request.temperature || 'default',
      request.topP || 'default',
      request.frequencyPenalty || 'default',
      request.presencePenalty || 'default',
    ];

    // Hash the components to create a consistent key
    const keyString = keyComponents.join('|');
    return `ai:${this.hashString(keyString)}`;
  }

  /**
   * Simple hash function for cache keys
   */
  private hashString(str: string): string {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return Math.abs(hash).toString(36);
  }

  /**
   * Get cached response for a request
   */
  async getCachedResponse(request: AIRequest): Promise<AIResponse | null> {
    try {
      const cacheKey = this.generateCacheKey(request);
      const cached = await this.cacheManager.get<AIResponse>(cacheKey);

      if (cached) {
        this.logger.debug(`Cache hit for key: ${cacheKey}`);
        return cached;
      }

      this.logger.debug(`Cache miss for key: ${cacheKey}`);
      return null;
    } catch (error) {
      this.logger.error('Failed to get cached response', error);
      return null;
    }
  }

  /**
   * Cache a response for future requests
   */
  async cacheResponse(request: AIRequest, response: AIResponse): Promise<void> {
    try {
      const cacheKey = this.generateCacheKey(request);
      const ttl = this.calculateCacheTTL(request, response);

      await this.cacheManager.set(cacheKey, response, ttl);
      
      this.logger.debug(`Response cached with key: ${cacheKey}, TTL: ${ttl}s`);
    } catch (error) {
      this.logger.error('Failed to cache response', error);
    }
  }

  /**
   * Calculate appropriate TTL for caching based on content type and request parameters
   */
  private calculateCacheTTL(request: AIRequest, response: AIResponse): number {
    let baseTTL = this.defaultTTL;

    // Adjust TTL based on content type
    if (this.isFactualContent(request.prompt)) {
      baseTTL = 24 * 3600; // 24 hours for factual content
    } else if (this.isCodeContent(request.prompt)) {
      baseTTL = 6 * 3600; // 6 hours for code content
    } else if (this.isCreativeContent(request.prompt, request.temperature)) {
      baseTTL = 1 * 3600; // 1 hour for creative content
    }

    // Adjust TTL based on response length
    if (response.content.length > 1000) {
      baseTTL = Math.floor(baseTTL * 0.8); // Reduce TTL for long responses
    } else if (response.content.length < 100) {
      baseTTL = Math.floor(baseTTL * 1.2); // Increase TTL for short responses
    }

    // Adjust TTL based on temperature (creative vs deterministic)
    if (request.temperature && request.temperature > 0.8) {
      baseTTL = Math.floor(baseTTL * 0.5); // Reduce TTL for high creativity
    } else if (request.temperature && request.temperature < 0.2) {
      baseTTL = Math.floor(baseTTL * 1.5); // Increase TTL for low creativity
    }

    // Ensure TTL is within reasonable bounds
    return Math.max(300, Math.min(baseTTL, 7 * 24 * 3600)); // Between 5 minutes and 1 week
  }

  /**
   * Determine if content is factual
   */
  private isFactualContent(prompt: string): boolean {
    const factualKeywords = [
      'what is', 'define', 'explain', 'how does', 'why does',
      'fact', 'information', 'data', 'statistics', 'research',
      'definition', 'meaning', 'description', 'overview'
    ];

    const lowerPrompt = prompt.toLowerCase();
    return factualKeywords.some(keyword => lowerPrompt.includes(keyword));
  }

  /**
   * Determine if content is code-related
   */
  private isCodeContent(prompt: string): boolean {
    const codeKeywords = [
      'code', 'function', 'class', 'method', 'algorithm',
      'program', 'script', 'api', 'endpoint', 'database',
      'sql', 'javascript', 'python', 'java', 'typescript'
    ];

    const lowerPrompt = prompt.toLowerCase();
    return codeKeywords.some(keyword => lowerPrompt.includes(keyword));
  }

  /**
   * Determine if content is creative
   */
  private isCreativeContent(prompt: string, temperature?: number): boolean {
    const creativeKeywords = [
      'story', 'creative', 'imagine', 'write', 'compose',
      'generate', 'create', 'design', 'art', 'poem',
      'narrative', 'fiction', 'fantasy', 'adventure'
    ];

    const lowerPrompt = prompt.toLowerCase();
    const hasCreativeKeywords = creativeKeywords.some(keyword => lowerPrompt.includes(keyword));
    const hasHighTemperature = temperature && temperature > 0.7;

    return hasCreativeKeywords || hasHighTemperature;
  }

  /**
   * Invalidate cache for specific patterns
   */
  async invalidateCache(pattern: string): Promise<number> {
    try {
      // This is a simplified implementation
      // In a production environment, you might want to use Redis SCAN or similar
      this.logger.log(`Cache invalidation requested for pattern: ${pattern}`);
      return 0; // Placeholder for invalidation count
    } catch (error) {
      this.logger.error('Failed to invalidate cache', error);
      return 0;
    }
  }

  /**
   * Clear all cache
   */
  async clearCache(): Promise<void> {
    try {
      await this.cacheManager.reset();
      this.logger.log('Cache cleared successfully');
    } catch (error) {
      this.logger.error('Failed to clear cache', error);
    }
  }

  /**
   * Get cache statistics
   */
  async getCacheStats(): Promise<any> {
    try {
      // This is a simplified implementation
      // In a production environment, you might want to use Redis INFO or similar
      const stats = {
        status: 'active',
        timestamp: new Date().toISOString(),
        // Add more detailed stats as needed
      };

      return stats;
    } catch (error) {
      this.logger.error('Failed to get cache stats', error);
      return { status: 'error', error: error.message };
    }
  }

  /**
   * Check if caching is enabled
   */
  isCachingEnabled(): boolean {
    return this.configService.get<boolean>('ENABLE_CACHING', true);
  }

  /**
   * Get cache key information for debugging
   */
  getCacheKeyInfo(request: AIRequest): {
    key: string;
    components: string[];
    ttl: number;
  } {
    const key = this.generateCacheKey(request);
    const components = [
      request.endpoint,
      request.model,
      request.prompt.substring(0, 50) + '...',
      request.maxTokens?.toString() || 'default',
      request.temperature?.toString() || 'default',
    ];

    // Mock TTL calculation for debugging
    const mockResponse: AIResponse = {
      id: 'mock',
      requestId: 'mock',
      content: 'mock',
      model: request.model,
      provider: request.provider,
      tokensUsed: { prompt: 0, completion: 0, total: 0 },
      cost: { amount: 0, currency: 'USD' },
      responseTime: 0,
      timestamp: new Date(),
    };

    const ttl = this.calculateCacheTTL(request, mockResponse);

    return { key, components, ttl };
  }

  /**
   * Pre-warm cache with common queries
   */
  async prewarmCache(commonQueries: Array<{ prompt: string; response: string }>): Promise<void> {
    try {
      for (const query of commonQueries) {
        const mockRequest: AIRequest = {
          id: 'prewarm',
          userId: 'system',
          endpoint: '/v1/chat/completions',
          model: 'gpt-3.5-turbo',
          provider: 'openai',
          prompt: query.prompt,
          timestamp: new Date(),
        };

        const mockResponse: AIResponse = {
          id: 'prewarm',
          requestId: 'prewarm',
          content: query.response,
          model: 'gpt-3.5-turbo',
          provider: 'openai',
          tokensUsed: { prompt: 0, completion: 0, total: 0 },
          cost: { amount: 0, currency: 'USD' },
          responseTime: 0,
          timestamp: new Date(),
        };

        await this.cacheResponse(mockRequest, mockResponse);
      }

      this.logger.log(`Cache pre-warmed with ${commonQueries.length} queries`);
    } catch (error) {
      this.logger.error('Failed to pre-warm cache', error);
    }
  }
}
