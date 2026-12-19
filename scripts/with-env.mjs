// Runs a command with the settings in .env, if that file is there: node scripts/with-env.mjs <command>
// Settings that are already set win over the file, so Render's own are kept.
// Only dev, seed, build and start use this, so the tests never see .env.
import { existsSync } from "node:fs";
import process from "node:process";
import { fileURLToPath, URL } from "node:url";
import { crossEnv } from "cross-env";

const envFile = fileURLToPath(new URL("../.env", import.meta.url));

if (existsSync(envFile)) process.loadEnvFile(envFile);

// Starts the command the same way on Mac, Linux and Windows, and passes on signals and the exit code.
crossEnv(process.argv.slice(2));
