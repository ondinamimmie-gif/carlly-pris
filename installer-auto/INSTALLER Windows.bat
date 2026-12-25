@echo off
title Carlly Auto : installation
color 0D
echo.
echo   =========================================
echo        CARLLY AUTO   ^|   installation
echo   =========================================
echo.
set "SRC=%~dp0Carlly-Auto"
set "DEST=%APPDATA%\Adobe\CEP\extensions\Carlly-Auto"
if not exist "%SRC%\CSXS\manifest.xml" (
  echo   ERREUR : extrais d'abord le ZIP en entier ^(clic droit ^> Extraire tout^),
  echo   puis relance ce fichier depuis le dossier extrait.
  echo.
  pause
  exit /b 1
)
tasklist /FI "IMAGENAME eq AfterFX.exe" /NH 2>nul | find /I "AfterFX.exe" >nul
if not errorlevel 1 (
  echo   After Effects est ouvert : ferme-le, puis relance ce fichier.
  echo.
  pause
  exit /b 1
)
echo   [1/3] Autorisation des extensions dans After Effects...
for %%v in (9 10 11 12 13 14 15 16) do reg add "HKCU\Software\Adobe\CSXS.%%v" /v PlayerDebugMode /t REG_SZ /d 1 /f >nul
echo   [2/3] Copie de l'extension...
if exist "%DEST%" rmdir /s /q "%DEST%"
mkdir "%DEST%" >nul 2>&1
xcopy "%SRC%" "%DEST%" /E /I /Y /Q >nul
if not exist "%DEST%\CSXS\manifest.xml" (
  echo   ERREUR : la copie a echoue.
  pause
  exit /b 1
)
echo   [3/3] Termine.
echo.
echo   Ouvre After Effects puis : Fenetre ^> Extensions ^> Carlly Auto
echo   (dans les versions recentes : Fenetre ^> Extensions (Legacy) ^> Carlly Auto)
echo.
pause
