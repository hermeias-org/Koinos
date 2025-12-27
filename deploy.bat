@echo off
REM One-click deployment script for Windows

echo 🚀 Starting deployment...

REM Check if Docker is installed
where docker >nul 2>nul
if %ERRORLEVEL% EQU 0 (
    echo ✅ Docker found
    
    REM Check if docker-compose is available
    docker compose version >nul 2>nul
    if %ERRORLEVEL% EQU 0 (
        echo 📦 Building and starting containers...
        docker compose up -d --build
        echo ✅ Deployment complete!
        echo 🌐 Application available at: http://localhost:5000
        echo.
        echo To view logs: docker compose logs -f
        echo To stop: docker compose down
        goto :end
    )
    
    docker-compose version >nul 2>nul
    if %ERRORLEVEL% EQU 0 (
        echo 📦 Building and starting containers...
        docker-compose up -d --build
        echo ✅ Deployment complete!
        echo 🌐 Application available at: http://localhost:5000
        goto :end
    )
)

echo ⚠️  Docker not found. Using npm instead...
echo 📦 Installing dependencies...
call npm run install-all

echo 🏗️  Building frontend...
cd client
call npm run build
cd ..

echo 🚀 Starting server...
echo Application will be available at: http://localhost:5000
cd server
call npm start

:end
pause

