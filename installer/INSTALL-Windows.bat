@echo off
title Carlly Auto
set "SRC=%~dp0CarllyAuto"
set "DEST=%APPDATA%\Adobe\CEP\extensions\CarllyAuto"
if not exist "%SRC%\CSXS\manifest.xml" (
  echo.
  echo   Extrais d'abord le ZIP en entier : clic droit, Extraire tout.
  echo   Puis relance ce fichier depuis le dossier extrait.
  echo.
  pause
  exit /b 1
)
for %%v in (9 10 11 12 13) do reg add "HKCU\Software\Adobe\CSXS.%%v" /v PlayerDebugMode /t REG_SZ /d 1 /f >nul
if exist "%DEST%" rmdir /s /q "%DEST%"
xcopy "%SRC%" "%DEST%" /E /I /Y /Q >nul
if not exist "%DEST%\CSXS\manifest.xml" (
  echo   La copie a echoue. Ferme After Effects puis relance ce fichier.
  pause
  exit /b 1
)
echo.
echo   C'est installe.
echo   Relance After Effects, puis : Fenetre, Extensions, Carlly Auto
echo.
pause
