#!/usr/bin/env sh
set -e

if command -v javac >/dev/null 2>&1 && command -v java >/dev/null 2>&1; then
  echo "Starting Student Grade Tracker with Java..."
  mkdir -p out
  javac -d out src/*.java
  exec java -cp out GradeTrackerServer
elif command -v node >/dev/null 2>&1; then
  echo "Java JDK not found; starting Student Grade Tracker with Node.js..."
  exec node server.js
else
  echo "Error: Please install Java JDK (11+) or Node.js (18+) to run the server."
  echo "You can also open public/index.html directly in any web browser."
  exit 1
fi
