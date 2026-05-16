@echo off
cd /d "C:\Users\ausbr\Desktop\Claude\Blender Create\design-app"
pm2 describe store-layout | findstr "online" >nul 2>&1
if %errorlevel% == 0 (
    echo サーバーはすでに動いています！
) else (
    echo サーバーを起動します...
    pm2 resurrect >nul 2>&1
    if %errorlevel% neq 0 (
        pm2 start server.js --name "store-layout" >nul 2>&1
    )
    pm2 save >nul 2>&1
    echo 起動しました！
)
timeout /t 1 /nobreak >nul
start "" "http://localhost:3000"
