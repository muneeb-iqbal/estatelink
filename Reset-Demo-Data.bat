@echo off
setlocal
cd /d "%~dp0"
title EstateLink - Reset demo data
set MONGODB_URI=mongodb://127.0.0.1:27017/estatelink

echo This DELETES all current EstateLink users and listings on this laptop
echo (including uploaded photos) and restores the original demo data:
echo 3 demo accounts and 14 seeded listings.
echo.
set /p CONFIRM=Type RESET to continue, or close this window to cancel: 
if /I not "%CONFIRM%"=="RESET" (
  echo Cancelled. Nothing was changed.
  pause
  exit /b 0
)

where node >nul 2>nul
if errorlevel 1 (
  echo [STOP] Node.js was not found. Install Node.js LTS first - see SETUP-GUIDE-WINDOWS.md
  pause
  exit /b 1
)
sc query MongoDB >nul 2>nul
if errorlevel 1 (
  echo [WARNING] MongoDB service not found. The reset will fail if MongoDB is not running.
)

echo Resetting demo data...
node server\src\seed-cli.js --reset
if errorlevel 1 (
  echo [STOP] Reset failed. Is MongoDB installed and running?
) else (
  echo Done. Start EstateLink with Start-EstateLink.bat
)
pause
