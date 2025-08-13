import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { 
  AIRequest, 
  AIResponse, 
  ProviderSelection, 
  TokenEstimation,
  CostBreakdown 
} from '../types/ai-providers.types';
import { TokenService } from './token.service';
import { ProviderService } from './provider.service';
import { CostService } from './cost.service';
import { CachingService } from './caching.service';

@Injectable()
export class OptimizationService {
  private readonly logger = new Logger(OptimizationService.name);

  constructor(
    private readonly tokenService: TokenService,
    private readonly providerService: ProviderService,
    private readonly costService: CostService,
    private readonly cachingService: CachingService,
    private readonly configService: ConfigService,
  ) {}

  /**
   * Main optimization method that processes AI requests
   */
  async optimizeRequest(request: AIRequest): Promise<ProviderSelection> {
    try {
      this.logger.log(`Optimizing request for user: ${request.userId}`);

      // Check cache first
      const cachedResponse = await this.cachingService.getCachedResponse(request);
      if (cachedResponse) {
        this.logger.log('Cache hit - returning cached response');
        return {
          provider: await this.providerService.getProvider('cache'),
          model: { id: 'cached', name: 'cached', provider: 'cache', contextLength: 0, inputTokenCost: 0, outputTokenCost: 0, capabilities: [], isActive: true },
          estimatedCost: 0,
          confidence: 1.0,
          reasoning: ['Response found in cache'],
        };
      }

      // Estimate tokens
      const tokenEstimation = await this.tokenService.estimateTokens(request.prompt, request.maxTokens);

      // Get available providers
      const availableProviders = await this.providerService.getAvailableProviders();

      // Select optimal provider based on cost and availability
      const providerSelection = await this.selectOptimalProvider(
        request,
        tokenEstimation,
        availableProviders,
      );

      this.logger.log(`Selected provider: ${providerSelection.provider.name} with confidence: ${providerSelection.confidence}`);

      return providerSelection;
    } catch (error) {
      this.logger.error('Failed to optimize request', error);
      throw error;
    }
  }

  /**
   * Select the optimal provider based on cost, availability, and request requirements
   */
  private async selectOptimalProvider(
    request: AIRequest,
    tokenEstimation: TokenEstimation,
    availableProviders: any[],
  ): Promise<ProviderSelection> {
    const selections: ProviderSelection[] = [];

    for (const provider of availableProviders) {
      try {
        // Check if provider supports the requested model
        const model = provider.models.find((m: any) => m.id === request.model);
        if (!model || !model.isActive) {
          continue;
        }

        // Calculate estimated cost
        const estimatedCost = this.costService.calculateCost(
          tokenEstimation,
          provider,
          model,
        );

        // Calculate confidence score based on multiple factors
        const confidence = this.calculateConfidence(
          provider,
          model,
          estimatedCost,
          tokenEstimation,
        );

        selections.push({
          provider,
          model,
          estimatedCost,
          confidence,
          reasoning: this.generateReasoning(provider, model, estimatedCost, confidence),
        });
      } catch (error) {
        this.logger.warn(`Failed to evaluate provider ${provider.name}`, error);
      }
    }

    if (selections.length === 0) {
      throw new Error('No suitable providers available');
    }

    // Sort by confidence and cost
    selections.sort((a, b) => {
      // Primary sort by confidence
      if (Math.abs(a.confidence - b.confidence) > 0.1) {
        return b.confidence - a.confidence;
      }
      // Secondary sort by cost
      return a.estimatedCost - b.estimatedCost;
    });

    return selections[0];
  }

  /**
   * Calculate confidence score for a provider selection
   */
  private calculateConfidence(
    provider: any,
    model: any,
    estimatedCost: number,
    tokenEstimation: TokenEstimation,
  ): number {
    let confidence = 0.5; // Base confidence

    // Provider reliability factor
    confidence += provider.priority * 0.1;

    // Model capability factor
    if (model.contextLength >= tokenEstimation.totalTokens) {
      confidence += 0.2;
    }

    // Cost factor (prefer lower costs)
    const maxExpectedCost = this.configService.get<number>('MAX_EXPECTED_COST', 1000);
    if (estimatedCost <= maxExpectedCost) {
      confidence += 0.2;
    }

    // Provider health factor
    if (provider.isActive) {
      confidence += 0.1;
    }

    return Math.min(confidence, 1.0);
  }

  /**
   * Generate reasoning for provider selection
   */
  private generateReasoning(
    provider: any,
    model: any,
    estimatedCost: number,
    confidence: number,
  ): string[] {
    const reasoning: string[] = [];

    reasoning.push(`Provider: ${provider.name} (Priority: ${provider.priority})`);
    reasoning.push(`Model: ${model.name} (Context: ${model.contextLength} tokens)`);
    reasoning.push(`Estimated Cost: $${(estimatedCost / 100).toFixed(4)}`);
    reasoning.push(`Confidence: ${(confidence * 100).toFixed(1)}%`);

    if (confidence > 0.8) {
      reasoning.push('High confidence selection');
    } else if (confidence > 0.6) {
      reasoning.push('Moderate confidence selection');
    } else {
      reasoning.push('Low confidence selection - consider alternatives');
    }

    return reasoning;
  }

  /**
   * Process response and update optimization metrics
   */
  async processResponse(
    request: AIRequest,
    response: AIResponse,
    actualCost: number,
  ): Promise<void> {
    try {
      // Update cache if beneficial
      if (this.shouldCacheResponse(request, response)) {
        await this.cachingService.cacheResponse(request, response);
      }

      // Update cost metrics
      await this.costService.updateMetrics(request, response, actualCost);

      // Update provider performance metrics
      await this.providerService.updatePerformanceMetrics(
        request.provider,
        response.responseTime,
        response.statusCode || 200,
      );

      this.logger.log(`Response processed successfully for request: ${request.id}`);
    } catch (error) {
      this.logger.error('Failed to process response', error);
    }
  }

  /**
   * Determine if response should be cached
   */
  private shouldCacheResponse(request: AIRequest, response: AIResponse): boolean {
    // Don't cache streaming responses
    if (request.stream) {
      return false;
    }

    // Don't cache very short responses
    if (response.content.length < 50) {
      return false;
    }

    // Don't cache high-temperature responses (creative content)
    if (request.temperature && request.temperature > 0.8) {
      return false;
    }

    // Cache factual and code responses longer
    if (request.prompt.toLowerCase().includes('code') || 
        request.prompt.toLowerCase().includes('fact') ||
        request.prompt.toLowerCase().includes('explain')) {
      return true;
    }

    return true;
  }

  /**
   * Get optimization statistics
   */
  async getOptimizationStats(): Promise<any> {
    try {
      const [
        cacheStats,
        costStats,
        providerStats,
      ] = await Promise.all([
        this.cachingService.getCacheStats(),
        this.costService.getCostStats(),
        this.providerService.getProviderStats(),
      ]);

      return {
        cache: cacheStats,
        cost: costStats,
        providers: providerStats,
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      this.logger.error('Failed to get optimization stats', error);
      throw error;
    }
  }
}
