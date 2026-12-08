@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
set "LOG=%~dp0repair-log.txt"
echo ===== %date% %time% ===== > "%LOG%"
echo [where node] >> "%LOG%"
where node >> "%LOG%" 2>&1
echo [run repair.ps1] >> "%LOG%"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0repair.ps1" >> "%LOG%" 2>&1
set "CODE=%ERRORLEVEL%"
echo ExitCode=%CODE% >> "%LOG%"
echo.
echo ---------- repair-log.txt ----------
type "%LOG%"
echo ------------------------------------
echo ExitCode=%CODE%
echo.
pause
