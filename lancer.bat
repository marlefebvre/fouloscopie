@echo off
rem Lance Fouloscopie sur cet ordinateur : double-cliquez sur ce fichier.
rem Fichier enregistré en UTF-8 : la ligne suivante fait afficher les accents correctement.
chcp 65001 >nul
title Fouloscopie
cd /d "%~dp0"

where npx >nul 2>nul
if errorlevel 1 (
  echo Node.js est introuvable sur cet ordinateur.
  echo Installez-le depuis https://nodejs.org puis relancez ce fichier.
  echo.
  pause
  exit /b 1
)

echo Démarrage du serveur Fouloscopie...
echo.
echo Le navigateur s'ouvrira sur http://localhost:4444 dès que le serveur sera prêt.
echo (Fermez cette fenêtre pour arrêter le serveur)
echo.

rem Dans une fenêtre réduite : attend que le serveur réponde (60 s au plus), puis ouvre le navigateur.
start "" /min powershell -NoProfile -NonInteractive -Command "for ($i = 0; $i -lt 120; $i++) { try { $c = New-Object Net.Sockets.TcpClient('localhost', 4444); $c.Close(); Start-Process 'http://localhost:4444'; break } catch { Start-Sleep -Milliseconds 500 } }"

npx --yes serve -p 4444 .
pause
