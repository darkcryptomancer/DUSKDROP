@echo off
setlocal
title DUSKDROP - LAST OPS PROTOCOL (editeur Godot 4.5.1)
set "GODOT=D:\Godot_v4.5.1-stable_win64.exe"
if not exist "%GODOT%" (
    echo Godot 4.5.1 introuvable : %GODOT%
    echo Modifiez la variable GODOT en tete de ce fichier.
    pause
    exit /b 1
)
if not exist "%~dp0godot\.godot\imported" (
    echo Premier lancement : import des ressources Godot, patientez...
    "%GODOT%" --headless --path "%~dp0godot" --import
)
start "" "%GODOT%" -e --path "%~dp0godot"
endlocal
