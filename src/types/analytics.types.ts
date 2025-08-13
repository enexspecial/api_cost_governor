export interface UsageMetrics {
  userId: string;
  period: 'hour' | 'day' | 'week' | 'month';
  startTime: Date;
  endTime: Date;
  totalRequests: number;
  totalTokens: number;
  totalCost: number;
  averageResponseTime: number;
  successRate: number;
  errorRate: number;
  cacheHitRate: number;
  providerBreakdown: ProviderUsage[];
  endpointBreakdown: EndpointUsage[];
}

export interface ProviderUsage {
  provider: string;
  requests: number;
  tokens: number;
  cost: number;
  averageResponseTime: number;
  successRate: number;
}

export interface EndpointUsage {
  endpoint: string;
  requests: number;
  tokens: number;
  cost: number;
  averageResponseTime: number;
  successRate: number;
}

export interface CostAnalytics {
  id: string;
  date: Date;
  totalRequests: number;
  totalCost: number;
  totalTokens: number;
  averageCostPerToken: number;
  averageCostPerRequest: number;
  providerBreakdown: Record<string, number>;
  endpointBreakdown: Record<string, number>;
  userBreakdown: Record<string, number>;
  modelBreakdown: Record<string, number>;
}

export interface PerformanceMetrics {
  timestamp: Date;
  averageResponseTime: number;
  p95ResponseTime: number;
  p99ResponseTime: number;
  requestsPerSecond: number;
  errorRate: number;
  cacheHitRate: number;
  activeConnections: number;
  memoryUsage: number;
  cpuUsage: number;
}

export interface RequestLog {
  id: string;
  userId: string;
  endpoint: string;
  method: string;
  provider: string;
  model: string;
  tokensUsed: number;
  cost: number;
  responseTime: number;
  statusCode: number;
  userAgent: string;
  ipAddress: string;
  timestamp: Date;
  metadata?: Record<string, any>;
}

export interface ErrorLog {
  id: string;
  userId: string;
  endpoint: string;
  provider: string;
  errorType: string;
  errorMessage: string;
  stackTrace?: string;
  requestData?: Record<string, any>;
  responseData?: Record<string, any>;
  timestamp: Date;
  severity: 'low' | 'medium' | 'high' | 'critical';
}

export interface CacheMetrics {
  timestamp: Date;
  totalHits: number;
  totalMisses: number;
  hitRate: number;
  averageResponseTime: number;
  memoryUsage: number;
  evictionCount: number;
}

export interface AlertRule {
  id: string;
  name: string;
  description: string;
  condition: AlertCondition;
  threshold: number;
  period: string;
  severity: 'info' | 'warning' | 'error' | 'critical';
  isActive: boolean;
  actions: AlertAction[];
  createdAt: Date;
  updatedAt: Date;
}

export interface AlertCondition {
  metric: string;
  operator: 'gt' | 'gte' | 'lt' | 'lte' | 'eq' | 'ne';
  value: number;
  aggregation?: 'sum' | 'avg' | 'min' | 'max' | 'count';
}

export interface AlertAction {
  type: 'email' | 'webhook' | 'slack' | 'sms';
  target: string;
  template?: string;
  isActive: boolean;
}
