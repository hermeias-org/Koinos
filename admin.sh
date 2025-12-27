#!/bin/bash

# Admin Panel Launcher for Koinos

echo "========================================"
echo "  Koinos - Admin Panel"
echo "========================================"
echo ""

# Check if server is running
echo "Checking if server is running..."
if curl -s http://localhost:5000/api/products > /dev/null 2>&1; then
    echo "✅ Server is running!"
else
    echo ""
    echo "⚠️  Server is not running!"
    echo ""
    echo "Starting server..."
    cd server && npm start &
    SERVER_PID=$!
    echo "Server started with PID: $SERVER_PID"
    echo ""
    echo "Waiting for server to start..."
    sleep 5
fi

echo ""
echo "Opening Admin Panel in browser..."
echo ""
echo "Admin Panel URL: http://localhost:3000/admin"
echo ""
echo "NOTE: You must be logged in as an admin user to access the panel."
echo ""

# Open browser (works on Mac and Linux)
if command -v xdg-open > /dev/null; then
    xdg-open http://localhost:3000/admin
elif command -v open > /dev/null; then
    open http://localhost:3000/admin
else
    echo "Please manually open: http://localhost:3000/admin"
fi

echo ""
echo "========================================"
echo "  Admin Panel should open in browser"
echo "========================================"

