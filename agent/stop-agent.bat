@echo off
REM Stops the ReggyPOS Print Agent if it is running in the background.
taskkill /IM reggypos-print-agent.exe /F >nul 2>&1
echo ReggyPOS Print Agent stopped (if it was running).
pause
