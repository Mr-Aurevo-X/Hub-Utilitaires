#Requires -Version 5.1
# SPDX-License-Identifier: GPL-3.0-or-later
# Copyright (C) 2026 Mr-Aurevo-X
<#
.SYNOPSIS
  Build Launch-Hub-Utilitaires.exe, the portable zip and (optionally) the Inno Setup installer.

.DESCRIPTION
  Self-contained: everything happens inside this repository.
    1. Creates .venv (gitignored) from the base Python and installs requirements.txt only,
       so nothing from the global site-packages ends up in the exe.
    2. Stages the git-tracked files of ui/ and backend/ (ignored local data never ships).
    3. Runs PyInstaller (--onedir --noconsole --uac-admin) -> dist\Launch-Hub-Utilitaires\
       The hub runs as administrator, so it is built as a folder (onedir), never as a onefile exe
       that would unpack its code into %TEMP% at each start. The installer puts this folder in
       Program Files, where only administrators can write.
    4. Packs dist\Launch-Hub-Utilitaires.zip (that folder + version.json + legal files).
    5. With -Setup, runs installer\Build-Installer.ps1 -> dist\Hub-Utilitaires-Setup-<version>.exe

.PARAMETER Setup
  Also build the installer (needs Inno Setup 6: winget install JRSoftware.InnoSetup).
.PARAMETER RecreateVenv
  Delete and recreate .venv first.
.PARAMETER Python
  Base Python used to create .venv (default: py -3, then python).
#>
param(
    [switch]$Setup,
    [switch]$RecreateVenv,
    [string]$Python = ""
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$Root = Split-Path -Parent $PSScriptRoot
$OutName = "Launch-Hub-Utilitaires"
$Dist = Join-Path $Root "dist"
$Work = Join-Path $Root "build\pyi"
$ZipExtras = @("version.json", "LICENSE", "NOTICE", "TRADEMARK.md", "THIRD_PARTY_NOTICES.md")

function Invoke-Native {
    param([string]$What, [string]$Exe, [string[]]$Arguments)
    $prev = $ErrorActionPreference
    $ErrorActionPreference = "Continue"
    & $Exe @Arguments 2>&1 | ForEach-Object { "$_" } | Out-Host
    $code = $LASTEXITCODE
    $ErrorActionPreference = $prev
    if ($code -ne 0) { throw "$What failed (exit $code)" }
}

function Resolve-BasePython {
    if ($Python) { return $Python }
    foreach ($candidate in @(@("py", "-3"), @("python"))) {
        $exe = $candidate[0]
        if (-not (Get-Command $exe -ErrorAction SilentlyContinue)) { continue }
        $probe = @($candidate | Select-Object -Skip 1) + @("-c", "import sys; print(sys.executable)")
        $out = & $exe @probe 2>$null
        if ($LASTEXITCODE -eq 0 -and $out) { return "$out".Trim() }
    }
    throw "Python 3 not found (py -3 / python). Install Python 3.11+ from python.org."
}

# ---- 1. virtual environment ------------------------------------------------------
$venv = Join-Path $Root ".venv"
$venvPy = Join-Path $venv "Scripts\python.exe"
if ($RecreateVenv -and (Test-Path -LiteralPath $venv)) { Remove-Item -LiteralPath $venv -Recurse -Force }
if (-not (Test-Path -LiteralPath $venvPy)) {
    $base = Resolve-BasePython
    Write-Host ">> Creating .venv with $base"
    Invoke-Native "venv creation" $base @("-m", "venv", $venv)
}
Write-Host ">> pip install -r requirements.txt"
Invoke-Native "pip install" $venvPy @("-m", "pip", "install", "--disable-pip-version-check", "-q", "-r", (Join-Path $Root "requirements.txt"))

# ---- 2. stage tracked ui/ + backend/ ----------------------------------------------
$stage = Join-Path $Work "stage"
if (Test-Path -LiteralPath $stage) { Remove-Item -LiteralPath $stage -Recurse -Force }
foreach ($sub in @("ui", "backend")) {
    $tracked = @(& git -C $Root ls-files -- $sub)
    if ($LASTEXITCODE -ne 0 -or $tracked.Count -eq 0) { throw "git ls-files found nothing under $sub (build from a git clone)" }
    foreach ($rel in $tracked) {
        $src = Join-Path $Root $rel
        if (-not (Test-Path -LiteralPath $src -PathType Leaf)) { continue }
        $dst = Join-Path $stage $rel
        New-Item -ItemType Directory -Force -Path (Split-Path -Parent $dst) | Out-Null
        Copy-Item -LiteralPath $src -Destination $dst -Force
    }
}

# ---- 3. PyInstaller ---------------------------------------------------------------
New-Item -ItemType Directory -Force -Path $Dist, $Work | Out-Null
# A onefile exe left by an older build must not ship by mistake.
$staleExe = Join-Path $Dist "$OutName.exe"
if (Test-Path -LiteralPath $staleExe) { Remove-Item -LiteralPath $staleExe -Force }

# Windows version resource (Properties > Details of the exe), from version.json.
$appVersion = [string]((Get-Content -Raw -LiteralPath (Join-Path $Root "version.json") | ConvertFrom-Json).suiteVersion)
$appVersion = $appVersion.Trim().TrimStart("v", "V")
if ($appVersion -notmatch '^\d+\.\d+\.\d+$') { throw "version.json suiteVersion must be vX.Y.Z (got '$appVersion')" }
$verTuple = (($appVersion -split '\.') + @("0")) -join ", "
$versionFile = Join-Path $Work "version_info.txt"
$versionInfo = @"
VSVersionInfo(
  ffi=FixedFileInfo(filevers=($verTuple), prodvers=($verTuple), mask=0x3f, flags=0x0, OS=0x40004, fileType=0x1, subtype=0x0, date=(0, 0)),
  kids=[
    StringFileInfo([StringTable('040904B0', [
      StringStruct('CompanyName', 'Mr-Aurevo-X'),
      StringStruct('FileDescription', 'PC Command | Utilities'),
      StringStruct('FileVersion', '$appVersion'),
      StringStruct('InternalName', 'Hub-Utilitaires'),
      StringStruct('LegalCopyright', 'Copyright (C) 2026 Mr-Aurevo-X. GPL-3.0-or-later.'),
      StringStruct('OriginalFilename', '$OutName.exe'),
      StringStruct('ProductName', 'PC Command | Utilities'),
      StringStruct('ProductVersion', '$appVersion')])]),
    VarFileInfo([VarStruct('Translation', [1033, 1200])])
  ]
)
"@
[IO.File]::WriteAllText($versionFile, $versionInfo)
$pyiArgs = @(
    "-m", "PyInstaller",
    "--noconfirm", "--clean",
    "--onedir", "--noconsole", "--uac-admin", "--noupx",
    "--name", $OutName,
    "--paths", $Root,
    "--paths", (Join-Path $Root "backend"),
    "--add-data", ("{0};ui" -f (Join-Path $stage "ui")),
    "--add-data", ("{0};backend" -f (Join-Path $stage "backend")),
    "--add-data", ("{0};." -f (Join-Path $Root "version.json")),
    "--hidden-import", "webview",
    "--hidden-import", "clr",
    "--collect-all", "webview",
    "--icon", (Join-Path $Root "ui\brand-icon.ico"),
    "--version-file", $versionFile,
    "--distpath", $Dist,
    "--workpath", (Join-Path $Work "work"),
    "--specpath", $Work
)
# Build-time packages pulled in by pywebview's hook folder, and heavy machine-learning packages
# a shared interpreter may carry (hundreds of MB): never shipped in the hub.
foreach ($mod in @("PyInstaller", "_pyinstaller_hooks_contrib", "altgraph", "pefile", "ordlookup", "setuptools", "pkg_resources",
        "torch", "torchvision", "torchaudio", "easyocr", "cv2", "opencv", "skimage", "sklearn", "scipy")) {
    $pyiArgs += @("--exclude-module", $mod)
}
$pyiArgs += (Join-Path $Root "host.py")

$prevCfg = $env:PYINSTALLER_CONFIG_DIR
$env:PYINSTALLER_CONFIG_DIR = Join-Path $Work "config"
try {
    Invoke-Native "PyInstaller" $venvPy $pyiArgs
} finally {
    $env:PYINSTALLER_CONFIG_DIR = $prevCfg
}
$appOut = Join-Path $Dist $OutName
$exe = Join-Path $appOut "$OutName.exe"
if (-not (Test-Path -LiteralPath $exe)) { throw "Expected output missing: $exe" }
$appBytes = (Get-ChildItem -LiteralPath $appOut -Recurse -File | Measure-Object -Property Length -Sum).Sum
Write-Host ("OK {0} ({1:N1} MB in the folder)" -f $exe, ($appBytes / 1MB))

# ---- 4. portable zip --------------------------------------------------------------
$zip = Join-Path $Dist "$OutName.zip"
$zipStage = Join-Path $Work "zipstage"
if (Test-Path -LiteralPath $zipStage) { Remove-Item -LiteralPath $zipStage -Recurse -Force }
New-Item -ItemType Directory -Force -Path $zipStage | Out-Null
Copy-Item -Path (Join-Path $appOut "*") -Destination $zipStage -Recurse -Force
foreach ($name in $ZipExtras) {
    $src = Join-Path $Root $name
    if (-not (Test-Path -LiteralPath $src)) { throw "$name missing: it must ship in the zip" }
    Copy-Item -LiteralPath $src -Destination $zipStage -Force
}
if (Test-Path -LiteralPath $zip) { Remove-Item -LiteralPath $zip -Force }
Compress-Archive -Path (Join-Path $zipStage "*") -DestinationPath $zip -CompressionLevel Optimal
Write-Host "OK $zip"

# ---- 5. installer -----------------------------------------------------------------
if ($Setup) {
    & (Join-Path $Root "installer\Build-Installer.ps1")
    if (-not $?) { throw "Installer build failed" }
}

Write-Host ""
foreach ($f in Get-ChildItem -LiteralPath $Dist -File) {
    Write-Host ("SHA256 {0}  {1}" -f (Get-FileHash -LiteralPath $f.FullName -Algorithm SHA256).Hash, $f.Name)
}
