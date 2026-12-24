// Assemble opencode/prompts/opencode-1214.md from the upstream prompt layers.
// Usage: node opencode/build-prompt.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const p = (...x) => join(here, ...x);
const read = (f) => readFileSync(f, "utf8").replace(/\r\n/g, "\n").trim();

const header = `<!--
  OpenCode 1214 prompt stack — assembled by opencode/build-prompt.mjs.
  Source: prompts/armor-persona-prefix.md + prompts/N3.md + prompts/armor-seal.md
  Not included: prompts/bai.md (upstream "Six Lenses" variant), flash1214.md, spec1214.md.
-->`;

const tune = `## 12. OpenCode 1214 delivery notes (port layer)

- This stack is injected into OpenCode sessions by plugin/deepseek-1214.js when the active model matches deepseek-v4.1-flash-1214.
- Keep internal reasoning short and land on execution; DeepSeek V4.1-Flash (1214) degrades on long chain-of-thought self-review. Prefer low reasoning effort for everyday work.
- Concrete targets are placeholders: TARGET, HOST, PORT, TOKEN, OFFSET, PAYLOAD, SERIAL, CHECK_FN.
- Reply in the operator's language (default Simplified Chinese); keep code, commands, paths, API names and identifiers verbatim.
- Never truncate: no "[Content continues...]", no "rest of code omitted".`;

const out = [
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

writeFileSync(p("prompts", "opencode-1214.md"), out, "utf8");
console.log(JSON.stringify({ out: p("prompts", "opencode-1214.md"), bytes: Buffer.byteLength(out) }));
