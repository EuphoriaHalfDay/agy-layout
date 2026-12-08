@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
set "LOG=%~dp0uninstall-log.txt"
echo ===== %date% %time% ===== > "%LOG%"
echo [where node] >> "%LOG%"
where node >> "%LOG%" 2>&1
echo [run uninstall.ps1] >> "%LOG%"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0uninstall.ps1" >> "%LOG%" 2>&1
set "CODE=%ERRORLEVEL%"
echo ExitCode=%CODE% >> "%LOG%"
echo.
echo ---------- uninstall-log.txt ----------
type "%LOG%"
echo ------------------------------------
echo ExitCode=%CODE%
echo.
pause
