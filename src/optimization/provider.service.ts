import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AIProvider, AIModel } from '../types/ai-providers.types';

@Injectable()
export class ProviderService {
  private readonly logger = new Logger(ProviderService.name);
  private providers: Map<string, AIProvider> = new Map();
  private performanceMetrics: Map<string, any> = new Map();

  constructor(private readonly configService: ConfigService) {
    this.initializeProviders();
  }

  /**
   * Initialize default providers
   */
  private initializeProviders() {
    // OpenAI Provider
    const openaiProvider: AIProvider = {
      id: 'openai',
      name: 'OpenAI',
      baseUrl: 'https://api.openai.com/v1',
      apiKey: this.configService.get<string>('OPENAI_API_KEY', ''),
      models: [
        {
          id: 'gpt-4',
          name: 'GPT-4',
          provider: 'openai',
          contextLength: 8192,
          inputTokenCost: 30, // cents per 1K tokens
          outputTokenCost: 60, // cents per 1K tokens
          capabilities: [{ type: 'text', features: ['reasoning', 'creativity', 'analysis'] }],
          isActive: true,
        },
        {
          id: 'gpt-4-turbo',
          name: 'GPT-4 Turbo',
          provider: 'openai',
          contextLength: 128000,
          inputTokenCost: 10, // cents per 1K tokens
          outputTokenCost: 30, // cents per 1K tokens
          capabilities: [{ type: 'text', features: ['reasoning', 'creativity', 'analysis', 'long_context'] }],
          isActive: true,
        },
        {
          id: 'gpt-3.5-turbo',
          name: 'GPT-3.5 Turbo',
          provider: 'openai',
          contextLength: 16385,
          inputTokenCost: 1.5, // cents per 1K tokens
          outputTokenCost: 2, // cents per 1K tokens
          capabilities: [{ type: 'text', features: ['conversation', 'completion'] }],
          isActive: true,
        },
        {
          id: 'text-embedding-ada-002',
          name: 'Text Embedding Ada 002',
          provider: 'openai',
          contextLength: 8191,
          inputTokenCost: 0.1, // cents per 1K tokens
          outputTokenCost: 0, // No output tokens for embeddings
          capabilities: [{ type: 'text', features: ['embedding'] }],
          isActive: true,
        },
      ],
      pricing: {
        inputTokenCost: 1.5, // Default to GPT-3.5 pricing
        outputTokenCost: 2,
        baseCost: 0,
        currency: 'USD',
      },
      rateLimits: {
        requestsPerMinute: 60,
        requestsPerHour: 3500,
        requestsPerDay: 100000,
        tokensPerMinute: 90000,
        tokensPerHour: 5000000,
        tokensPerDay: 100000000,
      },
      isActive: true,
      priority: 1,
    };

    // Anthropic Provider
    const anthropicProvider: AIProvider = {
      id: 'anthropic',
      name: 'Anthropic',
      baseUrl: 'https://api.anthropic.com/v1',
      apiKey: this.configService.get<string>('ANTHROPIC_API_KEY', ''),
      models: [
        {
          id: 'claude-3-opus',
          name: 'Claude 3 Opus',
          provider: 'anthropic',
          contextLength: 200000,
          inputTokenCost: 15, // cents per 1K tokens
          outputTokenCost: 75, // cents per 1K tokens
          capabilities: [{ type: 'text', features: ['reasoning', 'creativity', 'analysis', 'long_context'] }],
          isActive: true,
        },
        {
          id: 'claude-3-sonnet',
          name: 'Claude 3 Sonnet',
          provider: 'anthropic',
          contextLength: 200000,
          inputTokenCost: 3, // cents per 1K tokens
          outputTokenCost: 15, // cents per 1K tokens
          capabilities: [{ type: 'text', features: ['reasoning', 'creativity', 'analysis'] }],
          isActive: true,
        },
        {
          id: 'claude-3-haiku',
          name: 'Claude 3 Haiku',
          provider: 'anthropic',
          contextLength: 200000,
          inputTokenCost: 0.25, // cents per 1K tokens
          outputTokenCost: 1.25, // cents per 1K tokens
          capabilities: [{ type: 'text', features: ['conversation', 'completion'] }],
          isActive: true,
        },
      ],
      pricing: {
        inputTokenCost: 0.25, // Default to Haiku pricing
        outputTokenCost: 1.25,
        baseCost: 0,
        currency: 'USD',
      },
      rateLimits: {
        requestsPerMinute: 50,
        requestsPerHour: 3000,
        requestsPerDay: 80000,
        tokensPerMinute: 80000,
        tokensPerHour: 4000000,
        tokensPerDay: 80000000,
      },
      isActive: true,
      priority: 2,
    };

    // Cache Provider (for cached responses)
    const cacheProvider: AIProvider = {
      id: 'cache',
      name: 'Cache',
      baseUrl: 'cache://localhost',
      apiKey: '',
      models: [
        {
          id: 'cached',
          name: 'Cached Response',
          provider: 'cache',
          contextLength: 0,
          inputTokenCost: 0,
          outputTokenCost: 0,
          capabilities: [{ type: 'text', features: ['cached'] }],
          isActive: true,
        },
      ],
      pricing: {
        inputTokenCost: 0,
        outputTokenCost: 0,
        baseCost: 0,
        currency: 'USD',
      },
      rateLimits: {
        requestsPerMinute: 1000,
        requestsPerHour: 100000,
        requestsPerDay: 1000000,
        tokensPerMinute: 1000000,
        tokensPerHour: 100000000,
        tokensPerDay: 1000000000,
      },
      isActive: true,
      priority: 0, // Highest priority for cache hits
    };

    this.providers.set('openai', openaiProvider);
    this.providers.set('anthropic', anthropicProvider);
    this.providers.set('cache', cacheProvider);

    this.logger.log('Providers initialized successfully');
  }

  /**
   * Get all available providers
   */
  async getAvailableProviders(): Promise<AIProvider[]> {
    const availableProviders: AIProvider[] = [];
    
    for (const provider of this.providers.values()) {
      if (provider.isActive && provider.apiKey) {
        availableProviders.push(provider);
      }
    }

    return availableProviders;
  }

  /**
   * Get a specific provider by ID
   */
  async getProvider(providerId: string): Promise<AIProvider> {
    const provider = this.providers.get(providerId);
    if (!provider) {
      throw new Error(`Provider not found: ${providerId}`);
    }
    return provider;
  }

  /**
   * Get models for a specific provider
   */
  async getProviderModels(providerId: string): Promise<AIModel[]> {
    const provider = await this.getProvider(providerId);
    return provider.models.filter(model => model.isActive);
  }

  /**
   * Check if a provider supports a specific model
   */
  async supportsModel(providerId: string, modelId: string): Promise<boolean> {
    try {
      const provider = await this.getProvider(providerId);
      return provider.models.some(model => model.id === modelId && model.isActive);
    } catch (error) {
      return false;
    }
  }

  /**
   * Get the best provider for a specific model
   */
  async getBestProviderForModel(modelId: string): Promise<AIProvider | null> {
    let bestProvider: AIProvider | null = null;
    let bestScore = -1;

    for (const provider of this.providers.values()) {
      if (!provider.isActive) continue;

      const model = provider.models.find(m => m.id === modelId && m.isActive);
      if (!model) continue;

      // Calculate provider score based on priority, cost, and performance
      const performance = this.getProviderPerformance(provider.id);
      const score = this.calculateProviderScore(provider, model, performance);

      if (score > bestScore) {
        bestScore = score;
        bestProvider = provider;
      }
    }

    return bestProvider;
  }

  /**
   * Calculate provider score for model selection
   */
  private calculateProviderScore(provider: AIProvider, model: AIModel, performance: any): number {
    let score = 0;

    // Priority factor (higher priority = higher score)
    score += provider.priority * 10;

    // Cost factor (lower cost = higher score)
    const avgCost = (model.inputTokenCost + model.outputTokenCost) / 2;
    score += Math.max(0, 100 - avgCost);

    // Performance factor
    if (performance) {
      score += performance.successRate * 50;
      score += Math.max(0, 100 - performance.averageResponseTime / 10);
    }

    // Availability factor
    if (provider.isActive) {
      score += 20;
    }

    return score;
  }

  /**
   * Update performance metrics for a provider
   */
  async updatePerformanceMetrics(
    providerId: string,
    responseTime: number,
    statusCode: number,
  ): Promise<void> {
    if (!this.performanceMetrics.has(providerId)) {
      this.performanceMetrics.set(providerId, {
        totalRequests: 0,
        successfulRequests: 0,
        failedRequests: 0,
        totalResponseTime: 0,
        averageResponseTime: 0,
        lastUpdated: new Date(),
      });
    }

    const metrics = this.performanceMetrics.get(providerId);
    metrics.totalRequests++;
    metrics.totalResponseTime += responseTime;

    if (statusCode >= 200 && statusCode < 300) {
      metrics.successfulRequests++;
    } else {
      metrics.failedRequests++;
    }

    metrics.averageResponseTime = metrics.totalResponseTime / metrics.totalRequests;
    metrics.lastUpdated = new Date();

    this.performanceMetrics.set(providerId, metrics);
  }

  /**
   * Get performance metrics for a provider
   */
  getProviderPerformance(providerId: string): any {
    return this.performanceMetrics.get(providerId) || null;
  }

  /**
   * Get all provider statistics
   */
  async getProviderStats(): Promise<any> {
    const stats: any = {};

    for (const [providerId, provider] of this.providers) {
      const performance = this.getProviderPerformance(providerId);
      const models = await this.getProviderModels(providerId);

      stats[providerId] = {
        name: provider.name,
        isActive: provider.isActive,
        priority: provider.priority,
        modelCount: models.length,
        performance: performance || {
          totalRequests: 0,
          successfulRequests: 0,
          failedRequests: 0,
          averageResponseTime: 0,
          successRate: 0,
        },
        rateLimits: provider.rateLimits,
      };

      // Calculate success rate
      if (stats[providerId].performance.totalRequests > 0) {
        stats[providerId].performance.successRate = 
          stats[providerId].performance.successfulRequests / 
          stats[providerId].performance.totalRequests;
      }
    }

    return stats;
  }

  /**
   * Enable or disable a provider
   */
  async setProviderStatus(providerId: string, isActive: boolean): Promise<void> {
    const provider = await this.getProvider(providerId);
    provider.isActive = isActive;
    this.providers.set(providerId, provider);
    
    this.logger.log(`Provider ${providerId} ${isActive ? 'enabled' : 'disabled'}`);
  }

  /**
   * Update provider priority
   */
  async updateProviderPriority(providerId: string, priority: number): Promise<void> {
    const provider = await this.getProvider(providerId);
    provider.priority = priority;
    this.providers.set(providerId, provider);
    
    this.logger.log(`Provider ${providerId} priority updated to ${priority}`);
  }

  /**
   * Add a new custom provider
   */
  async addCustomProvider(provider: AIProvider): Promise<void> {
    if (this.providers.has(provider.id)) {
      throw new Error(`Provider with ID ${provider.id} already exists`);
    }

    this.providers.set(provider.id, provider);
    this.logger.log(`Custom provider ${provider.name} added successfully`);
  }

  /**
   * Remove a provider
   */
  async removeProvider(providerId: string): Promise<void> {
    if (providerId === 'cache') {
      throw new Error('Cannot remove cache provider');
    }

    const removed = this.providers.delete(providerId);
    if (removed) {
      this.performanceMetrics.delete(providerId);
      this.logger.log(`Provider ${providerId} removed successfully`);
    } else {
      throw new Error(`Provider ${providerId} not found`);
    }
  }
}
