@echo off
setlocal
set "ROOT=%~dp0"
set "NODE_DIR=%ROOT%..\tools\node-v22.23.0-win-x64"
set "PATH=%NODE_DIR%;%PATH%"
set "npm_config_cache=%ROOT%..\.npm-cache"
set "AUTH_SECRET=local-development-secret-change-before-deploying"
cd /d "%ROOT%apps\web"
npm.cmd run start -- --hostname 127.0.0.1 --port 3000 > "%ROOT%..\sinan-web.log" 2>&1
