@echo off
title Carlly - Pris : desinstallation
set "DEST=%APPDATA%\Adobe\CEP\extensions\Carlly-Pris"
if exist "%DEST%" (rmdir /s /q "%DEST%" & echo   Carlly - Pris a ete desinstallee.) else (echo   Carlly - Pris n'est pas installee.)
echo.
pause
