-- AI API Cost Governor Database Schema
-- Run this in your Supabase SQL editor

-- Enable necessary extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- API Requests Log Table
CREATE TABLE IF NOT EXISTS api_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL,
  endpoint TEXT NOT NULL,
  method TEXT NOT NULL DEFAULT 'POST',
  provider TEXT NOT NULL,
  model TEXT NOT NULL,
  tokens_used INTEGER,
  cost_cents INTEGER,
  response_time_ms INTEGER,
  status_code INTEGER,
  user_agent TEXT,
  ip_address INET,
  request_data JSONB,
  response_data JSONB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- User Configurations Table
CREATE TABLE IF NOT EXISTS user_configs (
  user_id TEXT PRIMARY KEY,
  daily_budget_cents INTEGER DEFAULT 1000,
  monthly_budget_cents INTEGER DEFAULT 30000,
  preferred_provider TEXT DEFAULT 'openai',
  safety_settings JSONB DEFAULT '{}',
  rate_limit_settings JSONB DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Cost Analytics Table
CREATE TABLE IF NOT EXISTS cost_analytics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  date DATE NOT NULL,
  user_id TEXT,
  provider TEXT,
  model TEXT,
  total_requests INTEGER DEFAULT 0,
  total_cost_cents INTEGER DEFAULT 0,
  total_tokens INTEGER DEFAULT 0,
  average_cost_per_token DECIMAL(10,8) DEFAULT 0,
  average_cost_per_request DECIMAL(10,8) DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(date, user_id, provider, model)
);

-- Safety Violations Table
CREATE TABLE IF NOT EXISTS safety_violations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('content', 'rate_limit', 'budget', 'security')),
  severity TEXT NOT NULL CHECK (severity IN ('low', 'medium', 'high', 'critical')),
  description TEXT NOT NULL,
  request_data JSONB,
  action TEXT NOT NULL CHECK (action IN ('blocked', 'flagged', 'logged', 'notified')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Budget Alerts Table
CREATE TABLE IF NOT EXISTS budget_alerts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('warning', 'critical', 'exceeded')),
  threshold INTEGER NOT NULL,
  current_spend_cents INTEGER NOT NULL,
  period TEXT NOT NULL CHECK (period IN ('daily', 'monthly')),
  message TEXT NOT NULL,
  is_acknowledged BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Provider Performance Table
CREATE TABLE IF NOT EXISTS provider_performance (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id TEXT NOT NULL,
  date DATE NOT NULL,
  total_requests INTEGER DEFAULT 0,
  successful_requests INTEGER DEFAULT 0,
  failed_requests INTEGER DEFAULT 0,
  total_response_time_ms INTEGER DEFAULT 0,
  average_response_time_ms INTEGER DEFAULT 0,
  total_cost_cents INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(provider_id, date)
);

-- Cache Statistics Table
CREATE TABLE IF NOT EXISTS cache_statistics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  date DATE NOT NULL,
  total_hits INTEGER DEFAULT 0,
  total_misses INTEGER DEFAULT 0,
  hit_rate DECIMAL(5,4) DEFAULT 0,
  average_response_time_ms INTEGER DEFAULT 0,
  memory_usage_mb INTEGER DEFAULT 0,
  eviction_count INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(date)
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_api_requests_user_id ON api_requests(user_id);
CREATE INDEX IF NOT EXISTS idx_api_requests_provider ON api_requests(provider);
CREATE INDEX IF NOT EXISTS idx_api_requests_created_at ON api_requests(created_at);
CREATE INDEX IF NOT EXISTS idx_api_requests_endpoint ON api_requests(endpoint);

CREATE INDEX IF NOT EXISTS idx_cost_analytics_date ON cost_analytics(date);
CREATE INDEX IF NOT EXISTS idx_cost_analytics_user_id ON cost_analytics(user_id);
CREATE INDEX IF NOT EXISTS idx_cost_analytics_provider ON cost_analytics(provider);

CREATE INDEX IF NOT EXISTS idx_safety_violations_user_id ON safety_violations(user_id);
CREATE INDEX IF NOT EXISTS idx_safety_violations_type ON safety_violations(type);
CREATE INDEX IF NOT EXISTS idx_safety_violations_created_at ON safety_violations(created_at);

CREATE INDEX IF NOT EXISTS idx_budget_alerts_user_id ON budget_alerts(user_id);
CREATE INDEX IF NOT EXISTS idx_budget_alerts_type ON budget_alerts(type);
CREATE INDEX IF NOT EXISTS idx_budget_alerts_created_at ON budget_alerts(created_at);

-- Create functions for automatic updates
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Create triggers for updated_at columns
CREATE TRIGGER update_user_configs_updated_at 
    BEFORE UPDATE ON user_configs 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_provider_performance_updated_at 
    BEFORE UPDATE ON provider_performance 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_cache_statistics_updated_at 
    BEFORE UPDATE ON cache_statistics 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Create function to calculate cost analytics
CREATE OR REPLACE FUNCTION calculate_daily_cost_analytics()
RETURNS void AS $$
BEGIN
    INSERT INTO cost_analytics (
        date, user_id, provider, model, total_requests, 
        total_cost_cents, total_tokens, average_cost_per_token, average_cost_per_request
    )
    SELECT 
        DATE(created_at) as date,
        user_id,
        provider,
        model,
        COUNT(*) as total_requests,
        SUM(cost_cents) as total_cost_cents,
        SUM(tokens_used) as total_tokens,
        CASE 
            WHEN SUM(tokens_used) > 0 THEN 
                ROUND((SUM(cost_cents)::DECIMAL / SUM(tokens_used)::DECIMAL), 8)
            ELSE 0 
        END as average_cost_per_token,
        CASE 
            WHEN COUNT(*) > 0 THEN 
                ROUND((SUM(cost_cents)::DECIMAL / COUNT(*)::DECIMAL), 8)
            ELSE 0 
        END as average_cost_per_request
    FROM api_requests
    WHERE DATE(created_at) = CURRENT_DATE - INTERVAL '1 day'
    GROUP BY DATE(created_at), user_id, provider, model
    ON CONFLICT (date, user_id, provider, model) 
    DO UPDATE SET
        total_requests = EXCLUDED.total_requests,
        total_cost_cents = EXCLUDED.total_cost_cents,
        total_tokens = EXCLUDED.total_tokens,
        average_cost_per_token = EXCLUDED.average_cost_per_token,
        average_cost_per_request = EXCLUDED.average_cost_per_request,
        updated_at = NOW();
END;
$$ LANGUAGE plpgsql;

-- Create function to check budget limits
CREATE OR REPLACE FUNCTION check_budget_limits()
RETURNS TABLE(
    user_id TEXT,
    daily_limit_cents INTEGER,
    monthly_limit_cents INTEGER,
    current_daily_cents INTEGER,
    current_monthly_cents INTEGER,
    daily_warning BOOLEAN,
    monthly_warning BOOLEAN
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        uc.user_id,
        uc.daily_budget_cents,
        uc.monthly_budget_cents,
        COALESCE(daily_costs.total_cents, 0) as current_daily_cents,
        COALESCE(monthly_costs.total_cents, 0) as current_monthly_cents,
        COALESCE(daily_costs.total_cents, 0) >= uc.daily_budget_cents * 0.8 as daily_warning,
        COALESCE(monthly_costs.total_cents, 0) >= uc.monthly_budget_cents * 0.9 as monthly_warning
    FROM user_configs uc
    LEFT JOIN (
        SELECT 
            user_id,
            SUM(cost_cents) as total_cents
        FROM api_requests
        WHERE DATE(created_at) = CURRENT_DATE
        GROUP BY user_id
    ) daily_costs ON uc.user_id = daily_costs.user_id
    LEFT JOIN (
        SELECT 
            user_id,
            SUM(cost_cents) as total_cents
        FROM api_requests
        WHERE DATE_TRUNC('month', created_at) = DATE_TRUNC('month', CURRENT_DATE)
        GROUP BY user_id
    ) monthly_costs ON uc.user_id = monthly_costs.user_id;
END;
$$ LANGUAGE plpgsql;

-- Insert sample data for testing
INSERT INTO user_configs (user_id, daily_budget_cents, monthly_budget_cents, preferred_provider)
VALUES 
    ('demo_user', 1000, 30000, 'openai'),
    ('test_user', 500, 15000, 'anthropic')
ON CONFLICT (user_id) DO NOTHING;

-- Create a view for easy access to current usage
CREATE OR REPLACE VIEW current_usage AS
SELECT 
    user_id,
    provider,
    model,
    COUNT(*) as request_count,
    SUM(cost_cents) as total_cost_cents,
    SUM(tokens_used) as total_tokens,
    AVG(response_time_ms) as avg_response_time_ms,
    MAX(created_at) as last_request
FROM api_requests
WHERE created_at >= CURRENT_DATE - INTERVAL '7 days'
GROUP BY user_id, provider, model;

-- Grant necessary permissions (adjust based on your Supabase setup)
-- GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
-- GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO authenticated;

COMMENT ON TABLE api_requests IS 'Log of all API requests for analytics and monitoring';
COMMENT ON TABLE user_configs IS 'User-specific configuration including budget limits and preferences';
COMMENT ON TABLE cost_analytics IS 'Daily aggregated cost analytics for reporting';
COMMENT ON TABLE safety_violations IS 'Log of safety violations and content filtering events';
COMMENT ON TABLE budget_alerts IS 'Budget limit warnings and alerts for users';
COMMENT ON TABLE provider_performance IS 'Performance metrics for AI providers';
COMMENT ON TABLE cache_statistics IS 'Cache performance and usage statistics';

echo "Database schema created successfully!"
echo "You can now run the application with: npm run start:dev"
