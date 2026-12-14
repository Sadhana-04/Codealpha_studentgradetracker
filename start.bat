@echo off
setlocal

where javac >nul 2>nul
if %errorlevel%==0 (
  where java >nul 2>nul
  if %errorlevel%==0 (
    echo Starting Student Grade Tracker with Java...
    if not exist out mkdir out
    javac -d out src\*.java
    if %errorlevel% neq 0 exit /b %errorlevel%
    java -cp out GradeTrackerServer
    exit /b %errorlevel%
  )
)

where node >nul 2>nul
if %errorlevel%==0 (
  echo Java JDK not found; starting Student Grade Tracker with Node.js...
  node server.js
  exit /b %errorlevel%
)

echo Error: Please install Java JDK 11+ or Node.js 18+ to run the server.
echo You can also open public\index.html directly in any web browser.
exit /b 1
