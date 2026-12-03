# Installation du moteur Story Roblox sur un PC Windows (à lancer dans PowerShell) :
#   powershell -ExecutionPolicy Bypass -File setup_windows.ps1
# Installe Git, Node.js, Python, ffmpeg (via winget), récupère le moteur depuis GitHub, installe three.js,
# Playwright + Chromium et les outils Python, puis teste la carte graphique.
$ErrorActionPreference = "Stop"
function Refresh-Path { $env:Path = [Environment]::GetEnvironmentVariable("Path", "Machine") + ";" + [Environment]::GetEnvironmentVariable("Path", "User") }

Write-Host "1/5 Logiciels (Git, Node.js, Python, ffmpeg)..." -ForegroundColor Yellow
foreach ($id in @("Git.Git", "OpenJS.NodeJS.LTS", "Python.Python.3.12", "Gyan.FFmpeg")) {
  winget install -e --id $id --accept-source-agreements --accept-package-agreements --silent
}
Refresh-Path

Write-Host "2/5 Moteur (GitHub te demandera de te connecter la première fois)..." -ForegroundColor Yellow
$dest = Join-Path $HOME "moteur"
if (Test-Path $dest) { git -C $dest pull } else { git clone https://github.com/Goekin-57/story-roblox-moteur $dest }

Write-Host "3/5 three.js..." -ForegroundColor Yellow
Push-Location (Join-Path $dest "web"); npm i three@0.187.0 --no-audit --no-fund; Pop-Location

Write-Host "4/5 Outils Python + Chromium..." -ForegroundColor Yellow
python -m pip install --upgrade pip
python -m pip install playwright faster-whisper soundfile scipy numpy pillow
python -m playwright install chromium

Write-Host "5/5 Test de la carte graphique..." -ForegroundColor Yellow
Push-Location (Join-Path $dest "exemples\demo_v3"); python ..\..\tools\render.py gpu; Pop-Location
Write-Host "Terminé. Le moteur est dans $dest" -ForegroundColor Green
