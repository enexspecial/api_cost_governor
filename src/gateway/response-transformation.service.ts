import { Injectable, Logger } from '@nestjs/common';
import { 
  ChatCompletionRequest, 
  ChatCompletionResponse,
  CompletionRequest,
  CompletionResponse,
  EmbeddingRequest,
  EmbeddingResponse 
} from './gateway.controller';
import { AIResponse } from '../types/ai-providers.types';
import { ProviderSelection } from '../types/ai-providers.types';

@Injectable()
export class ResponseTransformationService {
  private readonly logger = new Logger(ResponseTransformationService.name);

  /**
   * Transform AI response to chat completion format
   */
  transformChatCompletion(
    aiResponse: AIResponse,
    originalRequest: ChatCompletionRequest,
    optimization: ProviderSelection,
  ): ChatCompletionResponse {
    this.logger.debug('Transforming response to chat completion format');

    const response: ChatCompletionResponse = {
      id: aiResponse.id,
      object: 'chat.completion',
      created: Math.floor(aiResponse.timestamp.getTime() / 1000),
      model: aiResponse.model,
      choices: [
        {
          index: 0,
          message: {
            role: 'assistant',
            content: aiResponse.content,
          },
          finish_reason: this.determineFinishReason(aiResponse.content, originalRequest.max_tokens),
        },
      ],
      usage: {
        prompt_tokens: aiResponse.tokensUsed.prompt,
        completion_tokens: aiResponse.tokensUsed.completion,
        total_tokens: aiResponse.tokensUsed.total,
      },
    };

    // Add additional choices if requested
    if (originalRequest.n && originalRequest.n > 1) {
      for (let i = 1; i < originalRequest.n; i++) {
        response.choices.push({
          index: i,
          message: {
            role: 'assistant',
            content: aiResponse.content, // In a real implementation, you'd generate different responses
          },
          finish_reason: this.determineFinishReason(aiResponse.content, originalRequest.max_tokens),
        });
      }
    }

    this.logger.debug('Chat completion response transformed successfully');
    return response;
  }

  /**
   * Transform AI response to completion format
   */
  transformCompletion(
    aiResponse: AIResponse,
    originalRequest: CompletionRequest,
    optimization: ProviderSelection,
  ): CompletionResponse {
    this.logger.debug('Transforming response to completion format');

    const response: CompletionResponse = {
      id: aiResponse.id,
      object: 'text_completion',
      created: Math.floor(aiResponse.timestamp.getTime() / 1000),
      model: aiResponse.model,
      choices: [
        {
          text: aiResponse.content,
          index: 0,
          logprobs: null, // Not implemented in this version
          finish_reason: this.determineFinishReason(aiResponse.content, originalRequest.max_tokens),
        },
      ],
      usage: {
        prompt_tokens: aiResponse.tokensUsed.prompt,
        completion_tokens: aiResponse.tokensUsed.completion,
        total_tokens: aiResponse.tokensUsed.total,
      },
    };

    // Add additional choices if requested
    if (originalRequest.n && originalRequest.n > 1) {
      for (let i = 1; i < originalRequest.n; i++) {
        response.choices.push({
          text: aiResponse.content, // In a real implementation, you'd generate different responses
          index: i,
          logprobs: null,
          finish_reason: this.determineFinishReason(aiResponse.content, originalRequest.max_tokens),
        });
      }
    }

    this.logger.debug('Completion response transformed successfully');
    return response;
  }

  /**
   * Transform AI response to embedding format
   */
  transformEmbedding(
    aiResponse: AIResponse,
    originalRequest: EmbeddingRequest,
    optimization: ProviderSelection,
  ): EmbeddingResponse {
    this.logger.debug('Transforming response to embedding format');

    let embeddings: number[][];
    
    try {
      // Parse the embedding content
      if (typeof aiResponse.content === 'string') {
        embeddings = JSON.parse(aiResponse.content);
      } else {
        embeddings = [aiResponse.content];
      }
    } catch (error) {
      this.logger.error('Failed to parse embedding content', error);
      // Fallback to empty embedding
      embeddings = [new Array(1536).fill(0)]; // Default embedding size
    }

    // Ensure embeddings is an array of arrays
    if (!Array.isArray(embeddings[0])) {
      embeddings = [embeddings as any];
    }

    const response: EmbeddingResponse = {
      object: 'list',
      data: embeddings.map((embedding, index) => ({
        object: 'embedding',
        embedding: embedding,
        index: index,
      })),
      model: aiResponse.model,
      usage: {
        prompt_tokens: aiResponse.tokensUsed.prompt,
        total_tokens: aiResponse.tokensUsed.total,
      },
    };

    this.logger.debug('Embedding response transformed successfully');
    return response;
  }

  /**
   * Determine the finish reason for a response
   */
  private determineFinishReason(content: string, maxTokens?: number): string {
    // Check if response was truncated due to token limit
    if (maxTokens && content.length > maxTokens * 4) { // Rough estimation: 4 chars per token
      return 'length';
    }

    // Check for natural stopping points
    if (content.endsWith('.') || content.endsWith('!') || content.endsWith('?')) {
      return 'stop';
    }

    // Check if content seems complete
    if (content.length > 0 && content.trim().length > 0) {
      return 'stop';
    }

    return 'length';
  }

  /**
   * Add metadata to response for debugging and monitoring
   */
  addResponseMetadata(response: any, optimization: ProviderSelection): any {
    // Add custom headers or metadata for monitoring
    const enhancedResponse = {
      ...response,
      _metadata: {
        provider: optimization.provider.name,
        model: optimization.model.name,
        estimatedCost: optimization.estimatedCost,
        confidence: optimization.confidence,
        reasoning: optimization.reasoning,
        timestamp: new Date().toISOString(),
      },
    };

    return enhancedResponse;
  }

  /**
   * Transform error response to OpenAI format
   */
  transformErrorResponse(error: any, requestId: string): any {
    const errorResponse = {
      error: {
        message: error.message || 'An error occurred while processing your request',
        type: error.name || 'server_error',
        param: null,
        code: error.status || 500,
      },
      request_id: requestId,
    };

    this.logger.error('Error response transformed', errorResponse);
    return errorResponse;
  }

  /**
   * Validate response before transformation
   */
  validateResponse(aiResponse: AIResponse): boolean {
    if (!aiResponse.content) {
      this.logger.warn('Response content is empty');
      return false;
    }

    if (!aiResponse.tokensUsed || aiResponse.tokensUsed.total === 0) {
      this.logger.warn('Response has no token usage information');
      return false;
    }

    if (!aiResponse.model) {
      this.logger.warn('Response has no model information');
      return false;
    }

    return true;
  }

  /**
   * Sanitize response content for safety
   */
  sanitizeContent(content: string): string {
    // Remove any potentially harmful content
    let sanitized = content;

    // Remove HTML tags
    sanitized = sanitized.replace(/<[^>]*>/g, '');

    // Remove script tags and content
    sanitized = sanitized.replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '');

    // Remove JavaScript code blocks
    sanitized = sanitized.replace(/```javascript[\s\S]*?```/gi, '');
    sanitized = sanitized.replace(/```js[\s\S]*?```/gi, '');

    // Basic XSS prevention
    sanitized = sanitized.replace(/javascript:/gi, '');
    sanitized = sanitized.replace(/on\w+\s*=/gi, '');

    return sanitized;
  }
}
