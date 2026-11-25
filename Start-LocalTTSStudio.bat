@echo off
setlocal
cd /d "%~dp0"
if not exist "node_modules\vite\bin\vite.js" goto install
if not exist "node_modules\ninada\dist\index.mjs" goto install
goto start

:install
  echo Installing local app packages. This requires internet access the first time.
  call npm install
  if errorlevel 1 (
    echo Package installation failed. Check your internet connection and try again.
    pause
    exit /b 1
  )

:start
call npm run dev -- --open
if errorlevel 1 pause
endlocal
