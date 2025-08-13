import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { 
  AIRequest, 
  AIResponse, 
  TokenEstimation, 
  CostBreakdown,
  AIProvider,
  AIModel 
} from '../types/ai-providers.types';

@Injectable()
export class CostService {
  private readonly logger = new Logger(CostService.name);
  private costMetrics: Map<string, any> = new Map();

  constructor(private readonly configService: ConfigService) {}

  /**
   * Calculate cost for a request based on tokens and provider
   */
  calculateCost(
    tokenEstimation: TokenEstimation,
    provider: AIProvider,
    model: AIModel,
  ): number {
    try {
      const inputCost = (tokenEstimation.promptTokens / 1000) * model.inputTokenCost;
      const outputCost = (tokenEstimation.completionTokens / 1000) * model.outputTokenCost;
      const baseCost = provider.pricing.baseCost / 100; // Convert from cents to dollars

      const totalCost = (inputCost + outputCost + baseCost) * 100; // Convert to cents

      this.logger.debug(`Cost calculation: input=${inputCost}, output=${outputCost}, base=${baseCost}, total=${totalCost} cents`);

      return Math.round(totalCost);
    } catch (error) {
      this.logger.error('Failed to calculate cost', error);
      return 0;
    }
  }

  /**
   * Get detailed cost breakdown
   */
  getCostBreakdown(
    tokenEstimation: TokenEstimation,
    provider: AIProvider,
    model: AIModel,
  ): CostBreakdown {
    const inputCost = (tokenEstimation.promptTokens / 1000) * model.inputTokenCost;
    const outputCost = (tokenEstimation.completionTokens / 1000) * model.outputTokenCost;
    const baseCost = provider.pricing.baseCost / 100;
    const totalCost = inputCost + outputCost + baseCost;

    return {
      inputCost: Math.round(inputCost * 100), // Convert to cents
      outputCost: Math.round(outputCost * 100),
      baseCost: Math.round(baseCost * 100),
      totalCost: Math.round(totalCost * 100),
      currency: provider.pricing.currency,
      provider: provider.id,
      model: model.id,
    };
  }

  /**
   * Update cost metrics after processing a response
   */
  async updateMetrics(
    request: AIRequest,
    response: AIResponse,
    actualCost: number,
  ): Promise<void> {
    try {
      const userId = request.userId;
      const provider = request.provider;
      const model = request.model;
      const endpoint = request.endpoint;

      // Update user cost metrics
      await this.updateUserCostMetrics(userId, actualCost, request.timestamp);

      // Update provider cost metrics
      await this.updateProviderCostMetrics(provider, actualCost, request.timestamp);

      // Update model cost metrics
      await this.updateModelCostMetrics(model, actualCost, request.timestamp);

      // Update endpoint cost metrics
      await this.updateEndpointCostMetrics(endpoint, actualCost, request.timestamp);

      // Update global cost metrics
      await this.updateGlobalCostMetrics(actualCost, request.timestamp);

      this.logger.debug(`Cost metrics updated for request: ${request.id}`);
    } catch (error) {
      this.logger.error('Failed to update cost metrics', error);
    }
  }

  /**
   * Update user-specific cost metrics
   */
  private async updateUserCostMetrics(
    userId: string,
    cost: number,
    timestamp: Date,
  ): Promise<void> {
    const key = `user:${userId}:cost`;
    const metrics = this.costMetrics.get(key) || {
      totalCost: 0,
      requestCount: 0,
      dailyCost: 0,
      monthlyCost: 0,
      lastUpdated: new Date(),
    };

    metrics.totalCost += cost;
    metrics.requestCount++;
    metrics.lastUpdated = timestamp;

    // Update daily cost (reset at midnight)
    const now = new Date();
    const lastUpdate = new Date(metrics.lastUpdated);
    if (now.getDate() !== lastUpdate.getDate() || now.getMonth() !== lastUpdate.getMonth()) {
      metrics.dailyCost = 0;
    }
    metrics.dailyCost += cost;

    // Update monthly cost (reset at month start)
    if (now.getMonth() !== lastUpdate.getMonth()) {
      metrics.monthlyCost = 0;
    }
    metrics.monthlyCost += cost;

    this.costMetrics.set(key, metrics);
  }

  /**
   * Update provider-specific cost metrics
   */
  private async updateProviderCostMetrics(
    provider: string,
    cost: number,
    timestamp: Date,
  ): Promise<void> {
    const key = `provider:${provider}:cost`;
    const metrics = this.costMetrics.get(key) || {
      totalCost: 0,
      requestCount: 0,
      averageCost: 0,
      lastUpdated: new Date(),
    };

    metrics.totalCost += cost;
    metrics.requestCount++;
    metrics.averageCost = metrics.totalCost / metrics.requestCount;
    metrics.lastUpdated = timestamp;

    this.costMetrics.set(key, metrics);
  }

  /**
   * Update model-specific cost metrics
   */
  private async updateModelCostMetrics(
    model: string,
    cost: number,
    timestamp: Date,
  ): Promise<void> {
    const key = `model:${model}:cost`;
    const metrics = this.costMetrics.get(key) || {
      totalCost: 0,
      requestCount: 0,
      averageCost: 0,
      lastUpdated: new Date(),
    };

    metrics.totalCost += cost;
    metrics.requestCount++;
    metrics.averageCost = metrics.totalCost / metrics.requestCount;
    metrics.lastUpdated = timestamp;

    this.costMetrics.set(key, metrics);
  }

  /**
   * Update endpoint-specific cost metrics
   */
  private async updateEndpointCostMetrics(
    endpoint: string,
    cost: number,
    timestamp: Date,
  ): Promise<void> {
    const key = `endpoint:${endpoint}:cost`;
    const metrics = this.costMetrics.get(key) || {
      totalCost: 0,
      requestCount: 0,
      averageCost: 0,
      lastUpdated: new Date(),
    };

    metrics.totalCost += cost;
    metrics.requestCount++;
    metrics.averageCost = metrics.totalCost / metrics.requestCount;
    metrics.lastUpdated = timestamp;

    this.costMetrics.set(key, metrics);
  }

  /**
   * Update global cost metrics
   */
  private async updateGlobalCostMetrics(
    cost: number,
    timestamp: Date,
  ): Promise<void> {
    const key = 'global:cost';
    const metrics = this.costMetrics.get(key) || {
      totalCost: 0,
      requestCount: 0,
      averageCost: 0,
      dailyCost: 0,
      monthlyCost: 0,
      lastUpdated: new Date(),
    };

    metrics.totalCost += cost;
    metrics.requestCount++;
    metrics.averageCost = metrics.totalCost / metrics.requestCount;
    metrics.lastUpdated = timestamp;

    // Update daily cost
    const now = new Date();
    const lastUpdate = new Date(metrics.lastUpdated);
    if (now.getDate() !== lastUpdate.getDate() || now.getMonth() !== lastUpdate.getMonth()) {
      metrics.dailyCost = 0;
    }
    metrics.dailyCost += cost;

    // Update monthly cost
    if (now.getMonth() !== lastUpdate.getMonth()) {
      metrics.monthlyCost = 0;
    }
    metrics.monthlyCost += cost;

    this.costMetrics.set(key, metrics);
  }

  /**
   * Get cost statistics
   */
  async getCostStats(): Promise<any> {
    const stats: any = {};

    // Global stats
    const globalMetrics = this.costMetrics.get('global:cost');
    if (globalMetrics) {
      stats.global = {
        totalCost: globalMetrics.totalCost,
        requestCount: globalMetrics.requestCount,
        averageCost: globalMetrics.averageCost,
        dailyCost: globalMetrics.dailyCost,
        monthlyCost: globalMetrics.monthlyCost,
        lastUpdated: globalMetrics.lastUpdated,
      };
    }

    // Provider stats
    stats.providers = {};
    for (const [key, metrics] of this.costMetrics) {
      if (key.startsWith('provider:')) {
        const provider = key.replace('provider:', '').replace(':cost', '');
        stats.providers[provider] = {
          totalCost: metrics.totalCost,
          requestCount: metrics.requestCount,
          averageCost: metrics.averageCost,
          lastUpdated: metrics.lastUpdated,
        };
      }
    }

    // Model stats
    stats.models = {};
    for (const [key, metrics] of this.costMetrics) {
      if (key.startsWith('model:')) {
        const model = key.replace('model:', '').replace(':cost', '');
        stats.models[model] = {
          totalCost: metrics.totalCost,
          requestCount: metrics.requestCount,
          averageCost: metrics.averageCost,
          lastUpdated: metrics.lastUpdated,
        };
      }
    }

    // Endpoint stats
    stats.endpoints = {};
    for (const [key, metrics] of this.costMetrics) {
      if (key.startsWith('endpoint:')) {
        const endpoint = key.replace('endpoint:', '').replace(':cost', '');
        stats.endpoints[endpoint] = {
          totalCost: metrics.totalCost,
          requestCount: metrics.requestCount,
          averageCost: metrics.averageCost,
          lastUpdated: metrics.lastUpdated,
        };
      }
    }

    return stats;
  }

  /**
   * Get user cost statistics
   */
  async getUserCostStats(userId: string): Promise<any> {
    const key = `user:${userId}:cost`;
    const metrics = this.costMetrics.get(key);

    if (!metrics) {
      return {
        totalCost: 0,
        requestCount: 0,
        dailyCost: 0,
        monthlyCost: 0,
        lastUpdated: new Date(),
      };
    }

    return {
      totalCost: metrics.totalCost,
      requestCount: metrics.requestCount,
      dailyCost: metrics.dailyCost,
      monthlyCost: metrics.monthlyCost,
      lastUpdated: metrics.lastUpdated,
    };
  }

  /**
   * Check if user has exceeded budget limits
   */
  async checkBudgetLimits(userId: string): Promise<{
    isExceeded: boolean;
    dailyLimit: number;
    monthlyLimit: number;
    currentDaily: number;
    currentMonthly: number;
    warnings: string[];
  }> {
    const dailyLimit = this.configService.get<number>('DEFAULT_BUDGET_DAILY', 1000);
    const monthlyLimit = this.configService.get<number>('DEFAULT_BUDGET_MONTHLY', 30000);

    const userStats = await this.getUserCostStats(userId);
    const currentDaily = userStats.dailyCost;
    const currentMonthly = userStats.monthlyCost;

    const warnings: string[] = [];
    let isExceeded = false;

    // Check daily limit
    if (currentDaily >= dailyLimit) {
      isExceeded = true;
      warnings.push('Daily budget limit exceeded');
    } else if (currentDaily >= dailyLimit * 0.8) {
      warnings.push('Daily budget limit at 80%');
    }

    // Check monthly limit
    if (currentMonthly >= monthlyLimit) {
      isExceeded = true;
      warnings.push('Monthly budget limit exceeded');
    } else if (currentMonthly >= monthlyLimit * 0.9) {
      warnings.push('Monthly budget limit at 90%');
    }

    return {
      isExceeded,
      dailyLimit,
      monthlyLimit,
      currentDaily,
      currentMonthly,
      warnings,
    };
  }

  /**
   * Get cost optimization recommendations
   */
  async getCostOptimizationRecommendations(userId: string): Promise<string[]> {
    const recommendations: string[] = [];
    const userStats = await this.getUserCostStats(userId);

    // Analyze usage patterns and provide recommendations
    if (userStats.averageCost > 100) { // More than $1 per request
      recommendations.push('Consider using GPT-3.5-turbo for simpler tasks to reduce costs');
    }

    if (userStats.dailyCost > 500) { // More than $5 per day
      recommendations.push('Daily spending is high - consider implementing request batching');
    }

    if (userStats.monthlyCost > 15000) { // More than $150 per month
      recommendations.push('Monthly spending is high - review usage patterns and implement caching');
    }

    // Add general recommendations
    recommendations.push('Use embeddings for semantic search instead of full completions when possible');
    recommendations.push('Implement response caching for repeated queries');
    recommendations.push('Consider using smaller models for development and testing');

    return recommendations;
  }

  /**
   * Reset cost metrics (useful for testing or monthly resets)
   */
  async resetCostMetrics(): Promise<void> {
    this.costMetrics.clear();
    this.logger.log('Cost metrics reset successfully');
  }

  /**
   * Export cost data for analysis
   */
  async exportCostData(): Promise<any> {
    const data: any = {
      timestamp: new Date().toISOString(),
      metrics: {},
    };

    for (const [key, metrics] of this.costMetrics) {
      data.metrics[key] = metrics;
    }

    return data;
  }
}
