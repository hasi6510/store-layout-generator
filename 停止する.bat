@echo off
pm2 stop store-layout >nul 2>&1
echo サーバーを停止しました。
timeout /t 2 /nobreak >nul
