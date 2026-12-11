:: SPDX-License-Identifier: GPL-3.0-or-later
:: Copyright (C) 2026 Mr-Aurevo-X

@echo off
REM Builds dist\Launch-Hub-Utilitaires.exe and dist\Launch-Hub-Utilitaires.zip with scripts\build.ps1
REM (own .venv, PyInstaller onefile, UAC admin). "Build.cmd setup" also builds
REM dist\Hub-Utilitaires-Setup-<version>.exe (needs Inno Setup 6).
cd /d "%~dp0"
if /i "%~1"=="setup" (
  powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\build.ps1" -Setup
) else (
  powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\build.ps1"
)
if errorlevel 1 (
  echo Build failed.
  exit /b 1
)
