:: Copyright (c) 2026 Mr-Aurevo-X. All rights reserved.
:: SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
:: Author: Mr-Aurevo-X

@echo off
REM Builds Launch-Hub-Utilitaires.exe with the shared tree script (scripts\Build-PCCommand-Binaries.ps1),
REM then copies it to dist\ for the installer. "Build.cmd setup" also builds dist\Hub-Utilitaires-Setup-<version>.exe
cd /d "%~dp0"
set "TREE_ROOT=%~dp0..\.."
powershell -NoProfile -ExecutionPolicy Bypass -File "%TREE_ROOT%\scripts\Build-PCCommand-Binaries.ps1" -Hub Utilitaires
if errorlevel 1 (
  echo Build failed.
  exit /b 1
)
if not exist "%TREE_ROOT%\_artifacts\hub-ship\Launch-Hub-Utilitaires.exe" (
  echo Build failed: Launch-Hub-Utilitaires.exe missing in _artifacts\hub-ship
  exit /b 1
)
if not exist "dist" mkdir "dist"
copy /Y "%TREE_ROOT%\_artifacts\hub-ship\Launch-Hub-Utilitaires.exe" "dist\Launch-Hub-Utilitaires.exe" >nul
echo OK: dist\Launch-Hub-Utilitaires.exe
REM Optional: "Build.cmd setup" also builds dist\Hub-Utilitaires-Setup-<version>.exe (Inno Setup 6, DevTreeTemplates/installer)
if /i "%~1"=="setup" (
  powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0installer\Build-Installer.ps1"
  if errorlevel 1 exit /b 1
)
