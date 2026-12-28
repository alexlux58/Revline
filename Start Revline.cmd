@echo off
setlocal EnableExtensions DisableDelayedExpansion
pushd "%~dp0" || exit /b 1
where.exe node.exe >nul 2>&1
if errorlevel 1 (
  echo Install Node.js 22.13 or newer to play with accounts. Revline.html also opens directly for guest play.
  goto failed
)
if /i "%~1"=="--no-open" (
  node.exe "tools\start-game.mjs" --no-open
) else (
  node.exe "tools\start-game.mjs"
)
if errorlevel 1 goto failed
popd
exit /b 0

:failed
popd
pause
exit /b 1
