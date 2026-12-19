@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"
if not defined NODE_EXE set "NODE_EXE=node.exe"
"%NODE_EXE%" -e "process.exit(Number(process.versions.node.split('.')[0]) >= 24 ? 0 : 1)"
if errorlevel 1 (
  echo 请安装 Node.js 24 并加入 PATH，或设置 NODE_EXE。
  if not defined SAIG_HEADLESS pause
  exit /b 1
)
set "BIND=127.0.0.1"
"%NODE_EXE%" launch.cjs --open
if errorlevel 1 (
  if not defined SAIG_HEADLESS pause
  exit /b 1
)
