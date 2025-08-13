import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Request } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { OptimizationService } from '../optimization/optimization.service';
import { ProxyService } from './proxy.service';
import { RequestValidationService } from './request-validation.service';
import { ResponseTransformationService } from './response-transformation.service';
import { 
  ChatCompletionRequest, 
  ChatCompletionResponse,
  CompletionRequest,
  CompletionResponse,
  EmbeddingRequest,
  EmbeddingResponse 
} from './gateway.controller';
import { AIRequest, AIResponse } from '../types/ai-providers.types';

@Injectable()
export class GatewayService {
  private readonly logger = new Logger(GatewayService.name);

  constructor(
    private readonly optimizationService: OptimizationService,
    private readonly proxyService: ProxyService,
    private readonly requestValidationService: RequestValidationService,
    private readonly responseTransformationService: ResponseTransformationService,
    private readonly configService: ConfigService,
  ) {}

  /**
   * Process chat completion request
   */
  async processChatCompletion(
    request: ChatCompletionRequest,
    userId: string,
    req: Request,
  ): Promise<ChatCompletionResponse> {
    const startTime = Date.now();
    
    try {
      this.logger.log(`Processing chat completion for user: ${userId}`);

      // Validate request
      await this.requestValidationService.validateChatCompletion(request, userId);

      // Convert to internal AI request format
      const aiRequest: AIRequest = this.convertToAIRequest(request, userId, req);

      // Get optimization recommendation
      const optimization = await this.optimizationService.optimizeRequest(aiRequest);

      // Proxy request to selected provider
      const providerResponse = await this.proxyService.forwardRequest(
        aiRequest,
        optimization.provider,
        optimization.model,
      );

      // Transform response to OpenAI format
      const response = this.responseTransformationService.transformChatCompletion(
        providerResponse,
        request,
        optimization,
      );

      // Process response for analytics
      await this.optimizationService.processResponse(
        aiRequest,
        providerResponse,
        optimization.estimatedCost,
      );

      const responseTime = Date.now() - startTime;
      this.logger.log(`Chat completion completed in ${responseTime}ms for user: ${userId}`);

      return response;
    } catch (error) {
      this.logger.error(`Chat completion failed for user: ${userId}`, error);
      throw error;
    }
  }

  /**
   * Process text completion request
   */
  async processCompletion(
    request: CompletionRequest,
    userId: string,
    req: Request,
  ): Promise<CompletionResponse> {
    const startTime = Date.now();
    
    try {
      this.logger.log(`Processing completion for user: ${userId}`);

      // Validate request
      await this.requestValidationService.validateCompletion(request, userId);

      // Convert to internal AI request format
      const aiRequest: AIRequest = this.convertToAIRequest(request, userId, req);

      // Get optimization recommendation
      const optimization = await this.optimizationService.optimizeRequest(aiRequest);

      // Proxy request to selected provider
      const providerResponse = await this.proxyService.forwardRequest(
        aiRequest,
        optimization.provider,
        optimization.model,
      );

      // Transform response to OpenAI format
      const response = this.responseTransformationService.transformCompletion(
        providerResponse,
        request,
        optimization,
      );

      // Process response for analytics
      await this.optimizationService.processResponse(
        aiRequest,
        providerResponse,
        optimization.estimatedCost,
      );

      const responseTime = Date.now() - startTime;
      this.logger.log(`Completion completed in ${responseTime}ms for user: ${userId}`);

      return response;
    } catch (error) {
      this.logger.error(`Completion failed for user: ${userId}`, error);
      throw error;
    }
  }

  /**
   * Process embedding request
   */
  async processEmbedding(
    request: EmbeddingRequest,
    userId: string,
    req: Request,
  ): Promise<EmbeddingResponse> {
    const startTime = Date.now();
    
    try {
      this.logger.log(`Processing embedding for user: ${userId}`);

      // Validate request
      await this.requestValidationService.validateEmbedding(request, userId);

      // Convert to internal AI request format
      const aiRequest: AIRequest = this.convertToAIRequest(request, userId, req);

      // Get optimization recommendation
      const optimization = await this.optimizationService.optimizeRequest(aiRequest);

      // Proxy request to selected provider
      const providerResponse = await this.proxyService.forwardRequest(
        aiRequest,
        optimization.provider,
        optimization.model,
      );

      // Transform response to OpenAI format
      const response = this.responseTransformationService.transformEmbedding(
        providerResponse,
        request,
        optimization,
      );

      // Process response for analytics
      await this.optimizationService.processResponse(
        aiRequest,
        providerResponse,
        optimization.estimatedCost,
      );

      const responseTime = Date.now() - startTime;
      this.logger.log(`Embedding completed in ${responseTime}ms for user: ${userId}`);

      return response;
    } catch (error) {
      this.logger.error(`Embedding failed for user: ${userId}`, error);
      throw error;
    }
  }

  /**
   * Get available models
   */
  async getModels(userId: string, req: Request): Promise<any> {
    try {
      this.logger.log(`Getting models for user: ${userId}`);

      // Get models from all available providers
      const models = await this.proxyService.getAvailableModels();

      return {
        object: 'list',
        data: models,
      };
    } catch (error) {
      this.logger.error(`Failed to get models for user: ${userId}`, error);
      throw error;
    }
  }

  /**
   * Get specific model information
   */
  async getModel(id: string, userId: string, req: Request): Promise<any> {
    try {
      this.logger.log(`Getting model ${id} for user: ${userId}`);

      // Get model information from providers
      const model = await this.proxyService.getModelInfo(id);

      if (!model) {
        throw new BadRequestException(`Model ${id} not found`);
      }

      return model;
    } catch (error) {
      this.logger.error(`Failed to get model ${id} for user: ${userId}`, error);
      throw error;
    }
  }

  /**
   * Convert OpenAI request to internal AI request format
   */
  private convertToAIRequest(
    request: ChatCompletionRequest | CompletionRequest | EmbeddingRequest,
    userId: string,
    req: Request,
  ): AIRequest {
    const baseRequest: AIRequest = {
      id: uuidv4(),
      userId,
      endpoint: req.path,
      model: request.model,
      provider: 'auto', // Will be determined by optimization
      prompt: this.extractPrompt(request),
      maxTokens: this.extractMaxTokens(request),
      temperature: this.extractTemperature(request),
      topP: this.extractTopP(request),
      frequencyPenalty: this.extractFrequencyPenalty(request),
      presencePenalty: this.extractPresencePenalty(request),
      stop: this.extractStop(request),
      stream: this.extractStream(request),
      timestamp: new Date(),
      metadata: {
        userAgent: req.get('User-Agent'),
        ipAddress: req.ip,
        originalRequest: request,
      },
    };

    return baseRequest;
  }

  /**
   * Extract prompt from different request types
   */
  private extractPrompt(request: any): string {
    if ('messages' in request) {
      // Chat completion request
      return request.messages
        .map((msg: any) => `${msg.role}: ${msg.content}`)
        .join('\n');
    } else if ('prompt' in request) {
      // Text completion request
      return Array.isArray(request.prompt) 
        ? request.prompt.join('\n') 
        : request.prompt;
    } else if ('input' in request) {
      // Embedding request
      return Array.isArray(request.input) 
        ? request.input.join('\n') 
        : request.input;
    }
    
    throw new BadRequestException('Invalid request format');
  }

  private extractMaxTokens(request: any): number | undefined {
    return request.max_tokens;
  }

  private extractTemperature(request: any): number | undefined {
    return request.temperature;
  }

  private extractTopP(request: any): number | undefined {
    return request.top_p;
  }

  private extractFrequencyPenalty(request: any): number | undefined {
    return request.frequency_penalty;
  }

  private extractPresencePenalty(request: any): number | undefined {
    return request.presence_penalty;
  }

  private extractStop(request: any): string[] | undefined {
    if (!request.stop) return undefined;
    return Array.isArray(request.stop) ? request.stop : [request.stop];
  }

  private extractStream(request: any): boolean | undefined {
    return request.stream;
  }
}
