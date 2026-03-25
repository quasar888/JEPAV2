@echo off
setlocal enabledelayedexpansion

echo Checking for npm...

:: Try to find npm
set NPM_FOUND=0
for /f "delims=" %%i in ('where npm 2^>nul') do (
    set NPM_FOUND=1
    echo Found npm at: %%i
    break
)

:: If not found, check common paths
if !NPM_FOUND! equ 0 (
    echo npm not in PATH, checking common locations...
    if exist "C:\Program Files\nodejs\npm.cmd" (
        echo Found npm at C:\Program Files\nodejs\npm.cmd
        set NPM_CMD="C:\Program Files\nodejs\npm.cmd"
        set NPM_FOUND=1
    ) else if exist "%AppData%\npm\npm.cmd" (
        echo Found npm at %AppData%\npm\npm.cmd
        set NPM_CMD="%AppData%\npm\npm.cmd"
        set NPM_FOUND=1
    )
)

if !NPM_FOUND! equ 0 (
    echo ERROR: npm not found. Please install Node.js.
    pause
    exit /b 1
)

:: Use npm
echo npm version:
%NPM_CMD% --version

:: Your npm commands here
%NPM_CMD% install

pause