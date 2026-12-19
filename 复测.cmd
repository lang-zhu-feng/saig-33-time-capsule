@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"
if not defined NODE_EXE set "NODE_EXE=node.exe"
"%NODE_EXE%" test09.cjs
exit /b %errorlevel%
