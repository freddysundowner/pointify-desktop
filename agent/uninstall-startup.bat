@echo off
REM Removes the ReggyPOS Print Agent from Windows startup.
reg delete "HKCU\Software\Microsoft\Windows\CurrentVersion\Run" /v "ReggyPOSPrintAgent" /f
taskkill /IM reggypos-print-agent.exe /F >nul 2>&1
echo ReggyPOS Print Agent stopped and removed from startup.
pause
