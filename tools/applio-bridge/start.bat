@echo off
REM tdr-sniper Applio bridge launcher.
REM Usage:
REM   start.bat                       (uses APPLIO_PATH env var, defaults to C:\Applio)
REM   start.bat C:\path\to\Applio     (overrides Applio install root)

setlocal
set "SCRIPT_DIR=%~dp0"
cd /d "%SCRIPT_DIR%"

if not exist ".venv\Scripts\python.exe" (
  echo [bridge] creating venv...
  python -m venv .venv || goto :err
  call .venv\Scripts\activate.bat
  python -m pip install --upgrade pip
  pip install -r requirements.txt || goto :err
) else (
  call .venv\Scripts\activate.bat
)

if "%~1"=="" (
  python server.py
) else (
  python server.py --applio "%~1"
)
goto :eof

:err
echo [bridge] setup failed.
exit /b 1
