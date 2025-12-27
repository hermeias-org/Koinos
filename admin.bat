@echo off
REM Admin Panel Launcher for Koinos

echo ========================================
echo   Koinos - Admin Panel
echo ========================================
echo.

REM Check if server is running
echo Checking if server is running...
curl -s http://localhost:5000/api/products >nul 2>nul
if %ERRORLEVEL% NEQ 0 (
    echo.
    echo ⚠️  Server is not running!
    echo.
    echo Starting server...
    start "Koinos Server" cmd /k "cd server && npm start"
    echo.
    echo Waiting for server to start...
    timeout /t 5 /nobreak >nul
)

echo.
echo ✅ Server is running!
echo.
echo Opening Admin Panel in browser...
echo.
echo Admin Panel URL: http://localhost:3000/admin
echo.
echo NOTE: You must be logged in as an admin user to access the panel.
echo.

REM Open browser
start http://localhost:3000/admin

echo.
echo ========================================
echo   Admin Panel should open in browser
echo ========================================
echo.
echo If the browser doesn't open, manually navigate to:
echo http://localhost:3000/admin
echo.
echo Press any key to exit...
pause >nul

