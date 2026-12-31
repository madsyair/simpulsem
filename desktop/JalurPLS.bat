@echo off
setlocal
title JalurPLS
set "RSCRIPT="
for /f "delims=" %%P in ('where Rscript 2^>nul') do if not defined RSCRIPT set "RSCRIPT=%%P"
if not defined RSCRIPT for /d %%D in ("%ProgramFiles%\R\R-*" "%LOCALAPPDATA%\Programs\R\R-*") do if exist "%%~D\bin\Rscript.exe" set "RSCRIPT=%%~D\bin\Rscript.exe"
if not defined RSCRIPT (
  echo R belum terpasang. Unduh dari https://cran.r-project.org lalu jalankan berkas ini lagi.
  pause
  exit /b 1
)
"%RSCRIPT%" "%~dp0luncurkan.R" "%~dp0."
if errorlevel 1 pause
