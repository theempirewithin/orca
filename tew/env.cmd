@echo off
rem Tool paths for building the fork. Called by the other tew scripts.
set "PATH=%USERPROFILE%\.cargo\bin;%APPDATA%\npm;%LOCALAPPDATA%\Python\bin;%PATH%"
if exist "%LOCALAPPDATA%\Python\bin\python.exe" set "PYTHON=%LOCALAPPDATA%\Python\bin\python.exe"
