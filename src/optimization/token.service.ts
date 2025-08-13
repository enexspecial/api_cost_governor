import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { encoding_for_model, TiktokenModel } from 'tiktoken';
import { TokenEstimation } from '../types/ai-providers.types';

@Injectable()
export class TokenService {
  private readonly logger = new Logger(TokenService.name);
  private readonly modelEncodings = new Map<string, any>();

  constructor(private readonly configService: ConfigService) {}

  /**
   * Estimate tokens for a given prompt and model
   */
  async estimateTokens(prompt: string, maxTokens?: number): Promise<TokenEstimation> {
    try {
      // Default to GPT-3.5-turbo if no model specified
      const model = 'gpt-3.5-turbo';
      
      const promptTokens = this.countTokens(prompt, model);
      const completionTokens = maxTokens || this.estimateCompletionTokens(prompt, model);
      const totalTokens = promptTokens + completionTokens;

      // Estimate cost (this will be refined by the cost service)
      const estimatedCost = this.estimateCost(totalTokens, model);

      return {
        promptTokens,
        completionTokens,
        totalTokens,
        estimatedCost,
        currency: 'USD',
      };
    } catch (error) {
      this.logger.error('Failed to estimate tokens', error);
      throw error;
    }
  }

  /**
   * Count tokens in a text string for a specific model
   */
  countTokens(text: string, model: string): number {
    try {
      const encoding = this.getEncoding(model);
      const tokens = encoding.encode(text);
      return tokens.length;
    } catch (error) {
      this.logger.warn(`Failed to count tokens for model ${model}, using fallback`, error);
      // Fallback: rough estimation (1 token ≈ 4 characters for English text)
      return Math.ceil(text.length / 4);
    }
  }

  /**
   * Estimate completion tokens based on prompt length and complexity
   */
  private estimateCompletionTokens(prompt: string, model: string): number {
    const promptTokens = this.countTokens(prompt, model);
    
    // Simple heuristic: completion is usually 1/3 to 1/2 of prompt length
    // This can be improved with more sophisticated analysis
    const baseEstimate = Math.ceil(promptTokens * 0.4);
    
    // Adjust based on prompt characteristics
    let adjustment = 0;
    
    if (prompt.toLowerCase().includes('code')) {
      adjustment += 0.2; // Code generation tends to be longer
    }
    
    if (prompt.toLowerCase().includes('explain') || prompt.toLowerCase().includes('describe')) {
      adjustment += 0.3; // Explanations tend to be longer
    }
    
    if (prompt.toLowerCase().includes('list') || prompt.toLowerCase().includes('enumerate')) {
      adjustment -= 0.1; // Lists tend to be shorter
    }
    
    return Math.max(1, Math.ceil(baseEstimate * (1 + adjustment)));
  }

  /**
   * Get encoding for a specific model
   */
  private getEncoding(model: string): any {
    if (this.modelEncodings.has(model)) {
      return this.modelEncodings.get(model);
    }

    try {
      let tiktokenModel: TiktokenModel;
      
      // Map model names to tiktoken models
      if (model.includes('gpt-4')) {
        tiktokenModel = 'gpt-4';
      } else if (model.includes('gpt-3.5')) {
        tiktokenModel = 'gpt-3.5-turbo';
      } else if (model.includes('text-embedding')) {
        tiktokenModel = 'text-embedding-ada-002';
      } else if (model.includes('claude')) {
        // Claude models use a different tokenizer, but we can approximate
        tiktokenModel = 'gpt-3.5-turbo';
      } else {
        // Default to GPT-3.5-turbo for unknown models
        tiktokenModel = 'gpt-3.5-turbo';
      }

      const encoding = encoding_for_model(tiktokenModel);
      this.modelEncodings.set(model, encoding);
      
      return encoding;
    } catch (error) {
      this.logger.warn(`Failed to get encoding for model ${model}, using default`, error);
      // Return a default encoding
      const defaultEncoding = encoding_for_model('gpt-3.5-turbo');
      this.modelEncodings.set(model, defaultEncoding);
      return defaultEncoding;
    }
  }

  /**
   * Estimate cost based on token count and model
   */
  private estimateCost(totalTokens: number, model: string): number {
    // Default pricing (in cents per 1K tokens)
    let inputCost = 0.15;  // $0.0015 per 1K input tokens
    let outputCost = 0.20; // $0.002 per 1K output tokens
    
    // Adjust pricing based on model
    if (model.includes('gpt-4')) {
      inputCost = 3.0;   // $0.03 per 1K input tokens
      outputCost = 6.0;  // $0.06 per 1K output tokens
    } else if (model.includes('gpt-3.5')) {
      inputCost = 0.15;  // $0.0015 per 1K input tokens
      outputCost = 0.20; // $0.002 per 1K output tokens
    } else if (model.includes('claude')) {
      inputCost = 0.80;  // $0.008 per 1K input tokens
      outputCost = 2.40; // $0.024 per 1K output tokens
    }

    // Calculate cost in cents
    const inputTokens = Math.ceil(totalTokens * 0.7); // Assume 70% input, 30% output
    const outputTokens = totalTokens - inputTokens;
    
    const inputCostTotal = (inputTokens / 1000) * inputCost * 100;
    const outputCostTotal = (outputTokens / 1000) * outputCost * 100;
    
    return Math.round(inputCostTotal + outputCostTotal);
  }

  /**
   * Analyze text complexity for better token estimation
   */
  analyzeTextComplexity(text: string): {
    complexity: 'low' | 'medium' | 'high';
    factors: string[];
    estimatedTokens: number;
  } {
    const factors: string[] = [];
    let complexityScore = 0;

    // Length factor
    if (text.length < 100) {
      complexityScore += 1;
      factors.push('short_text');
    } else if (text.length > 1000) {
      complexityScore += 3;
      factors.push('long_text');
    } else {
      complexityScore += 2;
      factors.push('medium_text');
    }

    // Language complexity
    if (text.includes('```') || text.includes('function') || text.includes('class')) {
      complexityScore += 2;
      factors.push('code_content');
    }

    if (text.includes('explain') || text.includes('describe') || text.includes('analyze')) {
      complexityScore += 1;
      factors.push('analytical_content');
    }

    if (text.includes('translate') || text.includes('convert')) {
      complexityScore += 1;
      factors.push('transformation_content');
    }

    // Special characters and formatting
    const specialCharRatio = (text.match(/[^\w\s]/g) || []).length / text.length;
    if (specialCharRatio > 0.1) {
      complexityScore += 1;
      factors.push('special_characters');
    }

    // Determine complexity level
    let complexity: 'low' | 'medium' | 'high';
    if (complexityScore <= 2) {
      complexity = 'low';
    } else if (complexityScore <= 4) {
      complexity = 'medium';
    } else {
      complexity = 'high';
    }

    // Estimate tokens based on complexity
    let estimatedTokens = Math.ceil(text.length / 4); // Base estimation
    if (complexity === 'high') {
      estimatedTokens = Math.ceil(estimatedTokens * 1.3);
    } else if (complexity === 'low') {
      estimatedTokens = Math.ceil(estimatedTokens * 0.8);
    }

    return {
      complexity,
      factors,
      estimatedTokens,
    };
  }

  /**
   * Get token statistics for a batch of texts
   */
  getBatchTokenStats(texts: string[], model: string): {
    totalTokens: number;
    averageTokens: number;
    minTokens: number;
    maxTokens: number;
    totalCost: number;
  } {
    const tokenCounts = texts.map(text => this.countTokens(text, model));
    const totalTokens = tokenCounts.reduce((sum, count) => sum + count, 0);
    const averageTokens = Math.round(totalTokens / texts.length);
    const minTokens = Math.min(...tokenCounts);
    const maxTokens = Math.max(...tokenCounts);
    const totalCost = this.estimateCost(totalTokens, model);

    return {
      totalTokens,
      averageTokens,
      minTokens,
      maxTokens,
      totalCost,
    };
  }

  /**
   * Clean up encodings when service is destroyed
   */
  async onModuleDestroy() {
    for (const encoding of this.modelEncodings.values()) {
      try {
        encoding.free();
      } catch (error) {
        this.logger.warn('Failed to free encoding', error);
      }
    }
    this.modelEncodings.clear();
  }
}
