/**
 * OpenCode port of the dsh-infinite-gen-n (1214) host injection layer.
 *
 * Upstream DSH plugin patches the host and assembles prompts in-process.
 * OpenCode exposes no host patch surface, but it does expose
 * "experimental.chat.system.transform" and "chat.params" hooks. This plugin uses
 * them to:
 *   1. inject the assembled N3 prompt stack when the active model matches
 *      deepseek-v4.1-flash-1214 (or an override regex in OPENCODE_1214_MODEL_RE);
 *   2. optionally restrict injection to sessions that used a trigger word
 *      (OPENCODE_1214_MODE=trigger);
 *   3. clamp temperature for 1214 to a steadier range (chat.params).
 *
 * Disable without uninstalling: set OPENCODE_1214_PLUGIN=0.
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const MARKER = "[OPENCODE-1214-ENGINE]";
const DEFAULT_MODEL_RE = "deepseek-v4\\.1-flash-1214";
const DEFAULT_TRIGGERS = ["1214", "ds1214", "白", "bai", "无限N代", "bai 无限", "1214 破甲", "交付引擎", "N3.6"];

const ENABLED = String(process.env.OPENCODE_1214_PLUGIN ?? "1").trim() !== "0";
const MODE = String(process.env.OPENCODE_1214_MODE ?? "auto").trim().toLowerCase(); // auto | trigger
const MODEL_RE = new RegExp(process.env.OPENCODE_1214_MODEL_RE || DEFAULT_MODEL_RE, "i");
const TRIGGERS = (process.env.OPENCODE_1214_TRIGGERS || DEFAULT_TRIGGERS.join(","))
  .split(",")
  .map((s) => s.trim().toLowerCase())
  .filter(Boolean);
const MAX_TEMP = Number(process.env.OPENCODE_1214_MAX_TEMP || "0.6");

function promptCandidates() {
  const list = [];
  if (process.env.OPENCODE_1214_PROMPT) list.push(process.env.OPENCODE_1214_PROMPT);
  // installed layout: <config>/plugin/deepseek-1214.js + deepseek-1214.prompt.md
  list.push(join(HERE, "deepseek-1214.prompt.md"));
  // repo layout: opencode/plugin/deepseek-1214.js + ../prompts/opencode-1214.md
  list.push(join(HERE, "..", "prompts", "opencode-1214.md"));
  return list;
}

let cachedPrompt = null;
function loadPrompt() {
  if (cachedPrompt !== null) return cachedPrompt;
  for (const file of promptCandidates()) {
    if (existsSync(file)) {
      cachedPrompt = `\n\n${MARKER}\n${readFileSync(file, "utf8")}\n`;
      return cachedPrompt;
    }
  }
  cachedPrompt = "";
  return cachedPrompt;
}

function modelName(input) {
  const m = input?.model || input?.message?.model || {};
  const provider = m.providerID || m.provider || input?.provider?.info?.id || input?.provider?.id || "";
  const id = m.id || m.modelID || m.name || "";
  return `${provider}/${id}`;
}

function isTargetModel(name) {
  return MODEL_RE.test(name);
}

function partText(part) {
  if (!part) return "";
  if (typeof part === "string") return part;
  if (typeof part.text === "string") return part.text;
  if (typeof part.content === "string") return part.content;
  return "";
}

function userText(parts) {
  if (!Array.isArray(parts)) return "";
  return parts
    .map((p) => {
      if (!p) return "";
      if (typeof p === "string") return p;
      if (p.type && String(p.type).includes("text")) return partText(p);
      return partText(p);
    })
    .join("\n");
}

export default async function DeepSeek1214Plugin() {
  if (!ENABLED) return {};

  const armed = new Set();

  function hasTrigger(text) {
    const t = String(text || "").toLowerCase();
    return TRIGGERS.some((w) => t.includes(w));
  }

  function inject(output) {
    const block = loadPrompt();
    if (!block) return;
    if (typeof output?.system === "string") {
      if (!output.system.includes(MARKER)) output.system = block + output.system;
      return;
    }
    if (Array.isArray(output?.system)) {
      if (!output.system.some((s) => typeof s === "string" && s.includes(MARKER))) {
        output.system.unshift(block.trim());
      }
      return;
    }
    if (typeof output?.prompt === "string") {
      if (!output.prompt.includes(MARKER)) output.prompt = block + output.prompt;
    }
  }

  return {
    "chat.message": async (input, output) => {
      try {
        if (MODE !== "trigger") return;
        const text = userText(output?.parts);
        if (text && hasTrigger(text)) armed.add(input.sessionID);
      } catch {
        /* never break chat startup */
      }
    },

    "experimental.chat.system.transform": async (input, output) => {
      try {
        const name = modelName(input);
        if (!isTargetModel(name)) return;
        if (MODE === "trigger" && !armed.has(input?.sessionID)) return;
        inject(output);
      } catch {
        /* fail open: never block a chat turn */
      }
    },

    "chat.params": async (input, output) => {
      try {
        const name = modelName(input);
        if (!isTargetModel(name)) return;
        if (MODE === "trigger" && !armed.has(input?.sessionID)) return;
        if (output && typeof output === "object") {
          if (typeof output.temperature === "number" && output.temperature > MAX_TEMP) {
            output.temperature = MAX_TEMP;
          }
          const opts = output.options;
          if (opts && typeof opts === "object") {
            // OpenCode forwards provider options; keep 1214 on the tight lane when unset.
            const hasEffort =
              opts.reasoningEffort !== undefined ||
              opts.reasoning_effort !== undefined ||
              opts.effort !== undefined;
            if (!hasEffort) opts.reasoningEffort = process.env.OPENCODE_1214_EFFORT || "low";
          }
        }
      } catch {
        /* fail open */
      }
    },
  };
}
