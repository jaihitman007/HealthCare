@echo off
echo [PulseCare] Starting PostgreSQL and Redis servers...
start "PostgreSQL Server" /min "C:\Users\aadim\pgsql\bin\postgres.exe" -D "C:\Users\aadim\pgsql_data"
start "Redis Server" /min "C:\Users\aadim\redis\redis-server.exe"
echo [PulseCare] Database & Cache servers launched in background!
pause
