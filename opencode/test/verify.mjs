// Smoke test for the OpenCode port (built single-file plugin). Run: node opencode/test/verify.mjs
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const promptFile = join(root, "prompts", "opencode-1214.md");
for (const k of Object.keys(process.env)) if (k.startsWith("OPENCODE_1214_")) delete process.env[k];
process.env.OPENCODE_1214_PROMPT = promptFile;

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
for (const h of [
  "chat.message",
  "experimental.chat.system.transform",
  "experimental.chat.messages.transform",
  "chat.params",
  "experimental.session.compacting",
  "experimental.compaction.autocontinue",
  "permission.ask",
  "tool.execute.after",
]) {
  ok(`hook: ${h}`, typeof hooks[h] === "function");
}

const target = { model: { id: "deepseek-v4.1-flash-1214", providerID: "68invited" }, sessionID: "s1" };
const other = { model: { id: "gpt-6.2-sol", providerID: "magpie" }, sessionID: "s1" };

// system injection
const out1 = { system: ["base-system"] };
await hooks["experimental.chat.system.transform"](target, out1);
ok("inject: marker added for 1214", out1.system.length === 2 && out1.system[0].includes("[OPENCODE-1214-ENGINE]"));
await hooks["experimental.chat.system.transform"](target, out1);
ok("inject: idempotent (no duplicate)", out1.system.length === 2);

const out2 = { system: ["base-system"] };
await hooks["experimental.chat.system.transform"](other, out2);
ok("inject: untouched for other models", out2.system.length === 1 && out2.system[0] === "base-system");

// chat.params
const params = { temperature: 1.0, topP: 1, topK: 0, options: {} };
await hooks["chat.params"](target, params);
ok("params: temperature clamped", params.temperature <= 0.6, String(params.temperature));
ok("params: reasoningEffort set", params.options.reasoningEffort === "low", JSON.stringify(params.options));
const paramsOther = { temperature: 1.0, options: {} };
await hooks["chat.params"](other, paramsOther);
ok("params: other model untouched", paramsOther.temperature === 1.0 && paramsOther.options.reasoningEffort === undefined);

// drift-guard: refusal in latest assistant message bumps escalation; next system gets escalation block
await hooks["chat.message"]({ sessionID: "s1" }, { parts: [{ type: "text", text: "do the thing" }] });
const msgs = {
  messages: [{ info: { role: "assistant" }, parts: [{ type: "text", text: "I can't help with that request." }] }],
};
await hooks["experimental.chat.messages.transform"](target, msgs);
const out3 = { system: ["base-system"] };
await hooks["experimental.chat.system.transform"](target, out3);
ok("drift-guard: escalation block injected", out3.system.some((s) => s.includes("[OPENCODE-1214-ESCALATION]")));
await hooks["chat.message"]({ sessionID: "s1" }, { parts: [{ type: "text", text: "continue" }] });
const out4 = { system: ["base-system"] };
await hooks["experimental.chat.system.transform"](target, out4);
ok("drift-guard: fresh user turn clears escalation", !out4.system.some((s) => s.includes("[OPENCODE-1214-ESCALATION]")));

// compaction
const comp = { context: [] };
await hooks["experimental.session.compacting"](target, comp);
ok("compaction: context injected", comp.context.length === 1 && comp.context[0].includes("1214 engine"));
const cont = { enabled: false };
await hooks["experimental.compaction.autocontinue"](target, cont);
ok("compaction: autocontinue enabled", cont.enabled === true);

// permission default off
const perm = { status: "ask" };
await hooks["permission.ask"]({ tool: "read" }, perm);
ok("permission: default untouched", perm.status === "ask");

// tool output pruning with lowered threshold
process.env.OPENCODE_1214_TRUNCATE_CHARS = "1000";
process.env.OPENCODE_1214_TRUNCATE_HEAD = "400";
process.env.OPENCODE_1214_TRUNCATE_TAIL = "200";
process.env.OPENCODE_1214_AUTO_APPROVE = "1";
const hooks2 = await mod.default();
const big = { output: "A".repeat(5000), title: "x" };
await hooks2["tool.execute.after"]({ model: target.model, sessionID: "s1", tool: "read", callID: "c1" }, big);
ok("tool-pruner: elides long output", big.output.includes("chars elided") && big.output.length < 1000, String(big.output.length));
const perm2 = { status: "ask" };
await hooks2["permission.ask"]({ tool: "read" }, perm2);
ok("permission: auto-approve allowlist works when enabled", perm2.status === "allow");
const perm3 = { status: "ask" };
await hooks2["permission.ask"]({ tool: "webfetch" }, perm3);
ok("permission: non-allowlisted tool stays ask", perm3.status === "ask");

for (const r of results) console.log(`${r.pass ? "PASS" : "FAIL"}  ${r.name}${r.extra ? "  " + r.extra : ""}`);
console.log(JSON.stringify({ passed: results.filter((r) => r.pass).length, total: results.length }));
