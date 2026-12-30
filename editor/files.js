// The data files: writing tidy YAML that Jekyll reads the same way, zip and JSON downloads, and reading JSON.
import { FILES, PANELS } from "./schema.js";
import { clean, same, finished } from "./store.js";
import { library } from "../assets/libraries.js";
import { zip } from "../assets/zip.js";
import { fromResume, isResume } from "./resume.js";

// The comments at the top of a file, with the empty lines after them.
export const headerOf = (text) => { const top = String(text || "").match(/^(?:[ \t]*(?:#.*)?\r?\n)*/)[0]; return top.includes("#") ? top : ""; };
export const hasInnerComments = (text) => /^\s*#/m.test(String(text || "").slice(headerOf(text).length));

export async function toYaml(file, value, header = "") {
  const yaml = await library("yaml"), { flow = [], spaced } = FILES[file] || {}, isList = Array.isArray(value);
  const tidy = clean(value) ?? (isList ? [] : {});
  const fits = (v) => { const text = JSON.stringify(v); return text.length < 260 && !text.includes("\\n"); };
  // On one line, older YAML readers stumble over signs like "?" in an address, so such texts get quotes.
  const oneLine = (node) => {
    if (node.kind === "scalar") { if (node.tag.endsWith(":str") && /[?:#,[\]{}&*!|>%@`"']/.test(node.value)) node.style = yaml.SCALAR_STYLE_DOUBLE_QUOTED; return; }
    node.style = yaml.COLLECTION_STYLE_FLOW;
    for (const item of node.items) oneLine(node.kind === "mapping" ? item.value : item);
  };
  let text = yaml.dump(tidy, {
    lineWidth: 100, noRefs: true, quoteStyle: "double",
    // Small groups, such as links, go on one line.
    transform: ([{ contents }]) => (isList ? contents.items : [contents]).forEach((entry, i) => {
      const data = isList ? tidy[i] : tidy;
      if (flow.includes("*") && fits(data)) return oneLine(entry);
      for (const { key, value: node } of entry.items || []) {
        const inner = data[key.value];
        if (!flow.includes(key.value) || typeof inner !== "object") continue;
        if (Array.isArray(inner)) node.items.forEach((n, j) => { if (fits(inner[j])) oneLine(n); });
        else if (JSON.stringify(inner).length < 130) oneLine(node);
      }
    }),
  }).trimEnd();
  if (spaced && isList) text = text.replace(/\n(?=- )/g, "\n\n");
  else if (spaced) text = text.split(/\n(?=\S)/).map((part, i, all) => (i && (part.includes("\n") || all[i - 1].includes("\n")) ? "\n" : "") + part).join("\n");
  text = text.replace(/^((?:- | {2})date: )"(\d{4}-\d\d-\d\d)"$/gm, "$1$2") + "\n";
  // Read it back: a file that would not give the same data must never be published.
  if (!same(yaml.load(text, { schema: yaml.CORE_SCHEMA }) ?? null, tidy)) throw new Error(`${file}.yml could not be written safely. Please report this with a backup of your data.`);
  return header + text;
}

export async function readYaml(text) { const yaml = await library("yaml"); return yaml.load(text, { schema: yaml.CORE_SCHEMA }) ?? null; }

export function save(content, name, type) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([content], { type }));
  a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

// All data files. Those that did not change keep their text exactly as it is on the site.
export async function dataFiles(store, base) {
  const data = finished(store.draft), changed = store.changed(), out = {};
  await Promise.all(Object.keys(data).map(async (file) => {
    const answer = await fetch(`${base}_data/${file}.yml`, { cache: "no-store" }), now = answer.ok ? await answer.text() : "";
    out[file] = now && !changed.includes(file) && !store.published ? now : await toYaml(file, data[file], headerOf(now));
  }));
  return Object.fromEntries(Object.keys(out).sort().map((f) => [`_data/${f}.yml`, out[f]]));
}
export const zipped = zip;

export const backup = (data) => JSON.stringify({ format: "cv-site", version: 1, saved: new Date().toISOString(), data: finished(data) }, null, 2);

// Files can come from anywhere: links that run code are dropped, and a JSON Resume loses its HTML tags.
const UNSAFE = /^[\s\u0000-\u001f]*(?:javascript|vbscript|data):/i;
const safe = (value, plain) => Array.isArray(value) ? value.map((v) => safe(v, plain))
  : value && typeof value === "object" ? Object.fromEntries(Object.entries(value).filter(([k]) => k !== "__proto__").map(([k, v]) => [k, safe(v, plain)]))
  : typeof value !== "string" ? value : UNSAFE.test(value) ? "" : (plain ? value.replace(/<\/?[a-z][^>]*>/gi, "") : value).replace(/\]\(\s*(?:javascript|vbscript|data):[^)]*\)/gi, "]()");

// Reads a backup of this editor or a JSON Resume. Gives { data, kind }.
export function readJson(text, current) {
  let json;
  try { json = JSON.parse(text); } catch { throw new Error("This file is not JSON. Choose a backup from this editor or a JSON Resume file."); }
  json = safe(json, isResume(json));
  if (json?.format === "cv-site" && json.data && typeof json.data === "object") {
    const data = {};
    for (const file of Object.keys(FILES)) {
      const list = PANELS.some((p) => p.file === file && p.kind === "list"), value = json.data[file];
      if (value === undefined || value === null || value === false) data[file] = current[file];
      else if (Array.isArray(value) !== list || typeof value !== "object") throw new Error(`“${file}” in this file does not have the expected form.`);
      else data[file] = value;
    }
    data.fonts = current.fonts;
    return { data, kind: "backup" };
  }
  if (isResume(json)) return { data: fromResume(json, current), kind: "resume" };
  throw new Error("This JSON is neither a backup from this editor nor a JSON Resume file.");
}

// What changed in a file, in a few words.
export function describe(file, before, after) {
  const panel = PANELS.find((p) => p.file === file && p.kind === "list");
  if (file === "custom") { const ids = new Set([...Object.keys(before || {}), ...Object.keys(after || {})]); return [...ids].filter((id) => !same(before?.[id], after?.[id])).join(", "); }
  if (!panel) return Object.keys({ ...before, ...after }).filter((k) => !same(before?.[k], after?.[k])).map((k) => k.replace(/_/g, " ")).join(", ");
  const key = (i) => i.id || panel.name(i) || "", old = new Map((before || []).map((i) => [key(i), i])), now = new Map((after || []).map((i) => [key(i), i]));
  const added = [...now.keys()].filter((k) => !old.has(k)).length, gone = [...old.keys()].filter((k) => !now.has(k)).length;
  const edited = [...now].filter(([k, i]) => old.has(k) && !same(old.get(k), i)).length, kept = [...old.keys()].filter((k) => now.has(k)).join("\n"), order = [...now.keys()].filter((k) => old.has(k)).join("\n");
  return [added && `${added} added`, gone && `${gone} deleted`, edited && `${edited} edited`, kept !== order && "new order"].filter(Boolean).join(", ");
}
