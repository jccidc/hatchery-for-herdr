@echo off
setlocal
echo Hatchery for Herdr
echo This adds a separate layout, its mod and three themes.
echo Your current layout stays available. Existing files are checked before installation.
echo Read GUIDE.md for optional services and privacy.
echo.
choice /C YN /M "Install Hatchery"
if errorlevel 2 exit /b 0
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Install-Hatchery.ps1" -Action Install
if errorlevel 1 (
  echo Installation failed. Review the message above.
  pause
  exit /b 1
)
echo Open Herdr and choose Hatchery in the layout picker.
pause
