@echo off
setlocal
cd /d "%~dp0"
title EstateLink
set PORT=5000
set MONGODB_URI=mongodb://127.0.0.1:27017/estatelink

echo ============================================================
echo   EstateLink - starting...
echo ============================================================
echo.

rem ---------- 1. Node.js check ----------
where node >nul 2>nul
if errorlevel 1 (
  echo [STOP] Node.js was not found on this laptop.
  echo        Install Node.js LTS first - see SETUP-GUIDE-WINDOWS.md
  echo        Then double-click this file again.
  pause
  exit /b 1
)
for /f "delims=" %%V in ('node -v') do set NODEVER=%%V
echo Node.js found: %NODEVER%
node -e "const [a,b]=process.versions.node.split('.').map(Number); process.exit(a>20||(a===20&&b>=19)?0:1)"
if errorlevel 1 (
  echo [STOP] Node.js %NODEVER% is too old. EstateLink needs Node 20.19 or newer.
  echo        Install the current Node.js LTS - see SETUP-GUIDE-WINDOWS.md
  pause
  exit /b 1
)
where npm >nul 2>nul
if errorlevel 1 (
  echo [STOP] npm was not found. Reinstall Node.js LTS, then run this file again.
  pause
  exit /b 1
)

rem ---------- 2. Free disk space check (warning only) ----------
for /f "delims=" %%F in ('powershell -NoProfile -Command "[math]::Round((Get-PSDrive -Name $env:SystemDrive.TrimEnd(':')).Free/1GB,1)" 2^>nul') do set FREEGb=%%F
if defined FREEGb echo Free space on system drive: %FREEGb% GB ^(keep about 10 GB free for safety^)

rem ---------- 3. MongoDB check ----------
sc query MongoDB >nul 2>nul
if errorlevel 1 (
  echo [WARNING] MongoDB Windows service was not found.
  echo           EstateLink needs MongoDB Community installed on this laptop.
  echo           See SETUP-GUIDE-WINDOWS.md. Trying to start anyway...
) else (
  sc query MongoDB | find "RUNNING" >nul
  if errorlevel 1 (
    echo MongoDB service is installed but not running. Trying to start it...
    net start MongoDB >nul 2>nul
    if errorlevel 1 echo [WARNING] Could not start MongoDB automatically. If startup fails, start the MongoDB service from Windows Services.
  ) else (
    echo MongoDB service is running.
  )
)

rem ---------- 4. Port check ----------
netstat -ano | findstr ":%PORT% " | findstr "LISTENING" >nul
if not errorlevel 1 (
  curl.exe -s http://localhost:%PORT%/api/health >nul 2>nul
  if not errorlevel 1 (
    echo EstateLink is already running at http://localhost:%PORT%
    start "" http://localhost:%PORT%
    pause
    exit /b 0
  )
  echo [STOP] Port %PORT% is already used by another program.
  echo        Close that program, or ask Cortana to change the port.
  pause
  exit /b 1
)

rem ---------- 5. Install packages (first run only) ----------
if not exist node_modules\express (
  echo First run: installing packages. Internet is needed only for this step.
  call npm install
  if errorlevel 1 ( echo [STOP] Package install failed. Check internet and run again. & pause & exit /b 1 )
)
if not exist node_modules\@reduxjs\toolkit (
  echo Updating packages...
  call npm install
  if errorlevel 1 ( echo [STOP] Package install failed. Check internet and run again. & pause & exit /b 1 )
)

rem ---------- 6. Build website if missing or source is newer ----------
set NEEDBUILD=0
if not exist client\dist\index.html set NEEDBUILD=1
if "%NEEDBUILD%"=="0" (
  powershell -NoProfile -Command "$dist=(Get-Item 'client\dist\index.html').LastWriteTime; $src=(Get-ChildItem 'client\src' -Recurse -File | Sort-Object LastWriteTime -Descending | Select-Object -First 1).LastWriteTime; if ($src -gt $dist) { exit 1 } else { exit 0 }"
  if errorlevel 1 set NEEDBUILD=1
)
if "%NEEDBUILD%"=="1" (
  echo Building the EstateLink website...
  call npm run build
  if errorlevel 1 ( echo [STOP] Build failed. & pause & exit /b 1 )
)

rem ---------- 7. Start server (seeds demo data once, only if database is empty) ----------
echo Starting EstateLink server...
start "EstateLink Server - keep this window open" /min cmd /c "set PORT=%PORT%&& set MONGODB_URI=%MONGODB_URI%&& node server\src\index.js"

set /a TRIES=0
:waitloop
set /a TRIES+=1
curl.exe -s http://localhost:%PORT%/api/health >nul 2>nul
if not errorlevel 1 goto ready
if %TRIES% GEQ 60 goto failed
timeout /t 1 /nobreak >nul
goto waitloop

:failed
echo.
echo [STOP] EstateLink did not start within 60 seconds.
echo        Open the "EstateLink Server" window to see the error.
echo        Common causes: MongoDB not installed/running, or port %PORT% busy.
pause
exit /b 1

:ready
echo.
echo ============================================================
echo   EstateLink is ready:  http://localhost:%PORT%
for /f "delims=" %%I in ('powershell -NoProfile -Command "Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.IPAddress -notlike '127.*' -and $_.IPAddress -notlike '169.254.*' } | Select-Object -ExpandProperty IPAddress" 2^>nul') do (
  echo   Phone ^(same Wi-Fi / hotspot^):  http://%%I:%PORT%
)
echo ============================================================
echo Demo accounts are listed in README.md
echo Keep the "EstateLink Server" window open during the demo.
echo If Windows Firewall asks, allow Node.js on Private networks.
start "" http://localhost:%PORT%
pause
