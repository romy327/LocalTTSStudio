@echo off
setlocal
set "LOCAL_TTS_STUDIO_DIR=%~dp0"

powershell.exe -NoProfile -Command ^
  "$ErrorActionPreference = 'Stop';" ^
  "$project = $env:LOCAL_TTS_STUDIO_DIR;" ^
  "$launcher = Join-Path $project 'Start-LocalTTSStudio.bat';" ^
  "$icon = Join-Path $project 'src\favicon\favicon.ico';" ^
  "if (!(Test-Path -LiteralPath $launcher -PathType Leaf)) { throw 'Keep this file next to Start-LocalTTSStudio.bat.' }" ^
  "$desktop = [Environment]::GetFolderPath('DesktopDirectory');" ^
  "if (!$desktop) { throw 'Windows did not return a desktop folder for this user.' }" ^
  "$shortcutPath = Join-Path $desktop 'Local TTS Studio.lnk';" ^
  "$shell = New-Object -ComObject WScript.Shell;" ^
  "$shortcut = $shell.CreateShortcut($shortcutPath);" ^
  "$shortcut.TargetPath = $launcher;" ^
  "$shortcut.WorkingDirectory = $project;" ^
  "$shortcut.Description = 'Launch Local TTS Studio';" ^
  "if (Test-Path -LiteralPath $icon -PathType Leaf) { $shortcut.IconLocation = $icon + ',0' }" ^
  "$shortcut.Save();" ^
  "Write-Host ('Desktop shortcut created: ' + $shortcutPath);"

if errorlevel 1 (
  echo Could not create the desktop shortcut.
  pause
  exit /b 1
)
