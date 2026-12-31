@echo off
setlocal
title DUSKDROP - LAST OPS PROTOCOL (Godot 4.5.1)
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
    if errorlevel 1 (
        echo Echec de l'import des ressources.
        pause
        exit /b 1
    )
)
"%GODOT%" --path "%~dp0godot"
if errorlevel 1 pause
endlocal
