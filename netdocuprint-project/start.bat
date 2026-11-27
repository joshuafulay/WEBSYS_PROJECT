@echo off
setlocal
cd /d "%~dp0"
title NetDocuPrint
if not exist "node_modules\express" (
  echo Installing NetDocuPrint dependencies...
  call npm install
  if errorlevel 1 (
    echo.
    echo Dependency installation failed. Check your internet connection and Node.js installation.
    pause
    exit /b 1
  )
)
echo.
echo Starting NetDocuPrint...
echo Open http://localhost:3000 in your browser.
echo Keep this window open while using the app.
echo.
call npm start
echo.
echo NetDocuPrint has stopped.
pause
