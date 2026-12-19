// PreToolUse hook for the ui-check subagent: browser tools may only save files in .playwright-mcp/.
import console from "node:console";
import { readFileSync } from "node:fs";
import { resolve, sep } from "node:path";
import process from "node:process";

const BLOCK = 2;

const projectFolder = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
const outputFolder = resolve(projectFolder, ".playwright-mcp");

const { tool_name: toolName, tool_input: toolInput } = JSON.parse(readFileSync(0, "utf8"));
const { filename } = toolInput;

function findProblem() {
  if (filename) {
    const isInOutputFolder = resolve(projectFolder, filename).startsWith(outputFolder + sep);
    return isInOutputFolder ? null : `${filename} is outside .playwright-mcp/.`;
  }
  return toolName.endsWith("__browser_take_screenshot") ? "the screenshot has no filename." : null;
}

const problem = findProblem();
if (problem) {
  console.error(`Blocked: ${problem} Use a filename such as .playwright-mcp/pipeline-dark.png.`);
  process.exitCode = BLOCK;
}
