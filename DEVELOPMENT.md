# Development Guide

This guide will help you understand the architecture and get started with development on the AI API Cost Governor project.

## 🏗️ Architecture Overview

The application follows a modular NestJS architecture with clear separation of concerns:

```
src/
├── app.module.ts              # Main application module
├── main.ts                    # Application entry point
├── common/                    # Shared utilities and services
│   ├── database/             # Supabase database integration
│   ├── redis/                # Redis caching service
│   └── logger/               # Winston logging service
├── optimization/              # Cost optimization engine
│   ├── optimization.service.ts    # Main optimization logic
│   ├── token.service.ts          # Token counting and estimation
│   ├── provider.service.ts       # AI provider management
│   ├── cost.service.ts           # Cost calculation and tracking
│   └── caching.service.ts        # Intelligent response caching
├── gateway/                   # API gateway and routing
├── safety/                    # Safety controls and filters
├── analytics/                 # Analytics and monitoring
├── auth/                      # Authentication and authorization
└── health/                    # Health checks and monitoring
```

## 🚀 Getting Started

### 1. Prerequisites

- **Node.js 18+**: Required for modern TypeScript features
- **Docker & Docker Compose**: For Redis and containerized development
- **Supabase Account**: For database and authentication
- **Git**: For version control

### 2. Initial Setup

```bash
# Clone the repository
git clone <repository-url>
cd ai-api-cost-governor

# Run the setup script
./scripts/setup.sh

# Or manually:
npm install
cp env.example .env
docker-compose up -d redis
```

### 3. Environment Configuration

Edit your `.env` file with your actual credentials:

```bash
# Required: Supabase configuration
SUPABASE_URL=your_supabase_url
SUPABASE_ANON_KEY=your_supabase_anon_key
SUPABASE_SERVICE_KEY=your_supabase_service_key

# Required: AI Provider API keys
OPENAI_API_KEY=your_openai_api_key
ANTHROPIC_API_KEY=your_anthropic_api_key

# Required: Security
JWT_SECRET=your_jwt_secret_key_here
API_SECRET_KEY=your_api_secret_key_here

# Optional: Customize defaults
DEFAULT_BUDGET_DAILY=1000      # $10.00 daily limit
DEFAULT_BUDGET_MONTHLY=30000   # $300.00 monthly limit
```

### 4. Database Setup

1. Go to your Supabase dashboard
2. Navigate to the SQL Editor
3. Copy and paste the contents of `scripts/migrate.sql`
4. Run the script to create all tables and functions

### 5. Start Development

```bash
# Start the application in development mode
npm run start:dev

# The application will be available at:
# - API: http://localhost:3000
# - Swagger Docs: http://localhost:3000/docs
# - Health Check: http://localhost:3000/api/health
```

## 🧪 Testing

### Running Tests

```bash
# Unit tests
npm run test

# Watch mode for development
npm run test:watch

# Coverage report
npm run test:cov

# E2E tests
npm run test:e2e
```

### Test Structure

```
test/
├── unit/                      # Unit tests for services
├── integration/               # Integration tests
└── e2e/                      # End-to-end tests
```

## 🔧 Development Workflow

### 1. Feature Development

1. **Create a feature branch**:
   ```bash
   git checkout -b feature/your-feature-name
   ```

2. **Implement your changes** following the established patterns:
   - Use dependency injection for services
   - Implement proper error handling
   - Add comprehensive logging
   - Write unit tests for new functionality

3. **Test your changes**:
   ```bash
   npm run test
   npm run lint
   npm run format
   ```

4. **Commit your changes** using conventional commits:
   ```bash
   git commit -m "feat: add new cost optimization strategy"
   ```

### 2. Code Quality

The project uses several tools to maintain code quality:

- **ESLint**: Code linting and style enforcement
- **Prettier**: Code formatting
- **TypeScript**: Strict type checking
- **Jest**: Testing framework

### 3. Database Changes

When making database changes:

1. **Create a migration script** in `scripts/migrations/`
2. **Update the schema** in `scripts/migrate.sql`
3. **Test the migration** in a development environment
4. **Document the changes** in the migration script

## 📊 Key Components Deep Dive

### Optimization Engine

The core of the application is the optimization engine that decides which AI provider to use for each request:

```typescript
// Example: How the optimization service works
const optimizationService = app.get(OptimizationService);

const request: AIRequest = {
  userId: 'user123',
  endpoint: '/v1/chat/completions',
  model: 'gpt-3.5-turbo',
  prompt: 'Explain quantum computing',
  // ... other properties
};

const selection = await optimizationService.optimizeRequest(request);
console.log(`Selected provider: ${selection.provider.name}`);
console.log(`Estimated cost: $${selection.estimatedCost / 100}`);
```

### Token Service

The token service provides accurate token counting for cost estimation:

```typescript
const tokenService = app.get(TokenService);

const estimation = await tokenService.estimateTokens(
  'Explain quantum computing in simple terms',
  150 // max tokens
);

console.log(`Prompt tokens: ${estimation.promptTokens}`);
console.log(`Completion tokens: ${estimation.completionTokens}`);
console.log(`Total tokens: ${estimation.totalTokens}`);
```

### Provider Service

Manages AI providers and their configurations:

```typescript
const providerService = app.get(ProviderService);

// Get all available providers
const providers = await providerService.getAvailableProviders();

// Get the best provider for a specific model
const bestProvider = await providerService.getBestProviderForModel('gpt-4');

// Update provider priority
await providerService.updateProviderPriority('openai', 1);
```

## 🔍 Debugging

### Logging

The application uses Winston for structured logging:

```typescript
// In any service
this.logger.log('Operation completed successfully', 'SERVICE_NAME', {
  userId: 'user123',
  operation: 'cost_calculation',
  duration: 150
});

this.logger.error('Operation failed', error.stack, 'SERVICE_NAME', {
  userId: 'user123',
  operation: 'cost_calculation'
});
```

### Health Checks

Monitor application health:

```bash
# Overall health
curl http://localhost:3000/api/health

# Specific health indicators
curl http://localhost:3000/api/health/database
curl http://localhost:3000/api/health/redis
```

### Redis Monitoring

```bash
# Connect to Redis CLI
docker exec -it ai-governor-redis redis-cli

# Monitor Redis operations
docker exec -it ai-governor-redis redis-cli monitor

# Check Redis info
docker exec -it ai-governor-redis redis-cli info
```

## 🚀 Performance Optimization

### Caching Strategy

The application implements intelligent caching:

- **Factual content**: 24-hour TTL
- **Code content**: 6-hour TTL  
- **Creative content**: 1-hour TTL
- **Dynamic adjustment** based on response length and temperature

### Database Optimization

- **Indexes** on frequently queried columns
- **Connection pooling** for database connections
- **Batch operations** for analytics updates
- **Materialized views** for complex aggregations

## 🔒 Security Considerations

### API Key Management

- **Rotating keys** with configurable expiration
- **Scoped permissions** for different user roles
- **Rate limiting** per API key
- **Usage tracking** and anomaly detection

### Content Safety

- **Input sanitization** for all user inputs
- **Output filtering** for potentially harmful content
- **Audit logging** for all requests and responses
- **Emergency kill switch** for immediate response to issues

## 📈 Monitoring and Analytics

### Key Metrics

- **Request volume** per minute/hour/day
- **Response times** with percentiles (P50, P95, P99)
- **Cost per request** and token efficiency
- **Cache hit rates** and performance impact
- **Error rates** by provider and endpoint

### Alerting

- **Budget thresholds** (80% daily, 90% monthly)
- **Performance degradation** (response time > 10s)
- **Error rate spikes** (> 5% error rate)
- **Provider downtime** detection

## 🐳 Docker Development

### Development Environment

```bash
# Start all services
docker-compose up -d

# View logs
docker-compose logs -f app

# Execute commands in container
docker-compose exec app npm run test

# Rebuild and restart
docker-compose up -d --build
```

### Production Build

```bash
# Build production image
docker build -t ai-governor:latest .

# Run production container
docker run -d \
  --name ai-governor-prod \
  -p 3000:3000 \
  -e NODE_ENV=production \
  ai-governor:latest
```

## 🤝 Contributing

### Code Review Process

1. **Create a pull request** with a clear description
2. **Ensure all tests pass** and coverage is maintained
3. **Follow the established patterns** and architecture
4. **Add documentation** for new features
5. **Update relevant tests** and examples

### Code Standards

- **TypeScript strict mode** enabled
- **ESLint rules** must pass
- **Prettier formatting** applied
- **Conventional commits** for commit messages
- **Comprehensive error handling** required

## 🆘 Troubleshooting

### Common Issues

1. **Redis connection failed**:
   - Check if Redis container is running: `docker-compose ps`
   - Verify Redis URL in `.env` file
   - Check Redis logs: `docker-compose logs redis`

2. **Database connection failed**:
   - Verify Supabase credentials in `.env`
   - Check if database is accessible from your network
   - Verify database schema is created

3. **Application won't start**:
   - Check Node.js version (requires 18+)
   - Verify all dependencies are installed: `npm install`
   - Check application logs for specific errors

### Getting Help

- **Check the logs**: Application logs are in the `logs/` directory
- **Review health checks**: `/api/health` endpoint for system status
- **Search issues**: Check existing GitHub issues
- **Create new issue**: Provide logs, error messages, and steps to reproduce

## 📚 Additional Resources

- [NestJS Documentation](https://docs.nestjs.com/)
- [Supabase Documentation](https://supabase.com/docs)
- [Redis Documentation](https://redis.io/documentation)
- [TypeScript Handbook](https://www.typescriptlang.org/docs/)

---

**Happy coding! 🚀**

If you have questions or need help, don't hesitate to reach out to the team or create an issue in the repository.
