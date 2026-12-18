// Stop hook: runs the quick checks when the agent finishes a turn, and sends any failure back to it.
import console from "node:console";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import process from "node:process";
import { stripVTControlCharacters } from "node:util";

const BLOCK = 2;
const MAX_REPORT_LENGTH = 9000;

function runQuickCheck() {
  const { status, stdout, stderr } = spawnSync("npm run check:quick", {
    cwd: process.env.CLAUDE_PROJECT_DIR,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
    shell: true,
  });
  return { passed: status === 0, output: stripVTControlCharacters(`${stdout}${stderr}`) };
}

// concurrently starts each line with the names of the checks it came from, such as "[static] [eslint]"
function keepFailedChecks(output) {
  const lines = output.split(/\r?\n/);
  const failed = lines.flatMap(
    (line) => line.match(/^((?:\[[^\]]+\] )+)npm run \S+ exited with code (?!0$)/)?.[1] ?? [],
  );
  const innermost = failed.filter((name) => !failed.some((other) => other !== name && other.startsWith(name)));
  const kept = lines.filter((line) => innermost.some((name) => line.startsWith(name)));
  return (kept.length ? kept : lines).join("\n");
}

const { stop_hook_active: alreadyBlockedOnce } = JSON.parse(readFileSync(0, "utf8"));

if (!alreadyBlockedOnce) {
  const { passed, output } = runQuickCheck();
  if (!passed) {
    const report = keepFailedChecks(output).slice(-MAX_REPORT_LENGTH);
    console.error(
      `npm run check:quick failed. Fix the cause, then run it again. This hook won't block twice.\n\n${report}`,
    );
    process.exitCode = BLOCK;
  }
}
