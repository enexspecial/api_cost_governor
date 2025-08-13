export interface SafetyConfig {
  killSwitch: boolean;
  shadowMode: boolean;
  dailyBudgetLimit: number;
  monthlyBudgetLimit: number;
  allowedEndpoints: string[];
  blockedPatterns: string[];
  contentFilters: ContentFilter[];
  rateLimits: SafetyRateLimits;
  emergencyContacts: EmergencyContact[];
}

export interface ContentFilter {
  type: 'keyword' | 'regex' | 'semantic' | 'toxicity';
  pattern: string;
  action: 'block' | 'flag' | 'moderate';
  severity: 'low' | 'medium' | 'high' | 'critical';
  isActive: boolean;
}

export interface SafetyRateLimits {
  requestsPerMinute: number;
  requestsPerHour: number;
  requestsPerDay: number;
  tokensPerMinute: number;
  tokensPerHour: number;
  tokensPerDay: number;
  costPerMinute: number;
  costPerHour: number;
  costPerDay: number;
}

export interface EmergencyContact {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: string;
  isActive: boolean;
}

export interface BudgetAlert {
  id: string;
  userId: string;
  type: 'warning' | 'critical' | 'exceeded';
  threshold: number;
  currentSpend: number;
  period: 'daily' | 'monthly';
  message: string;
  timestamp: Date;
  isAcknowledged: boolean;
}

export interface SafetyViolation {
  id: string;
  userId: string;
  type: 'content' | 'rate_limit' | 'budget' | 'security';
  severity: 'low' | 'medium' | 'high' | 'critical';
  description: string;
  requestData?: Record<string, any>;
  action: 'blocked' | 'flagged' | 'logged' | 'notified';
  timestamp: Date;
  metadata?: Record<string, any>;
}

export interface KillSwitchConfig {
  isActive: boolean;
  reason: string;
  activatedBy: string;
  activatedAt: Date;
  deactivatedAt?: Date;
  deactivatedBy?: string;
  scope: 'global' | 'user' | 'endpoint';
  targetIds?: string[];
}

export interface ShadowModeConfig {
  isActive: boolean;
  targetProviders: string[];
  targetEndpoints: string[];
  logLevel: 'basic' | 'detailed' | 'full';
  retentionDays: number;
}
