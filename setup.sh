#!/usr/bin/env bash
set -u

cd "$(dirname "$0")"

echo
echo "=== Strategic Learning Platform - Setup ========================="
echo " Getting your computer ready to run the app."
echo " Safe to re-run any time; nothing will be overwritten."
echo "================================================================="
echo

fail() {
  echo
  echo "[ERROR] $1"
  echo
  exit 1
}

if ! command -v node >/dev/null 2>&1; then
  fail "Node.js was not found. On Chrome OS, enable Linux and install Node.js LTS, then run ./setup.sh again."
fi

if ! node -e "const [major, minor] = process.versions.node.split('.').map(Number); process.exit(major > 18 || (major === 18 && minor >= 18) ? 0 : 1);" >/dev/null 2>&1; then
  fail "Node.js $(node -v) is too old. Install Node.js 20 LTS or newer, then run ./setup.sh again."
fi

if ! command -v npm >/dev/null 2>&1; then
  fail "npm was not found. Reinstall Node.js LTS, then run ./setup.sh again."
fi

if [ ! -f ".env" ]; then
  echo "Creating .env from .env.example with a freshly generated AUTH_SECRET..."
  node scripts/bootstrap-env.mjs || fail "Failed to create .env file."
else
  echo ".env already exists. Keeping your existing configuration."
fi

if [ ! -d "node_modules" ]; then
  echo
  echo "Installing dependencies for the first time. This can take a few minutes..."
  npm install --include=dev || fail "npm install failed. Check your internet connection and try again."
elif [ ! -x "node_modules/.bin/prisma" ]; then
  echo
  echo "Dependencies are incomplete. Reinstalling missing packages..."
  npm install --include=dev || fail "npm install failed. Check your internet connection and try again."
fi

if [ ! -x "node_modules/.bin/prisma" ]; then
  fail "Prisma was still not installed after npm install. Try deleting node_modules and running ./setup.sh again."
fi

echo
echo "Generating database client..."
./node_modules/.bin/prisma generate || fail "Failed to generate the Prisma client."

echo
echo "Applying database schema (creating the SQLite database if needed)..."
./node_modules/.bin/prisma db push --skip-generate || fail "Failed to apply the database schema."

echo
echo "================================================================="
echo " Setup complete. Run ./start.sh to launch the app."
echo "================================================================="
echo
