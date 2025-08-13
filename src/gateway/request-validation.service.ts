import { Injectable, Logger, BadRequestException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { 
  ChatCompletionRequest, 
  CompletionRequest, 
  EmbeddingRequest 
} from './gateway.controller';

@Injectable()
export class RequestValidationService {
  private readonly logger = new Logger(RequestValidationService.name);

  constructor(private readonly configService: ConfigService) {}

  /**
   * Validate chat completion request
   */
  async validateChatCompletion(request: ChatCompletionRequest, userId: string): Promise<void> {
    this.logger.debug(`Validating chat completion request for user: ${userId}`);

    // Basic validation
    this.validateBasicRequest(request);

    // Validate messages
    if (!request.messages || request.messages.length === 0) {
      throw new BadRequestException('Messages array cannot be empty');
    }

    // Validate message format
    for (const message of request.messages) {
      if (!message.role || !message.content) {
        throw new BadRequestException('Each message must have role and content');
      }

      if (!['system', 'user', 'assistant'].includes(message.role)) {
        throw new BadRequestException(`Invalid role: ${message.role}`);
      }

      if (typeof message.content !== 'string' || message.content.trim().length === 0) {
        throw new BadRequestException('Message content cannot be empty');
      }
    }

    // Validate parameters
    this.validateRequestParameters(request);

    // Apply safety checks
    await this.applySafetyChecks(request, userId);

    this.logger.debug(`Chat completion request validated successfully for user: ${userId}`);
  }

  /**
   * Validate completion request
   */
  async validateCompletion(request: CompletionRequest, userId: string): Promise<void> {
    this.logger.debug(`Validating completion request for user: ${userId}`);

    // Basic validation
    this.validateBasicRequest(request);

    // Validate prompt
    if (!request.prompt) {
      throw new BadRequestException('Prompt is required');
    }

    if (Array.isArray(request.prompt)) {
      if (request.prompt.length === 0) {
        throw new BadRequestException('Prompt array cannot be empty');
      }
      for (const prompt of request.prompt) {
        if (typeof prompt !== 'string' || prompt.trim().length === 0) {
          throw new BadRequestException('Prompt items cannot be empty');
        }
      }
    } else {
      if (typeof request.prompt !== 'string' || request.prompt.trim().length === 0) {
        throw new BadRequestException('Prompt cannot be empty');
      }
    }

    // Validate parameters
    this.validateRequestParameters(request);

    // Apply safety checks
    await this.applySafetyChecks(request, userId);

    this.logger.debug(`Completion request validated successfully for user: ${userId}`);
  }

  /**
   * Validate embedding request
   */
  async validateEmbedding(request: EmbeddingRequest, userId: string): Promise<void> {
    this.logger.debug(`Validating embedding request for user: ${userId}`);

    // Basic validation
    this.validateBasicRequest(request);

    // Validate input
    if (!request.input) {
      throw new BadRequestException('Input is required');
    }

    if (Array.isArray(request.input)) {
      if (request.input.length === 0) {
        throw new BadRequestException('Input array cannot be empty');
      }
      for (const input of request.input) {
        if (typeof input !== 'string' || input.trim().length === 0) {
          throw new BadRequestException('Input items cannot be empty');
        }
      }
    } else {
      if (typeof request.input !== 'string' || request.input.trim().length === 0) {
        throw new BadRequestException('Input cannot be empty');
      }
    }

    // Apply safety checks
    await this.applySafetyChecks(request, userId);

    this.logger.debug(`Embedding request validated successfully for user: ${userId}`);
  }

  /**
   * Validate basic request properties
   */
  private validateBasicRequest(request: any): void {
    // Validate model
    if (!request.model) {
      throw new BadRequestException('Model is required');
    }

    if (typeof request.model !== 'string' || request.model.trim().length === 0) {
      throw new BadRequestException('Model must be a non-empty string');
    }

    // Validate model format
    const validModels = [
      'gpt-4', 'gpt-4-turbo', 'gpt-3.5-turbo', 'text-embedding-ada-002',
      'claude-3-opus', 'claude-3-sonnet', 'claude-3-haiku'
    ];

    if (!validModels.includes(request.model)) {
      throw new BadRequestException(`Unsupported model: ${request.model}`);
    }
  }

  /**
   * Validate request parameters
   */
  private validateRequestParameters(request: any): void {
    // Validate max_tokens
    if (request.max_tokens !== undefined) {
      if (!Number.isInteger(request.max_tokens) || request.max_tokens <= 0) {
        throw new BadRequestException('max_tokens must be a positive integer');
      }

      const maxAllowed = this.configService.get<number>('MAX_TOKENS_LIMIT', 4000);
      if (request.max_tokens > maxAllowed) {
        throw new BadRequestException(`max_tokens cannot exceed ${maxAllowed}`);
      }
    }

    // Validate temperature
    if (request.temperature !== undefined) {
      if (typeof request.temperature !== 'number' || request.temperature < 0 || request.temperature > 2) {
        throw new BadRequestException('temperature must be between 0 and 2');
      }
    }

    // Validate top_p
    if (request.top_p !== undefined) {
      if (typeof request.top_p !== 'number' || request.top_p < 0 || request.top_p > 1) {
        throw new BadRequestException('top_p must be between 0 and 1');
      }
    }

    // Validate frequency_penalty
    if (request.frequency_penalty !== undefined) {
      if (typeof request.frequency_penalty !== 'number' || request.frequency_penalty < -2 || request.frequency_penalty > 2) {
        throw new BadRequestException('frequency_penalty must be between -2 and 2');
      }
    }

    // Validate presence_penalty
    if (request.presence_penalty !== undefined) {
      if (typeof request.presence_penalty !== 'number' || request.presence_penalty < -2 || request.presence_penalty > 2) {
        throw new BadRequestException('presence_penalty must be between -2 and 2');
      }
    }

    // Validate stop
    if (request.stop !== undefined) {
      if (Array.isArray(request.stop)) {
        for (const stop of request.stop) {
          if (typeof stop !== 'string' || stop.trim().length === 0) {
            throw new BadRequestException('Stop sequences must be non-empty strings');
          }
        }
      } else if (typeof request.stop !== 'string' || request.stop.trim().length === 0) {
        throw new BadRequestException('Stop must be a non-empty string or array of strings');
      }
    }

    // Validate stream
    if (request.stream !== undefined && typeof request.stream !== 'boolean') {
      throw new BadRequestException('stream must be a boolean');
    }

    // Validate n
    if (request.n !== undefined) {
      if (!Number.isInteger(request.n) || request.n <= 0 || request.n > 10) {
        throw new BadRequestException('n must be a positive integer between 1 and 10');
      }
    }
  }

  /**
   * Apply safety checks to the request
   */
  private async applySafetyChecks(request: any, userId: string): Promise<void> {
    // Check if kill switch is active
    const killSwitchActive = this.configService.get<boolean>('ENABLE_KILL_SWITCH', false);
    if (killSwitchActive) {
      throw new BadRequestException('Service temporarily unavailable due to safety measures');
    }

    // Check if shadow mode is active (log only, don't process)
    const shadowMode = this.configService.get<boolean>('ENABLE_SHADOW_MODE', false);
    if (shadowMode) {
      this.logger.warn(`Request logged in shadow mode for user: ${userId}`, {
        userId,
        endpoint: 'shadow_mode',
        model: request.model,
        timestamp: new Date().toISOString(),
      });
      // In shadow mode, we still process the request but log it
    }

    // Content filtering (basic implementation)
    await this.applyContentFiltering(request, userId);

    // Rate limiting is handled by the ThrottlerGuard
    // Budget checks are handled by the optimization service
  }

  /**
   * Apply content filtering
   */
  private async applyContentFiltering(request: any, userId: string): Promise<void> {
    const content = this.extractContent(request);
    
    // Basic keyword filtering
    const blockedKeywords = this.configService.get<string[]>('BLOCKED_KEYWORDS', [
      'hack', 'exploit', 'malware', 'phishing', 'spam'
    ]);

    const lowerContent = content.toLowerCase();
    for (const keyword of blockedKeywords) {
      if (lowerContent.includes(keyword.toLowerCase())) {
        this.logger.warn(`Blocked request containing blocked keyword: ${keyword}`, {
          userId,
          keyword,
          timestamp: new Date().toISOString(),
        });
        throw new BadRequestException('Request contains blocked content');
      }
    }

    // Check content length
    const maxContentLength = this.configService.get<number>('MAX_CONTENT_LENGTH', 10000);
    if (content.length > maxContentLength) {
      throw new BadRequestException(`Content length exceeds maximum allowed length of ${maxContentLength} characters`);
    }
  }

  /**
   * Extract content from request for filtering
   */
  private extractContent(request: any): string {
    if (request.messages) {
      return request.messages.map((msg: any) => msg.content).join(' ');
    } else if (request.prompt) {
      return Array.isArray(request.prompt) ? request.prompt.join(' ') : request.prompt;
    } else if (request.input) {
      return Array.isArray(request.input) ? request.input.join(' ') : request.input;
    }
    return '';
  }
}
