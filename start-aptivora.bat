@echo off
title Aptivora
cd /d "%~dp0"
set "PY="
if exist "%USERPROFILE%\anaconda3\python.exe" set "PY=%USERPROFILE%\anaconda3\python.exe"
if defined PY set "PATH=%USERPROFILE%\anaconda3;%USERPROFILE%\anaconda3\Library\bin;%PATH%"
if not defined PY set "PY=python"
"%PY%" run_local.py %*
if errorlevel 1 pause
