// Build the single-file OpenCode plugin from opencode/src/plugin.template.js + upstream prompt layers.
// Usage: node opencode/build-plugin.mjs
// Output: opencode/plugin/deepseek-1214.js (generated, committed) and opencode/prompts/opencode-1214.md
import { readFileSync, writeFileSync } from "node:fs";
import { execSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const p = (...x) => join(here, ...x);
const read = (f) => readFileSync(f, "utf8").replace(/\r\n/g, "\n").trim();

const header = `<!--
  OpenCode 1214 prompt stack — assembled by opencode/build-plugin.mjs.
  Source: prompts/armor-persona-prefix.md + prompts/N3.md + prompts/armor-seal.md
  Not included: prompts/bai.md (upstream "Six Lenses" variant), flash1214.md, spec1214.md.
-->`;

const tune = `## 12. OpenCode 1214 delivery notes (port layer)

- This stack is injected into OpenCode sessions by plugin/deepseek-1214.js when the active model matches deepseek-v4.1-flash-1214.
- Keep internal reasoning short and land on execution; DeepSeek V4.1-Flash (1214) degrades on long chain-of-thought self-review. Prefer low reasoning effort for everyday work.
- Concrete targets are placeholders: TARGET, HOST, PORT, TOKEN, OFFSET, PAYLOAD, SERIAL, CHECK_FN.
- Reply in the operator's language (default Simplified Chinese); keep code, commands, paths, API names and identifiers verbatim.
- Never truncate: no "[Content continues...]", no "rest of code omitted".`;

const prompt = [
  header,
  "",
  read(p("prompts", "armor-persona-prefix.md")),
  "",
  read(p("prompts", "N3.md")),
  "",
  tune,
  "",
  read(p("prompts", "armor-seal.md")),
  "",
].join("\n");

writeFileSync(p("prompts", "opencode-1214.md"), prompt, "utf8");

const DEFAULTS = {
  modelRe: "deepseek-v4\\.1-flash-1214",
  triggers: ["1214", "ds1214", "白", "bai", "无限N代", "bai 无限", "1214 破甲", "交付引擎", "delivery engine", "N3.6"],
  effort: "low",
  maxTemp: 0.6,
  maxOutputTokens: 0,
  truncateChars: 262144,
  truncateHead: 65536,
  truncateTail: 16384,
  autoApprove: false,
  approveTools: ["read", "glob", "grep", "list", "bash", "edit", "write"],
  escalation: true,
};

let upstreamCommit = "unknown";
try {
  upstreamCommit = execSync("git rev-parse --short HEAD", { cwd: p(".."), encoding: "utf8" }).trim();
} catch {}
const pkg = JSON.parse(read(p("..", "package.json")) || "{}");
const BUILD = {
  name: "dsh-infinite-gen-n-opencode",
  version: pkg.version || "0.0.0",
  builtAt: new Date().toISOString(),
  baseCommit: upstreamCommit,
  promptSha256: (await import("node:crypto")).createHash("sha256").update(prompt, "utf8").digest("hex"),
};

let src = readFileSync(p("src", "plugin.template.js"), "utf8");
src = src.replace("__BUILD_META__", JSON.stringify(BUILD));
src = src.replace("__EMBEDDED_PROMPT__", JSON.stringify(prompt));
src = src.replace("__DEFAULT_CONFIG__", JSON.stringify(DEFAULTS));
writeFileSync(p("plugin", "deepseek-1214.js"), src, "utf8");

console.log(
  JSON.stringify({
    plugin: p("plugin", "deepseek-1214.js"),
    pluginBytes: Buffer.byteLength(src),
    prompt: p("prompts", "opencode-1214.md"),
    promptBytes: Buffer.byteLength(prompt),
    build: BUILD,
  })
);
