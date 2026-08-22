@echo off
set "PATH=%PATH%;C:\Users\aadim\nodejs;C:\Users\aadim\redis;C:\Users\aadim\pgsql\bin"
cd /d "%~dp0backend"
echo [PulseCare] Starting Backend Server on http://localhost:5000...
npm run dev
pause
