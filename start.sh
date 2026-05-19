#!/usr/bin/env bash
set -u

cd "$(dirname "$0")"

PORT="${PORT:-3016}"
URL="http://localhost:${PORT}"

echo
echo "#################################################################"
echo "#                                                               #"
echo "#   !!!  DO NOT CLOSE THIS TERMINAL WHILE USING THE APP  !!!    #"
echo "#                                                               #"
echo "#   This terminal IS the server. If you close it, the website   #"
echo "#   stops working and Chrome will show a connection error.      #"
echo "#                                                               #"
echo "#   When you are done using the app, click this terminal and    #"
echo "#   press Ctrl+C.                                               #"
echo "#                                                               #"
echo "#################################################################"
echo
echo "Strategic Learning Platform - ${URL}"
echo

./setup.sh > setup-log.txt 2>&1
SETUP_RC=$?
cat setup-log.txt
if [ "$SETUP_RC" -ne 0 ]; then
  echo
  echo "================================================================="
  echo " [ERROR] Setup failed with exit code ${SETUP_RC}."
  echo " See the output above, or open setup-log.txt for the full log."
  echo "================================================================="
  echo
  exit "$SETUP_RC"
fi

echo "Checking for stale servers on port ${PORT}..."
if command -v lsof >/dev/null 2>&1; then
  PIDS="$(lsof -ti tcp:"${PORT}" 2>/dev/null || true)"
  if [ -n "$PIDS" ]; then
    echo "$PIDS" | xargs -r kill -9
  fi
elif command -v fuser >/dev/null 2>&1; then
  fuser -k "${PORT}/tcp" >/dev/null 2>&1 || true
else
  echo "Could not auto-clear port ${PORT}; lsof/fuser are not installed."
fi

(
  for _ in $(seq 1 300); do
    if node -e "const net=require('net'); const s=net.connect(${PORT}, '127.0.0.1'); s.on('connect',()=>process.exit(0)); s.on('error',()=>process.exit(1)); setTimeout(()=>process.exit(1),500);" >/dev/null 2>&1; then
      if command -v xdg-open >/dev/null 2>&1; then
        xdg-open "$URL" >/dev/null 2>&1 || true
      else
        echo "Open this URL in Chrome: ${URL}"
      fi
      exit 0
    fi
    sleep 1
  done
) &

echo
echo "Launching the website server..."
echo "First-time compilation can take up to a minute. Please be patient."
echo "Chrome will open automatically once the server is ready."
echo
echo ">>> Remember: leave THIS terminal open while you use the app. <<<"
echo

npm run dev -- -p "$PORT"
