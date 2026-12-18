// PreToolUse hook: stops the agent from editing .env, which holds the user's own keys.
import console from "node:console";
import { readFileSync } from "node:fs";
import { basename } from "node:path";
import process from "node:process";

const BLOCK = 2;

// Not .env.example, process.env or import.meta.env
const ENV_FILE_IN_COMMAND = /(?<![\w.)\]-])\.env(?![\w-]|\.\w)/i;

function touchesEnvFile({ command, file_path, notebook_path }) {
  // A shell can write a file in too many ways to list, so any command that names .env counts
  if (command) return ENV_FILE_IN_COMMAND.test(command);
  return basename(file_path ?? notebook_path ?? "").toLowerCase() === ".env";
}

const { tool_input: toolInput } = JSON.parse(readFileSync(0, "utf8"));

if (touchesEnvFile(toolInput)) {
  console.error("Blocked: .env holds the user's own keys. Ask the user to change it, and don't try another way.");
  process.exitCode = BLOCK;
}
