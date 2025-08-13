# Gateway Usage Examples

This document provides comprehensive examples of how to use the AI API Cost Governor Gateway.

## 🔑 Authentication

The gateway supports two authentication methods:

### 1. API Key Authentication
```bash
curl -H "Authorization: ApiKey YOUR_API_SECRET_KEY" \
  http://localhost:3000/v1/models
```

### 2. JWT Bearer Token
```bash
curl -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  http://localhost:3000/v1/models
```

## 📝 Chat Completions

### Basic Chat Completion
```bash
curl -X POST http://localhost:3000/v1/chat/completions \
  -H "Authorization: ApiKey YOUR_API_SECRET_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "gpt-3.5-turbo",
    "messages": [
      {"role": "system", "content": "You are a helpful assistant."},
      {"role": "user", "content": "Explain quantum computing in simple terms"}
    ],
    "max_tokens": 150,
    "temperature": 0.7
  }'
```

### Chat Completion with Multiple Choices
```bash
curl -X POST http://localhost:3000/v1/chat/completions \
  -H "Authorization: ApiKey YOUR_API_SECRET_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "gpt-4",
    "messages": [
      {"role": "user", "content": "Write a short poem about AI"}
    ],
    "n": 3,
    "temperature": 0.9,
    "max_tokens": 100
  }'
```

### Streaming Chat Completion
```bash
curl -X POST http://localhost:3000/v1/chat/completions \
  -H "Authorization: ApiKey YOUR_API_SECRET_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "gpt-3.5-turbo",
    "messages": [
      {"role": "user", "content": "Write a story about a robot"}
    ],
    "stream": true,
    "max_tokens": 200
  }'
```

## 📝 Text Completions

### Basic Text Completion
```bash
curl -X POST http://localhost:3000/v1/completions \
  -H "Authorization: ApiKey YOUR_API_SECRET_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "gpt-3.5-turbo",
    "prompt": "The future of artificial intelligence is",
    "max_tokens": 50,
    "temperature": 0.8
  }'
```

### Text Completion with Stop Sequences
```bash
curl -X POST http://localhost:3000/v1/completions \
  -H "Authorization: ApiKey YOUR_API_SECRET_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "gpt-3.5-turbo",
    "prompt": "Write a function to calculate fibonacci numbers:",
    "max_tokens": 100,
    "stop": ["\n\n", "```"],
    "temperature": 0.3
  }'
```

## 🔍 Embeddings

### Text Embedding
```bash
curl -X POST http://localhost:3000/v1/embeddings \
  -H "Authorization: ApiKey YOUR_API_SECRET_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "text-embedding-ada-002",
    "input": "This is a sample text for embedding"
  }'
```

### Multiple Text Embeddings
```bash
curl -X POST http://localhost:3000/v1/embeddings \
  -H "Authorization: ApiKey YOUR_API_SECRET_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "text-embedding-ada-002",
    "input": [
      "First text for embedding",
      "Second text for embedding",
      "Third text for embedding"
    ]
  }'
```

## 📋 Models

### List Available Models
```bash
curl -H "Authorization: ApiKey YOUR_API_SECRET_KEY" \
  http://localhost:3000/v1/models
```

### Get Specific Model Information
```bash
curl -H "Authorization: ApiKey YOUR_API_SECRET_KEY" \
  http://localhost:3000/v1/models/gpt-3.5-turbo
```

## 🏥 Health Checks

### Gateway Health
```bash
curl http://localhost:3000/v1/health
```

### Application Health
```bash
curl http://localhost:3000/api/health
```

## 🐍 Python Examples

### Using requests library
```python
import requests
import json

# Configuration
API_BASE = "http://localhost:3000"
API_KEY = "YOUR_API_SECRET_KEY"

headers = {
    "Authorization": f"ApiKey {API_KEY}",
    "Content-Type": "application/json"
}

# Chat completion
def chat_completion(prompt, model="gpt-3.5-turbo"):
    data = {
        "model": model,
        "messages": [
            {"role": "user", "content": prompt}
        ],
        "max_tokens": 150,
        "temperature": 0.7
    }
    
    response = requests.post(
        f"{API_BASE}/v1/chat/completions",
        headers=headers,
        json=data
    )
    
    return response.json()

# Usage
response = chat_completion("Explain machine learning")
print(response['choices'][0]['message']['content'])
```

### Using openai library (compatible)
```python
import openai

# Configure to use our gateway
openai.api_base = "http://localhost:3000/v1"
openai.api_key = "YOUR_API_SECRET_KEY"

# Chat completion
response = openai.ChatCompletion.create(
    model="gpt-3.5-turbo",
    messages=[
        {"role": "user", "content": "What is artificial intelligence?"}
    ],
    max_tokens=100,
    temperature=0.7
)

print(response.choices[0].message.content)
```

## 🔧 JavaScript/Node.js Examples

### Using fetch
```javascript
const API_BASE = 'http://localhost:3000';
const API_KEY = 'YOUR_API_SECRET_KEY';

async function chatCompletion(prompt, model = 'gpt-3.5-turbo') {
  const response = await fetch(`${API_BASE}/v1/chat/completions`, {
    method: 'POST',
    headers: {
      'Authorization': `ApiKey ${API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: 'user', content: prompt }
      ],
      max_tokens: 150,
      temperature: 0.7,
    }),
  });

  return response.json();
}

// Usage
chatCompletion('Explain blockchain technology')
  .then(response => {
    console.log(response.choices[0].message.content);
  })
  .catch(error => {
    console.error('Error:', error);
  });
```

### Using axios
```javascript
const axios = require('axios');

const API_BASE = 'http://localhost:3000';
const API_KEY = 'YOUR_API_SECRET_KEY';

const api = axios.create({
  baseURL: API_BASE,
  headers: {
    'Authorization': `ApiKey ${API_KEY}`,
    'Content-Type': 'application/json',
  },
});

async function getModels() {
  try {
    const response = await api.get('/v1/models');
    console.log('Available models:', response.data);
  } catch (error) {
    console.error('Error fetching models:', error.response?.data || error.message);
  }
}

getModels();
```

## 📊 Response Examples

### Successful Chat Completion Response
```json
{
  "id": "chatcmpl-123",
  "object": "chat.completion",
  "created": 1677652288,
  "model": "gpt-3.5-turbo",
  "choices": [
    {
      "index": 0,
      "message": {
        "role": "assistant",
        "content": "Quantum computing is a type of computation that harnesses the collective properties of quantum states to perform calculations."
      },
      "finish_reason": "stop"
    }
  ],
  "usage": {
    "prompt_tokens": 20,
    "completion_tokens": 25,
    "total_tokens": 45
  }
}
```

### Error Response
```json
{
  "error": {
    "message": "Invalid authentication token",
    "type": "authentication_error",
    "param": null,
    "code": 401
  },
  "request_id": "req_123"
}
```

## ⚠️ Error Handling

### Common HTTP Status Codes
- `200` - Success
- `400` - Bad Request (invalid parameters)
- `401` - Unauthorized (invalid API key)
- `429` - Too Many Requests (rate limit exceeded)
- `500` - Internal Server Error

### Rate Limiting
The gateway implements rate limiting to prevent abuse:
- Default: 100 requests per minute per API key
- Configurable via environment variables

### Budget Limits
- Daily budget limits are enforced per user
- Monthly budget limits are enforced per user
- Requests exceeding limits are rejected

## 🔒 Security Features

### Content Filtering
- Automatic filtering of potentially harmful content
- Configurable blocked keywords
- Request logging for audit purposes

### Kill Switch
- Emergency stop for all requests
- Activated via environment variable or admin endpoint
- Useful for responding to security incidents

### Shadow Mode
- Log-only mode for testing
- Requests are processed but not sent to AI providers
- Useful for debugging and development

## 📈 Monitoring

### Response Headers
The gateway adds useful headers to responses:
- `X-Response-Time` - Response time in milliseconds
- `X-Provider` - AI provider used for the request
- `X-Model` - AI model used for the request
- `X-Cost` - Estimated cost in cents

### Logging
All requests and responses are logged with:
- Request ID
- User ID
- Provider used
- Model used
- Token usage
- Cost information
- Response time

## 🚀 Performance Tips

1. **Use appropriate models**: Choose GPT-3.5-turbo for simple tasks, GPT-4 for complex reasoning
2. **Set reasonable max_tokens**: Don't request more tokens than you need
3. **Use streaming**: For long responses, enable streaming to get content faster
4. **Cache responses**: Implement client-side caching for repeated requests
5. **Batch requests**: When possible, combine multiple requests into one

## 🔧 Configuration

### Environment Variables
```bash
# API Configuration
API_SECRET_KEY=your_secret_key_here
JWT_SECRET=your_jwt_secret_here

# Rate Limiting
RATE_LIMIT_TTL=60
RATE_LIMIT_LIMIT=100

# Budget Limits
DEFAULT_BUDGET_DAILY=1000
DEFAULT_BUDGET_MONTHLY=30000

# Safety Features
ENABLE_KILL_SWITCH=false
ENABLE_SHADOW_MODE=false
BLOCKED_KEYWORDS=hack,exploit,malware
```

## 📚 Additional Resources

- **Swagger Documentation**: http://localhost:3000/docs
- **Health Check**: http://localhost:3000/api/health
- **Gateway Health**: http://localhost:3000/v1/health
- **Project README**: README.md
- **Development Guide**: DEVELOPMENT.md
