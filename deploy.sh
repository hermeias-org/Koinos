#!/bin/bash

# One-click deployment script for Koinos

echo "🚀 Starting deployment..."

# Check if Docker is installed
if command -v docker &> /dev/null; then
    echo "✅ Docker found"
    
    # Check if docker-compose is available
    if command -v docker-compose &> /dev/null || docker compose version &> /dev/null; then
        echo "📦 Building and starting containers..."
        
        # Build and start
        if docker compose version &> /dev/null; then
            docker compose up -d --build
        else
            docker-compose up -d --build
        fi
        
        echo "✅ Deployment complete!"
        echo "🌐 Application available at: http://localhost:5000"
        echo ""
        echo "To view logs: docker compose logs -f"
        echo "To stop: docker compose down"
    else
        echo "❌ docker-compose not found. Installing dependencies manually..."
        echo "Run: npm run install-all && npm run dev"
    fi
else
    echo "⚠️  Docker not found. Using npm instead..."
    
    # Install dependencies
    echo "📦 Installing dependencies..."
    npm run install-all
    
    # Build frontend
    echo "🏗️  Building frontend..."
    cd client && npm run build && cd ..
    
    # Start server
    echo "🚀 Starting server..."
    echo "Application will be available at: http://localhost:5000"
    cd server && npm start
fi

