@echo off
REM Installs the ReggyPOS Print Agent to run automatically when Windows starts.
REM Run this once, from the same folder as reggypos-print-agent.exe.

set "AGENT_DIR=%~dp0"
set "AGENT_EXE=%AGENT_DIR%reggypos-print-agent.exe"
set "AGENT_VBS=%AGENT_DIR%run-hidden.vbs"

if not exist "%AGENT_EXE%" (
  echo ERROR: reggypos-print-agent.exe not found in this folder.
  pause
  exit /b 1
)
if not exist "%AGENT_VBS%" (
  echo ERROR: run-hidden.vbs not found in this folder.
  pause
  exit /b 1
)

REM Register in the current user's startup (registry Run key).
REM The VBS launcher runs the agent with NO visible window.
reg add "HKCU\Software\Microsoft\Windows\CurrentVersion\Run" /v "ReggyPOSPrintAgent" /t REG_SZ /d "wscript.exe \"%AGENT_VBS%\"" /f

echo.
echo ReggyPOS Print Agent will now start automatically (hidden) when you log in.
echo Starting it now in the background...
taskkill /IM reggypos-print-agent.exe /F >nul 2>&1
wscript.exe "%AGENT_VBS%"
echo.
echo Done! You can close this window.
pause
