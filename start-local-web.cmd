@echo off
setlocal
set "ROOT=%~dp0"
set "NODE_DIR=%ROOT%..\tools\node-v22.23.0-win-x64"
set "PATH=%NODE_DIR%;%PATH%"
set "npm_config_cache=%ROOT%..\.npm-cache"
cd /d "%ROOT%"
cd apps\web
npm.cmd run dev -- --hostname 127.0.0.1 --port 3000 > "%ROOT%..\sinan-web.log" 2>&1
