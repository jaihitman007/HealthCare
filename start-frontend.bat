@echo off
set "PATH=%PATH%;C:\Users\aadim\nodejs;C:\Users\aadim\redis;C:\Users\aadim\pgsql\bin"
cd /d "%~dp0frontend"
echo [PulseCare] Starting Frontend Dev Server on http://localhost:5173...
npm run dev
pause
