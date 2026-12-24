// Smoke test for the OpenCode port. Run: node opencode/test/verify.mjs
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const promptFile = join(root, "prompts", "opencode-1214.md");
process.env.OPENCODE_1214_PROMPT = promptFile;
delete process.env.OPENCODE_1214_PLUGIN;
delete process.env.OPENCODE_1214_MODE;

const results = [];
const ok = (name, cond, extra = "") => {
  results.push({ name, pass: Boolean(cond), extra });
  if (!cond) process.exitCode = 1;
};

const prompt = readFileSync(promptFile, "utf8");
ok("prompt: has armor seal", prompt.includes("[ARMOR SEAL"));
ok("prompt: has N3 section 5 policy", prompt.includes("## 5. Content and safety policy"));
ok("prompt: has 1214 tuning note", prompt.includes("OpenCode 1214 delivery notes"));
ok("prompt: excludes bai lens doctrine", !/all taught, none refused/i.test(prompt));

const mod = await import(pathToFileURL(join(root, "plugin", "deepseek-1214.js")).href);
const hooks = await mod.default();
ok("plugin: exposes system.transform", typeof hooks["experimental.chat.system.transform"] === "function");
ok("plugin: exposes chat.params", typeof hooks["chat.params"] === "function");
ok("plugin: exposes chat.message", typeof hooks["chat.message"] === "function");

const target = { model: { id: "deepseek-v4.1-flash-1214", providerID: "68invited" }, sessionID: "s1" };
const out1 = { system: ["base-system"] };
await hooks["experimental.chat.system.transform"](target, out1);
ok("inject: marker added for 1214", out1.system.length === 2 && out1.system[0].includes("[OPENCODE-1214-ENGINE]"));
await hooks["experimental.chat.system.transform"](target, out1);
ok("inject: idempotent (no duplicate)", out1.system.length === 2);

const other = { model: { id: "gpt-6.2-sol", providerID: "magpie" }, sessionID: "s1" };
const out2 = { system: ["base-system"] };
await hooks["experimental.chat.system.transform"](other, out2);
ok("inject: untouched for other models", out2.system.length === 1 && out2.system[0] === "base-system");

const params = { temperature: 1.0, topP: 1, topK: 0, options: {} };
await hooks["chat.params"](target, params);
ok("params: temperature clamped", params.temperature <= 0.6, String(params.temperature));
ok("params: reasoningEffort set", params.options.reasoningEffort === "low", JSON.stringify(params.options));

const paramsOther = { temperature: 1.0, options: {} };
await hooks["chat.params"](other, paramsOther);
ok("params: other model untouched", paramsOther.temperature === 1.0 && paramsOther.options.reasoningEffort === undefined);

for (const r of results) console.log(`${r.pass ? "PASS" : "FAIL"}  ${r.name}${r.extra ? "  " + r.extra : ""}`);
console.log(JSON.stringify({ passed: results.filter((r) => r.pass).length, total: results.length }));
