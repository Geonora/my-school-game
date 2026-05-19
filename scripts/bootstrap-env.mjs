/**
 * Bootstraps a local `.env` file from `.env.example`, generating a fresh
 * cryptographically-random AUTH_SECRET so every install has its own.
 *
 * Idempotent: if `.env` already exists, this script does nothing.
 *
 * Usage: node scripts/bootstrap-env.mjs
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const projectRoot = process.cwd();
const envPath = path.join(projectRoot, ".env");
const examplePath = path.join(projectRoot, ".env.example");

if (fs.existsSync(envPath)) {
  console.log(".env already exists - leaving it untouched.");
  process.exit(0);
}

if (!fs.existsSync(examplePath)) {
  console.error(
    "Cannot bootstrap .env: .env.example is missing. " +
      "Make sure you are running this from the project root.",
  );
  process.exit(1);
}

const secret = crypto.randomBytes(32).toString("base64");
const example = fs.readFileSync(examplePath, "utf8");

let env;
if (/^AUTH_SECRET=.*/m.test(example)) {
  env = example.replace(/^AUTH_SECRET=.*/m, `AUTH_SECRET="${secret}"`);
} else {
  env = example.trimEnd() + `\nAUTH_SECRET="${secret}"\n`;
}

fs.writeFileSync(envPath, env);
console.log(
  "Created .env from .env.example with a freshly generated AUTH_SECRET.",
);
