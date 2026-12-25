@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js is not installed. Get the LTS version from https://nodejs.org then run this again. & pause & exit /b 1)
if not exist node_modules (
  echo Installing dependencies, first run only...
  call npm ci || (echo Installation failed. & pause & exit /b 1)
)
echo Building...
call npm run build || (echo Build failed. & pause & exit /b 1)
echo.
echo NUTRIX AI is starting at http://localhost:3001  (close this window to stop it)
start "" /b cmd /c "timeout /t 3 >nul & start http://localhost:3001"
call npm start
pause
