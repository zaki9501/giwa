#!/bin/bash

# GIWA ETH Bridge Startup Script

echo "🌉 Starting GIWA ETH Bridge..."

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js 18+ first."
    exit 1
fi

# Check if pnpm is installed
if ! command -v pnpm &> /dev/null; then
    echo "❌ pnpm is not installed. Please install pnpm first."
    exit 1
fi

# Install dependencies if needed
if [ ! -d "node_modules" ]; then
    echo "📦 Installing dependencies..."
    pnpm install
fi

if [ ! -d "backend/node_modules" ]; then
    echo "📦 Installing backend dependencies..."
    cd backend && pnpm install && cd ..
fi

# Create .env file if it doesn't exist
if [ ! -f "backend/.env" ]; then
    echo "⚙️  Creating environment file..."
    cp backend/env.example backend/.env
    echo "📝 Please edit backend/.env with your configuration"
fi

# Start the application
echo "🚀 Starting GIWA ETH Bridge..."
echo "📱 Frontend: http://localhost:3000"
echo "🔧 Backend API: http://localhost:3000/api"
echo ""
echo "Press Ctrl+C to stop the server"
echo ""

cd backend && pnpm start
