@echo off
rem Abre o Radar de Vagas: banco, API e site, e depois o navegador.
rem Fechar esta janela desliga a API e o site. O banco continua no Docker.
chcp 65001 >nul
setlocal
cd /d "%~dp0"
title Radar de Vagas

where node >nul 2>&1
if errorlevel 1 (
  echo.
  echo O Node.js não foi encontrado. Instale o Node 24 em https://nodejs.org e rode este arquivo de novo.
  goto erro
)

where docker >nul 2>&1
if errorlevel 1 (
  echo.
  echo O Docker não foi encontrado. Instale o Docker Desktop e rode este arquivo de novo.
  goto erro
)

docker info >nul 2>&1
if errorlevel 1 (
  echo.
  echo O Docker Desktop está fechado ou ainda está iniciando.
  echo Abra o Docker Desktop, espere aparecer "Engine running" e rode este arquivo de novo.
  goto erro
)

if not exist ".env" (
  echo.
  echo Falta o arquivo .env. Copie o .env.example para .env e troque a senha, como explica o README.
  goto erro
)

if not exist "node_modules" (
  echo.
  echo Instalando as dependências pela primeira vez...
  call npm install
  if errorlevel 1 goto erro
)

rem A porta do site vem do .env, se estiver lá.
set "PORTA_DO_SITE=5173"
for /f "tokens=1,* delims==" %%a in ('findstr /b /c:"PORTA_SITE=" ".env"') do if not "%%b"=="" set "PORTA_DO_SITE=%%b"
if defined PORTA_SITE set "PORTA_DO_SITE=%PORTA_SITE%"
set "ENDERECO=http://127.0.0.1:%PORTA_DO_SITE%"

rem Se o radar já está aberto, só abre o navegador: um segundo site na mesma pasta seria recusado pelo Vite.
powershell -NoProfile -Command "try { Invoke-WebRequest -UseBasicParsing -TimeoutSec 2 '%ENDERECO%/saude' | Out-Null; exit 0 } catch { exit 1 }" >nul 2>&1
if not errorlevel 1 (
  echo O radar já está aberto. Abrindo o navegador em %ENDERECO%
  start "" "%ENDERECO%"
  exit /b 0
)

rem Espera o site e a API responderem, em outra janela escondida, e só então abre o navegador.
start "" /b powershell -NoProfile -ExecutionPolicy Bypass -Command "for ($i = 0; $i -lt 120; $i++) { try { Invoke-WebRequest -UseBasicParsing -TimeoutSec 2 '%ENDERECO%/saude' | Out-Null; Start-Process '%ENDERECO%'; exit 0 } catch { Start-Sleep -Seconds 1 } }; Write-Host 'O radar demorou para abrir. Veja as mensagens acima.'"

echo.
echo Abrindo o Radar de Vagas em %ENDERECO%
echo Para desligar, feche esta janela.
echo.
call npm run dev
if errorlevel 1 goto erro
exit /b 0

:erro
echo.
pause
exit /b 1
