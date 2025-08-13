export interface AIProvider {
  id: string;
  name: string;
  baseUrl: string;
  apiKey: string;
  models: AIModel[];
  pricing: PricingStructure;
  rateLimits: RateLimits;
  isActive: boolean;
  priority: number;
}

export interface AIModel {
  id: string;
  name: string;
  provider: string;
  contextLength: number;
  inputTokenCost: number; // per 1K tokens
  outputTokenCost: number; // per 1K tokens
  capabilities: ModelCapabilities[];
  isActive: boolean;
}

export interface PricingStructure {
  inputTokenCost: number; // per 1K tokens
  outputTokenCost: number; // per 1K tokens
  baseCost: number; // per request
  currency: string;
}

export interface RateLimits {
  requestsPerMinute: number;
  requestsPerHour: number;
  requestsPerDay: number;
  tokensPerMinute: number;
  tokensPerHour: number;
  tokensPerDay: number;
}

export interface ModelCapabilities {
  type: 'text' | 'image' | 'code' | 'multimodal';
  features: string[];
}

export interface AIRequest {
  id: string;
  userId: string;
  endpoint: string;
  model: string;
  provider: string;
  prompt: string;
  maxTokens?: number;
  temperature?: number;
  topP?: number;
  frequencyPenalty?: number;
  presencePenalty?: number;
  stop?: string[];
  stream?: boolean;
  metadata?: Record<string, any>;
  timestamp: Date;
}

export interface AIResponse {
  id: string;
  requestId: string;
  content: string;
  model: string;
  provider: string;
  tokensUsed: {
    prompt: number;
    completion: number;
    total: number;
  };
  cost: {
    amount: number;
    currency: string;
  };
  responseTime: number;
  timestamp: Date;
  metadata?: Record<string, any>;
}

export interface TokenEstimation {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  estimatedCost: number;
  currency: string;
}

export interface CostBreakdown {
  inputCost: number;
  outputCost: number;
  baseCost: number;
  totalCost: number;
  currency: string;
  provider: string;
  model: string;
}

export interface ProviderSelection {
  provider: AIProvider;
  model: AIModel;
  estimatedCost: number;
  confidence: number;
  reasoning: string[];
}
