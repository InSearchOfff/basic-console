@echo off
setlocal EnableExtensions DisableDelayedExpansion
cd /d "%~dp0" || exit /b 1

set "kit=.local\w64devkit-2.12.1"
if exist "%kit%\w64devkit\bin\gcc.exe" if exist "%kit%\w64devkit\bin\make.exe" goto build

rem Download and verify the portable compiler on the first run.
set "staging=.local\w64devkit-download-%RANDOM%-%RANDOM%"
mkdir "%staging%" || exit /b 1
set "archive=%staging%\w64devkit.7z.exe"
set "url=https://github.com/skeeto/w64devkit/releases/download/v2.12.1/w64devkit-x64-2.12.1.7z.exe"
set "sha256=4b83a2d99084cd47a63d7845cfcf6cb21423a2b941ef59f7b17d152d82e3333a"

echo Downloading GCC and GNU Make for Windows x64...
curl.exe --fail --location --retry 2 --connect-timeout 15 --output "%archive%" "%url%" || goto failed
powershell.exe -NoProfile -NonInteractive -Command "$ErrorActionPreference='Stop'; if ((Get-FileHash -LiteralPath $env:archive -Algorithm SHA256).Hash -ne $env:sha256) { throw 'Toolchain checksum mismatch' }" || goto failed
tar.exe -xf "%archive%" -C "%staging%" || goto failed
if not exist "%staging%\w64devkit\bin\gcc.exe" goto failed
if not exist "%staging%\w64devkit\bin\make.exe" goto failed
del "%archive%"
ren "%staging%" "w64devkit-2.12.1" || goto failed

:build
rem The same Makefile builds the game and runs its tests.
set "bin=%CD%\%kit%\w64devkit\bin"
set "PATH=%bin%;%PATH%"
"%bin%\make.exe" CC=gcc HOST_CC=gcc all test || exit /b 1
".\build\native\polar-signal.exe"
exit /b %errorlevel%

:failed
echo Could not prepare the Windows x64 compiler. 1>&2
rmdir /s /q "%staging%" 2>nul
exit /b 1
