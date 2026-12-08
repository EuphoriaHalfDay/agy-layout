@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
set "LOG=%~dp0install-log.txt"
echo ===== %date% %time% ===== > "%LOG%"
echo [where powershell] >> "%LOG%"
where powershell >> "%LOG%" 2>&1
echo [where node] >> "%LOG%"
where node >> "%LOG%" 2>&1
echo [run install.ps1] >> "%LOG%"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0install.ps1" >> "%LOG%" 2>&1
set "CODE=%ERRORLEVEL%"
echo ExitCode=%CODE% >> "%LOG%"
echo.
echo ---------- install-log.txt ----------
type "%LOG%"
echo ------------------------------------
echo ExitCode=%CODE%
echo.
pause
