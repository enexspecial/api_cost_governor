import {
  Controller,
  Post,
  Get,
  Body,
  Headers,
  HttpCode,
  HttpStatus,
  UseGuards,
  UseInterceptors,
  Req,
  Res,
  Query,
  Param,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiHeader,
  ApiBody,
} from '@nestjs/swagger';
import { ThrottlerGuard } from '@nestjs/throttler';
import { Request, Response } from 'express';
import { GatewayService } from './gateway.service';
import { AuthGuard } from '../auth/auth.guard';
import { RequestLoggingInterceptor } from '../common/interceptors/request-logging.interceptor';
import { ResponseTimeInterceptor } from '../common/interceptors/response-time.interceptor';

// OpenAI-compatible request/response DTOs
export class ChatCompletionRequest {
  model: string;
  messages: Array<{
    role: 'system' | 'user' | 'assistant';
    content: string;
    name?: string;
  }>;
  temperature?: number;
  top_p?: number;
  n?: number;
  stream?: boolean;
  stop?: string | string[];
  max_tokens?: number;
  presence_penalty?: number;
  frequency_penalty?: number;
  logit_bias?: Record<string, number>;
  user?: string;
}

export class ChatCompletionResponse {
  id: string;
  object: string;
  created: number;
  model: string;
  choices: Array<{
    index: number;
    message: {
      role: string;
      content: string;
    };
    finish_reason: string;
  }>;
  usage: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
}

export class CompletionRequest {
  model: string;
  prompt: string | string[];
  suffix?: string;
  max_tokens?: number;
  temperature?: number;
  top_p?: number;
  n?: number;
  stream?: boolean;
  logprobs?: number;
  echo?: boolean;
  stop?: string | string[];
  presence_penalty?: number;
  frequency_penalty?: number;
  best_of?: number;
  logit_bias?: Record<string, number>;
  user?: string;
}

export class CompletionResponse {
  id: string;
  object: string;
  created: number;
  model: string;
  choices: Array<{
    text: string;
    index: number;
    logprobs: any;
    finish_reason: string;
  }>;
  usage: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
}

export class EmbeddingRequest {
  model: string;
  input: string | string[];
  user?: string;
}

export class EmbeddingResponse {
  object: string;
  data: Array<{
    object: string;
    embedding: number[];
    index: number;
  }>;
  model: string;
  usage: {
    prompt_tokens: number;
    total_tokens: number;
  };
}

@ApiTags('AI Gateway')
@Controller('v1')
@UseGuards(ThrottlerGuard, AuthGuard)
@UseInterceptors(RequestLoggingInterceptor, ResponseTimeInterceptor)
export class GatewayController {
  constructor(private readonly gatewayService: GatewayService) {}

  @Post('chat/completions')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Chat completions endpoint' })
  @ApiResponse({
    status: 200,
    description: 'Chat completion response',
    type: ChatCompletionResponse,
  })
  @ApiResponse({
    status: 400,
    description: 'Bad request - invalid input',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized - invalid API key',
  })
  @ApiResponse({
    status: 429,
    description: 'Too many requests - rate limit exceeded',
  })
  @ApiBearerAuth()
  @ApiHeader({ name: 'Authorization', description: 'Bearer token' })
  @ApiBody({ type: ChatCompletionRequest })
  async chatCompletions(
    @Body() request: ChatCompletionRequest,
    @Headers('authorization') authorization: string,
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<ChatCompletionResponse> {
    const userId = this.extractUserId(authorization);
    const response = await this.gatewayService.processChatCompletion(
      request,
      userId,
      req,
    );

    // Handle streaming if requested
    if (request.stream) {
      return this.handleStreamingResponse(response, res);
    }

    return response;
  }

  @Post('completions')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Text completions endpoint' })
  @ApiResponse({
    status: 200,
    description: 'Text completion response',
    type: CompletionResponse,
  })
  @ApiBearerAuth()
  @ApiHeader({ name: 'Authorization', description: 'Bearer token' })
  @ApiBody({ type: CompletionRequest })
  async completions(
    @Body() request: CompletionRequest,
    @Headers('authorization') authorization: string,
    @Req() req: Request,
  ): Promise<CompletionResponse> {
    const userId = this.extractUserId(authorization);
    return this.gatewayService.processCompletion(request, userId, req);
  }

  @Post('embeddings')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Text embeddings endpoint' })
  @ApiResponse({
    status: 200,
    description: 'Embedding response',
    type: EmbeddingResponse,
  })
  @ApiBearerAuth()
  @ApiHeader({ name: 'Authorization', description: 'Bearer token' })
  @ApiBody({ type: EmbeddingRequest })
  async embeddings(
    @Body() request: EmbeddingRequest,
    @Headers('authorization') authorization: string,
    @Req() req: Request,
  ): Promise<EmbeddingResponse> {
    const userId = this.extractUserId(authorization);
    return this.gatewayService.processEmbedding(request, userId, req);
  }

  @Get('models')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List available models' })
  @ApiResponse({
    status: 200,
    description: 'List of available models',
  })
  @ApiBearerAuth()
  @ApiHeader({ name: 'Authorization', description: 'Bearer token' })
  async models(
    @Headers('authorization') authorization: string,
    @Req() req: Request,
  ): Promise<any> {
    const userId = this.extractUserId(authorization);
    return this.gatewayService.getModels(userId, req);
  }

  @Get('models/:id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get model information' })
  @ApiResponse({
    status: 200,
    description: 'Model information',
  })
  @ApiBearerAuth()
  @ApiHeader({ name: 'Authorization', description: 'Bearer token' })
  async getModel(
    @Param('id') id: string,
    @Headers('authorization') authorization: string,
    @Req() req: Request,
  ): Promise<any> {
    const userId = this.extractUserId(authorization);
    return this.gatewayService.getModel(id, userId, req);
  }

  // Health check endpoint for the gateway
  @Get('health')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Gateway health check' })
  @ApiResponse({
    status: 200,
    description: 'Gateway is healthy',
  })
  async health(): Promise<{ status: string; timestamp: string }> {
    return {
      status: 'healthy',
      timestamp: new Date().toISOString(),
    };
  }

  private extractUserId(authorization: string): string {
    // Extract user ID from JWT token or API key
    // This is a simplified implementation - in production, you'd decode the JWT
    if (!authorization) {
      throw new Error('Authorization header required');
    }

    // For now, use a simple hash of the authorization header
    // In production, you'd decode the JWT and extract the user ID
    const hash = this.simpleHash(authorization);
    return `user_${hash}`;
  }

  private simpleHash(str: string): string {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return Math.abs(hash).toString(36);
  }

  private handleStreamingResponse(
    response: ChatCompletionResponse,
    res: Response,
  ): any {
    // Set headers for streaming
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    // For now, return the response as a single event
    // In production, you'd implement proper streaming
    const data = `data: ${JSON.stringify(response)}\n\n`;
    res.write(data);
    res.end();

    return response;
  }
}
