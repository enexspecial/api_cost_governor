# AI API Cost Governor

An open-source, transparent proxy gateway that intelligently routes AI API requests to minimize costs while maintaining service quality. Built with NestJS and TypeScript, it acts as a middleware layer between client applications and AI service providers (OpenAI, Anthropic, etc.).

## 🚀 Features

### Core Capabilities
- **Intelligent Provider Routing**: Automatically selects the most cost-effective AI provider for each request
- **Token Estimation**: Pre-request token counting using tiktoken for accurate cost prediction
- **Smart Caching**: Intelligent response caching with configurable TTL based on content type
- **Budget Controls**: Per-user and global spending limits with real-time monitoring
- **Safety Controls**: Content filtering, rate limiting, and emergency kill switch
- **Real-time Analytics**: Comprehensive usage metrics and cost tracking

### Cost Optimization Strategies
- **Provider Selection**: Route to cheapest provider based on request type and requirements
- **Model Optimization**: Choose appropriate model size for task complexity
- **Response Caching**: Cache similar requests to avoid redundant API calls
- **Batch Processing**: Combine similar requests when possible
- **Token Optimization**: Automatic prompt truncation and response streaming

### Supported AI Providers
- **OpenAI**: GPT-4, GPT-3.5-turbo, GPT-4-turbo, text-embedding-ada-002
- **Anthropic**: Claude 3 Opus, Claude 3 Sonnet, Claude 3 Haiku
- **Custom Providers**: Extensible architecture for additional AI services

## 🏗️ Architecture

```
Client Apps → API Gateway → AI Providers (OpenAI/Anthropic/etc.)
                ↓
            Cost Optimization Engine
                ↓
            Safety & Control Layer
                ↓
            Supabase (Logging/Config) + Redis (Caching)
                ↓
            React Dashboard (Monitoring)
```

### 🚪 Gateway Service (✅ Implemented)
The gateway is the core component that handles all incoming API requests and routes them through the optimization engine:

- **OpenAI-Compatible API**: Full compatibility with OpenAI's API endpoints
- **Request Validation**: Comprehensive input validation and safety checks
- **Provider Routing**: Intelligent routing to optimal AI providers
- **Response Transformation**: Converts provider responses to OpenAI format
- **Authentication**: JWT and API key support
- **Rate Limiting**: Configurable request throttling
- **Content Filtering**: Safety checks for potentially harmful content
- **Streaming Support**: Real-time response streaming
- **Health Monitoring**: Built-in health checks and metrics

**Available Endpoints:**
- `POST /v1/chat/completions` - Chat completions
- `POST /v1/completions` - Text completions  
- `POST /v1/embeddings` - Text embeddings
- `GET /v1/models` - List available models
- `GET /v1/models/:id` - Get model information
- `GET /v1/health` - Gateway health check

## 🛠️ Technology Stack

### Backend
- **Framework**: NestJS 10+ with TypeScript
- **Database**: Supabase (PostgreSQL)
- **Caching**: Redis 7+
- **Authentication**: JWT + API Keys
- **Validation**: Class-validator, Class-transformer
- **Testing**: Jest, Supertest
- **Documentation**: Swagger/OpenAPI

### Frontend (Coming Soon)
- **Framework**: React 18+ with TypeScript
- **UI Library**: Tailwind CSS + Headless UI
- **Charts**: Recharts
- **State Management**: Zustand
- **Build Tool**: Vite

### Infrastructure
- **Containerization**: Docker + Docker Compose
- **Process Manager**: PM2
- **Monitoring**: Built-in metrics + Prometheus
- **Logging**: Winston + Structured logging

## 📦 Installation

### Prerequisites
- Node.js 18+
- Docker & Docker Compose
- Supabase account
- Redis instance

### Quick Start

1. **Clone the repository**
   ```bash
   git clone https://github.com/yourusername/ai-api-cost-governor
   cd ai-api-cost-governor
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Environment setup**
   ```bash
   cp env.example .env
   # Configure your environment variables
   ```

4. **Start infrastructure**
   ```bash
   docker-compose up -d redis
   ```

5. **Database setup**
   ```bash
   npm run db:migrate
   npm run db:seed
   ```

6. **Start development**
   ```bash
   npm run start:dev
   ```

7. **Access the application**
   - API: http://localhost:3000
   - Swagger Docs: http://localhost:3000/docs
   - Health Check: http://localhost:3000/api/health

8. **Test the gateway**
   ```bash
   # Test basic functionality
   ./scripts/test-gateway.sh
   
   # Or test manually
   curl http://localhost:3000/v1/health
   curl -H "Authorization: ApiKey YOUR_API_KEY" http://localhost:3000/v1/models
   ```

## ⚙️ Configuration

### Environment Variables

```bash
# Application
NODE_ENV=development
PORT=3000
API_PREFIX=api

# Database - Supabase
SUPABASE_URL=your_supabase_url
SUPABASE_ANON_KEY=your_supabase_anon_key
SUPABASE_SERVICE_KEY=your_supabase_service_key

# Redis
REDIS_URL=redis://localhost:6379
REDIS_HOST=localhost
REDIS_PORT=6379

# AI Providers
OPENAI_API_KEY=your_openai_api_key
ANTHROPIC_API_KEY=your_anthropic_api_key

# Security
JWT_SECRET=your_jwt_secret_key_here
API_SECRET_KEY=your_api_secret_key_here

# Features
ENABLE_CACHING=true
ENABLE_ANALYTICS=true
DEFAULT_BUDGET_DAILY=1000
DEFAULT_BUDGET_MONTHLY=30000
```

### Database Schema

The application uses Supabase with the following key tables:

```sql
-- API Requests Log
CREATE TABLE api_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL,
  endpoint TEXT NOT NULL,
  provider TEXT NOT NULL,
  tokens_used INTEGER,
  cost_cents INTEGER,
  response_time_ms INTEGER,
  status_code INTEGER,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- User Configurations
CREATE TABLE user_configs (
  user_id TEXT PRIMARY KEY,
  daily_budget_cents INTEGER DEFAULT 1000,
  monthly_budget_cents INTEGER DEFAULT 30000,
  preferred_provider TEXT DEFAULT 'openai',
  safety_settings JSONB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

## 🚀 Usage

### API Endpoints

#### Gateway Proxy (OpenAI-compatible)
```bash
# Chat completions
POST /v1/chat/completions
POST /v1/completions
POST /v1/embeddings
GET  /v1/models
```

#### Management APIs
```bash
# Usage statistics
GET /api/usage

# Cost analytics
GET /api/costs

# Update configuration
POST /api/config

# Health check
GET /api/health

# Emergency controls
POST /api/admin/kill-switch
```

### Example Request

```bash
curl -X POST http://localhost:3000/v1/chat/completions \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "gpt-3.5-turbo",
    "messages": [
      {"role": "user", "content": "Explain quantum computing in simple terms"}
    ],
    "max_tokens": 150,
    "temperature": 0.7
  }'
```

### Cost Optimization Example

The system automatically:
1. **Estimates tokens** for your request
2. **Selects optimal provider** based on cost and availability
3. **Routes request** to chosen provider
4. **Caches response** for future similar requests
5. **Tracks costs** and provides analytics

## 📊 Monitoring & Analytics

### Key Metrics
- Requests per minute/hour/day
- Average response time
- Cost per request
- Token usage efficiency
- Error rates by provider
- Cache hit rates

### Dashboard Features (Coming Soon)
- Real-time usage monitoring
- Cost breakdown by provider/endpoint
- Budget tracking and alerts
- Configuration management
- Historical analytics
- Performance metrics

## 🔒 Security & Safety

### Features
- **API Key Management**: Rotating keys with scoped permissions
- **Rate Limiting**: Per-user and global rate controls
- **Content Safety**: Input sanitization and output filtering
- **Budget Controls**: Hard spending limits with emergency kill switch
- **Audit Logging**: Comprehensive request/response logging

### Safety Controls
- **Kill Switch**: Emergency stop for all requests
- **Shadow Mode**: Log-only mode for testing
- **Content Filtering**: Basic safety checks and pattern blocking
- **Budget Guardrails**: Automatic spending limits

## 🧪 Testing

```bash
# Unit tests
npm run test

# Watch mode
npm run test:watch

# Coverage
npm run test:cov

# E2E tests
npm run test:e2e
```

## 🚀 Deployment

### Docker Deployment

```bash
# Build and run
docker-compose up -d

# Production build
docker build -t ai-governor .
docker run -p 3000:3000 ai-governor
```

### Production Considerations
- Load balancing for high availability
- Database connection pooling
- Redis clustering for scale
- Monitoring and logging aggregation
- SSL/TLS termination
- Rate limiting and DDoS protection

## 🤝 Contributing

We welcome contributions! Please see our [Contributing Guidelines](CONTRIBUTING.md) for details.

### Development Setup
1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests
5. Submit a pull request

### Code Style
- Prettier + ESLint for code formatting
- Conventional Commits for commit messages
- TypeScript strict mode enabled
- Comprehensive error handling

## 📝 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🆘 Support

- **Documentation**: [https://docs.ai-cost-governor.com](https://docs.ai-cost-governor.com)
- **Issues**: [GitHub Issues](https://github.com/yourusername/ai-api-cost-governor/issues)
- **Discussions**: [GitHub Discussions](https://github.com/yourusername/ai-api-cost-governor/discussions)
- **Email**: support@ai-cost-governor.com

## 🗺️ Roadmap

### Phase 2 Features
- Multi-provider routing with fallbacks
- Semantic request deduplication
- Advanced prompt optimization
- Custom model fine-tuning integration
- Enterprise SSO integration

### Phase 3 Features
- AI-powered optimizations
- Automatic prompt engineering
- Response quality scoring
- Predictive cost modeling
- Advanced analytics and insights

## 🙏 Acknowledgments

- Built with [NestJS](https://nestjs.com/)
- Database powered by [Supabase](https://supabase.com/)
- Caching with [Redis](https://redis.io/)
- Token counting with [tiktoken](https://github.com/openai/tiktoken)

---

**Made with ❤️ by the AI Cost Governor team**

*Helping developers optimize AI costs without compromising quality*
