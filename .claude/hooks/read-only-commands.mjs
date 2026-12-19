// PreToolUse hook for the reviewer subagent: lets through only shell commands that read, and the tests.
import console from "node:console";
import { readFileSync } from "node:fs";
import process from "node:process";

const BLOCK = 2;

const READ_ONLY_COMMAND =
  /^(?:git (?:--no-pager )?(?:diff|log|show|status|blame|grep|ls-files|merge-base|rev-parse)|grep|ls|head|tail|wc)(?= |$)/;

// The whole command has to match, so a test can't be given other options or joined to another command
const TEST_COMMAND =
  /^npm (?:test|run test:(?:backend|frontend|e2e)|run test:e2e -- e2e\/[a-z0-9-]+\.spec\.ts(?: --repeat-each=[1-9])?)$/;

// Git options that write a file or start another program. Git accepts shortened names, so these are too
const UNSAFE_GIT_OPTION = /--(?:ou|op|ext-|textc)|\s-[a-zA-Z]*O/;

const QUOTED_TEXT = /'[^']*'|"(?:[^"\\$`]|\\.)*"/g;
const SHELL_SYNTAX = /[;&<>`$(){}\\\n\r"']/;

function isAllowed(command) {
  if (TEST_COMMAND.test(command)) return true;

  // A quoted option is still an option, so look for these with the quotes taken out
  if (/\bgit\b/.test(command) && UNSAFE_GIT_OPTION.test(command.replace(/["'\\]/g, ""))) return false;

  const unquoted = command.replace(QUOTED_TEXT, "QUOTED");
  if (SHELL_SYNTAX.test(unquoted)) return false;
  return unquoted.split("|").every((part) => READ_ONLY_COMMAND.test(part.trim()));
}

const { tool_input: toolInput } = JSON.parse(readFileSync(0, "utf8"));

if (!isAllowed(toolInput.command ?? "")) {
  console.error(
    "Blocked: the reviewer only runs commands that read: git diff, log, show, status, blame, grep, ls-files, merge-base and rev-parse, and grep, ls, head, tail and wc, joined only by pipes. It can also run npm test, npm run test:backend, test:frontend or test:e2e, and npm run test:e2e -- e2e/<name>.spec.ts --repeat-each=<1 to 9>, each on its own with nothing added.",
  );
  process.exitCode = BLOCK;
}
