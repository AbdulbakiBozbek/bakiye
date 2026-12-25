@echo off
chcp 65001 >nul
title Bakiye - Kisisel Finans Sunucusu

set "APP_DIR=%USERPROFILE%\.gemini\antigravity\scratch\bakiye"
set "URL=http://localhost:3000"

if not exist "%APP_DIR%\package.json" (
  echo [HATA] Bakiye proje klasoru bulunamadi:
  echo %APP_DIR%
  pause
  exit /b 1
)

for /f "usebackq delims=" %%H in (`hostname`) do set "PC_NAME=%%H"
for /f "usebackq delims=" %%I in (`powershell -NoProfile -Command "[Net.NetworkInformation.NetworkInterface]::GetAllNetworkInterfaces() | Where-Object { $_.OperationalStatus -eq 'Up' -and $_.NetworkInterfaceType -ne 'Loopback' } | ForEach-Object { $_.GetIPProperties().UnicastAddresses } | Where-Object { $_.Address.AddressFamily -eq 'InterNetwork' -and $_.Address.IPAddressToString -notlike '169.254.*' } | Select-Object -First 1 -ExpandProperty Address | ForEach-Object { $_.IPAddressToString }"`) do set "LAN_IP=%%I"

echo ========================================================
echo   Bakiye - Kisisel Finans ve Portfoy Merkezi
echo ========================================================
echo.
echo   Bilgisayar          : %URL%
if defined LAN_IP echo   Telefon ^(IP^)        : http://%LAN_IP%:3000
if defined PC_NAME echo   Telefon ^(Sabit Ad^)  : http://%PC_NAME%.local:3000
echo.

powershell -NoProfile -Command "try { $t = New-Object Net.Sockets.TcpClient('127.0.0.1', 3000); $t.Close(); exit 0 } catch { exit 1 }" >nul 2>&1
if %errorlevel%==0 (
  echo   Bakiye zaten calisiyor, tarayici aciliyor...
  echo ========================================================
  start "" "%URL%"
  timeout /t 6 >nul
  exit /b 0
)

cd /d "%APP_DIR%"
echo   Sunucu baslatiliyor, tarayici otomatik acilacak...
echo   (Kapatmak icin bu pencereyi kapatabilirsiniz.)
echo ========================================================
echo.

start "" /b powershell -NoProfile -WindowStyle Hidden -Command "for($i=0;$i -lt 40;$i++){ try { $t = New-Object Net.Sockets.TcpClient('127.0.0.1',3000); $t.Close(); Start-Process 'http://localhost:3000'; break } catch { Start-Sleep -Milliseconds 300 } }"

call npx.cmd next start -p 3000 -H 0.0.0.0
pause
