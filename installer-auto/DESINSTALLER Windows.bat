@echo off
title Carlly Auto : desinstallation
set "DEST=%APPDATA%\Adobe\CEP\extensions\Carlly-Auto"
if exist "%DEST%" (rmdir /s /q "%DEST%" & echo   Carlly Auto a ete desinstallee.) else (echo   Carlly Auto n'est pas installee.)
echo.
pause
