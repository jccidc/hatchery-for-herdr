@echo off
setlocal
echo Update Hatchery for Herdr
echo Exit Herdr first. This replaces the managed layout, mod and three themes.
echo Save any custom code separately. Existing files and progress are backed up.
choice /C YN /M "Update Hatchery"
if errorlevel 2 exit /b 0
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Install-Hatchery.ps1" -Action Update
if errorlevel 1 (
  echo Update failed. Review the message above.
  pause
  exit /b 1
)
echo Reopen Herdr to continue.
pause
