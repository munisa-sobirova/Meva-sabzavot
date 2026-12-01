@echo off
chcp 65001 >nul
cd /d "%~dp0"

if not exist "server\AgroBazaServer.exe" (
    echo Server kompilyatsiya qilinmoqda...
    "C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:exe /out:"server\AgroBazaServer.exe" /r:System.Web.Extensions.dll "server\Models.cs" "server\Database.cs" "server\Handlers.cs" "server\Program.cs"
    if errorlevel 1 (
        echo Kompilyatsiyada xatolik yuz berdi!
        pause
        exit /b 1
    )
)

echo AgroBaza serveri ishga tushirilmoqda...
start "" "http://localhost:8080/"
"server\AgroBazaServer.exe" 8080
