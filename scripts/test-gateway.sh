#!/bin/bash

# Test script for the AI API Cost Governor Gateway
# This script tests the basic functionality of the gateway

echo "🧪 Testing AI API Cost Governor Gateway"
echo "======================================"

# Check if the application is running
if ! curl -s http://localhost:3000/api/health > /dev/null; then
    echo "❌ Application is not running. Please start it first with: npm run start:dev"
    exit 1
fi

echo "✅ Application is running"

# Test health endpoint
echo "🔍 Testing health endpoint..."
HEALTH_RESPONSE=$(curl -s http://localhost:3000/api/health)
echo "Health response: $HEALTH_RESPONSE"

# Test gateway health endpoint
echo "🔍 Testing gateway health endpoint..."
GATEWAY_HEALTH=$(curl -s http://localhost:3000/v1/health)
echo "Gateway health response: $GATEWAY_HEALTH"

# Test models endpoint (will require authentication)
echo "🔍 Testing models endpoint (should fail without auth)..."
MODELS_RESPONSE=$(curl -s -w "%{http_code}" http://localhost:3000/v1/models)
HTTP_CODE="${MODELS_RESPONSE: -3}"
RESPONSE_BODY="${MODELS_RESPONSE%???}"

if [ "$HTTP_CODE" = "401" ]; then
    echo "✅ Models endpoint correctly requires authentication (401)"
else
    echo "❌ Models endpoint returned unexpected status: $HTTP_CODE"
    echo "Response: $RESPONSE_BODY"
fi

# Test Swagger documentation
echo "🔍 Testing Swagger documentation..."
if curl -s http://localhost:3000/docs > /dev/null; then
    echo "✅ Swagger documentation is accessible"
else
    echo "❌ Swagger documentation is not accessible"
fi

echo ""
echo "🎉 Gateway testing completed!"
echo ""
echo "To test with authentication, you can:"
echo "1. Set your API key in the .env file"
echo "2. Use the API key in requests:"
echo "   curl -H 'Authorization: ApiKey YOUR_API_KEY' http://localhost:3000/v1/models"
echo ""
echo "3. Or use the Swagger UI at: http://localhost:3000/docs"
