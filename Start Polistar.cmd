@echo off
title Polistar
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 goto nonode

if exist node_modules goto build
echo Installing what Polistar needs. This happens once.
call npm install
if errorlevel 1 goto failed

:build
if exist dist goto run
echo Building the app. This happens once.
call npm run build
if errorlevel 1 goto failed

:run
echo Keep this window open while you use Polistar. Close it to stop.
node server/main.ts --open
if errorlevel 1 goto failed
exit /b 0

:nonode
echo Node.js is not installed. Get version 24 or newer from https://nodejs.org
pause
exit /b 1

:failed
echo.
echo Polistar could not start. The message above says why.
pause
exit /b 1
