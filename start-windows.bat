@echo off
chcp 65001 >nul
cd /d "%~dp0"
node -e "require('node:sqlite')" >nul 2>nul
if errorlevel 1 goto nonode
node --no-warnings server\index.js --open %*
pause
exit /b
:nonode
echo Node.js 22.13 or newer is required. Install the LTS version from https://nodejs.org then open this file again.
pause
exit /b 1
