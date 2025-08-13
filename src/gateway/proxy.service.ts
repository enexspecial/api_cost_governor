import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, { AxiosInstance, AxiosResponse } from 'axios';
import { AIRequest, AIResponse, AIProvider, AIModel } from '../types/ai-providers.types';
import { ProviderService } from '../optimization/provider.service';

@Injectable()
export class ProxyService {
  private readonly logger = new Logger(ProxyService.name);
  private readonly httpClients: Map<string, AxiosInstance> = new Map();

  constructor(
    private readonly providerService: ProviderService,
    private readonly configService: ConfigService,
  ) {}

  /**
   * Forward request to the selected AI provider
   */
  async forwardRequest(
    request: AIRequest,
    provider: AIProvider,
    model: AIModel,
  ): Promise<AIResponse> {
    const startTime = Date.now();
    
    try {
      this.logger.log(`Forwarding request to provider: ${provider.name}, model: ${model.name}`);

      // Get HTTP client for the provider
      const httpClient = this.getHttpClient(provider);

      // Transform request to provider-specific format
      const providerRequest = this.transformRequestForProvider(request, provider, model);

      // Make request to provider
      const response = await this.makeProviderRequest(
        httpClient,
        provider,
        model,
        providerRequest,
      );

      // Transform provider response to internal format
      const aiResponse = this.transformProviderResponse(
        response,
        request,
        provider,
        model,
        Date.now() - startTime,
      );

      this.logger.log(`Request forwarded successfully to ${provider.name} in ${Date.now() - startTime}ms`);

      return aiResponse;
    } catch (error) {
      this.logger.error(`Failed to forward request to ${provider.name}`, error);
      throw error;
    }
  }

  /**
   * Get available models from all providers
   */
  async getAvailableModels(): Promise<any[]> {
    try {
      const providers = await this.providerService.getAvailableProviders();
      const allModels: any[] = [];

      for (const provider of providers) {
        for (const model of provider.models) {
          if (model.isActive) {
            allModels.push({
              id: model.id,
              object: 'model',
              created: Date.now(),
              owned_by: provider.name,
              permission: [],
              root: model.id,
              parent: null,
            });
          }
        }
      }

      return allModels;
    } catch (error) {
      this.logger.error('Failed to get available models', error);
      throw error;
    }
  }

  /**
   * Get specific model information
   */
  async getModelInfo(modelId: string): Promise<any | null> {
    try {
      const providers = await this.providerService.getAvailableProviders();

      for (const provider of providers) {
        const model = provider.models.find(m => m.id === modelId && m.isActive);
        if (model) {
          return {
            id: model.id,
            object: 'model',
            created: Date.now(),
            owned_by: provider.name,
            permission: [],
            root: model.id,
            parent: null,
          };
        }
      }

      return null;
    } catch (error) {
      this.logger.error(`Failed to get model info for ${modelId}`, error);
      throw error;
    }
  }

  /**
   * Get HTTP client for a provider
   */
  private getHttpClient(provider: AIProvider): AxiosInstance {
    if (this.httpClients.has(provider.id)) {
      return this.httpClients.get(provider.id)!;
    }

    const httpClient = axios.create({
      baseURL: provider.baseUrl,
      timeout: 60000, // 60 seconds
      headers: {
        'Authorization': `Bearer ${provider.apiKey}`,
        'Content-Type': 'application/json',
        'User-Agent': 'AI-Cost-Governor/1.0.0',
      },
    });

    // Add request interceptor for logging
    httpClient.interceptors.request.use(
      (config) => {
        this.logger.debug(`Making request to ${provider.name}: ${config.method?.toUpperCase()} ${config.url}`);
        return config;
      },
      (error) => {
        this.logger.error(`Request interceptor error for ${provider.name}`, error);
        return Promise.reject(error);
      }
    );

    // Add response interceptor for logging
    httpClient.interceptors.response.use(
      (response) => {
        this.logger.debug(`Response from ${provider.name}: ${response.status}`);
        return response;
      },
      (error) => {
        this.logger.error(`Response error from ${provider.name}`, error.response?.status, error.message);
        return Promise.reject(error);
      }
    );

    this.httpClients.set(provider.id, httpClient);
    return httpClient;
  }

  /**
   * Transform internal request to provider-specific format
   */
  private transformRequestForProvider(
    request: AIRequest,
    provider: AIProvider,
    model: AIModel,
  ): any {
    if (provider.id === 'openai') {
      return this.transformForOpenAI(request, model);
    } else if (provider.id === 'anthropic') {
      return this.transformForAnthropic(request, model);
    } else {
      throw new BadRequestException(`Unsupported provider: ${provider.id}`);
    }
  }

  /**
   * Transform request for OpenAI
   */
  private transformForOpenAI(request: AIRequest, model: AIModel): any {
    const baseRequest: any = {
      model: model.id,
      max_tokens: request.maxTokens,
      temperature: request.temperature,
      top_p: request.topP,
      frequency_penalty: request.frequencyPenalty,
      presence_penalty: request.presencePenalty,
      stop: request.stop,
      stream: request.stream,
    };

    // Handle different endpoint types
    if (request.endpoint.includes('chat/completions')) {
      // Convert prompt to messages format for chat
      const messages = this.convertPromptToMessages(request.prompt);
      return {
        ...baseRequest,
        messages,
      };
    } else if (request.endpoint.includes('completions')) {
      return {
        ...baseRequest,
        prompt: request.prompt,
      };
    } else if (request.endpoint.includes('embeddings')) {
      return {
        model: model.id,
        input: request.prompt,
      };
    }

    throw new BadRequestException(`Unsupported OpenAI endpoint: ${request.endpoint}`);
  }

  /**
   * Transform request for Anthropic
   */
  private transformForAnthropic(request: AIRequest, model: AIModel): any {
    const baseRequest: any = {
      model: model.id,
      max_tokens: request.maxTokens,
      temperature: request.temperature,
      top_p: request.topP,
      stream: request.stream,
    };

    if (request.endpoint.includes('chat/completions')) {
      const messages = this.convertPromptToMessages(request.prompt);
      return {
        ...baseRequest,
        messages,
        system: this.extractSystemMessage(messages),
      };
    } else if (request.endpoint.includes('completions')) {
      return {
        ...baseRequest,
        prompt: request.prompt,
      };
    }

    throw new BadRequestException(`Unsupported Anthropic endpoint: ${request.endpoint}`);
  }

  /**
   * Convert prompt to messages format
   */
  private convertPromptToMessages(prompt: string): Array<{ role: string; content: string }> {
    // Simple conversion - in production, you'd want more sophisticated parsing
    const lines = prompt.split('\n');
    const messages: Array<{ role: string; content: string }> = [];
    
    let currentRole = 'user';
    let currentContent = '';

    for (const line of lines) {
      if (line.startsWith('system:')) {
        if (currentContent) {
          messages.push({ role: currentRole, content: currentContent.trim() });
        }
        currentRole = 'system';
        currentContent = line.substring(7);
      } else if (line.startsWith('user:')) {
        if (currentContent) {
          messages.push({ role: currentRole, content: currentContent.trim() });
        }
        currentRole = 'user';
        currentContent = line.substring(5);
      } else if (line.startsWith('assistant:')) {
        if (currentContent) {
          messages.push({ role: currentRole, content: currentContent.trim() });
        }
        currentRole = 'assistant';
        currentContent = line.substring(10);
      } else {
        currentContent += ' ' + line;
      }
    }

    if (currentContent) {
      messages.push({ role: currentRole, content: currentContent.trim() });
    }

    return messages;
  }

  /**
   * Extract system message from messages
   */
  private extractSystemMessage(messages: Array<{ role: string; content: string }>): string {
    const systemMessage = messages.find(msg => msg.role === 'system');
    return systemMessage ? systemMessage.content : '';
  }

  /**
   * Make request to provider
   */
  private async makeProviderRequest(
    httpClient: AxiosInstance,
    provider: AIProvider,
    model: AIModel,
    request: any,
  ): Promise<AxiosResponse> {
    let endpoint: string;
    let method: string;

    if (request.messages) {
      // Chat completion
      endpoint = '/chat/completions';
      method = 'POST';
    } else if (request.prompt) {
      // Text completion
      endpoint = '/completions';
      method = 'POST';
    } else if (request.input) {
      // Embedding
      endpoint = '/embeddings';
      method = 'POST';
    } else {
      throw new BadRequestException('Invalid request format');
    }

    try {
      const response = await httpClient.request({
        method,
        url: endpoint,
        data: request,
      });

      return response;
    } catch (error: any) {
      if (error.response) {
        // Provider returned an error response
        throw new BadRequestException(
          `Provider error: ${error.response.status} - ${error.response.data?.error?.message || 'Unknown error'}`
        );
      } else if (error.request) {
        // Request was made but no response received
        throw new BadRequestException(`Provider timeout: ${provider.name} did not respond`);
      } else {
        // Something else happened
        throw new BadRequestException(`Provider error: ${error.message}`);
      }
    }
  }

  /**
   * Transform provider response to internal format
   */
  private transformProviderResponse(
    response: AxiosResponse,
    request: AIRequest,
    provider: AIProvider,
    model: AIModel,
    responseTime: number,
  ): AIResponse {
    const data = response.data;

    // Extract token usage
    const usage = data.usage || {};
    const tokensUsed = {
      prompt: usage.prompt_tokens || 0,
      completion: usage.completion_tokens || 0,
      total: usage.total_tokens || 0,
    };

    // Extract content based on response type
    let content = '';
    if (data.choices && data.choices.length > 0) {
      if (data.choices[0].message) {
        content = data.choices[0].message.content;
      } else if (data.choices[0].text) {
        content = data.choices[0].text;
      }
    } else if (data.data && data.data.length > 0) {
      // Embedding response
      content = JSON.stringify(data.data[0].embedding);
    }

    return {
      id: data.id || request.id,
      requestId: request.id,
      content,
      model: model.id,
      provider: provider.id,
      tokensUsed,
      cost: {
        amount: 0, // Will be calculated by cost service
        currency: 'USD',
      },
      responseTime,
      timestamp: new Date(),
      metadata: {
        providerResponse: data,
        originalRequest: request,
      },
    };
  }
}
