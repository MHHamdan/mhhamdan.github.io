// The draft: the data being edited, the data it started from, undo and redo, and saving it in this browser.
import { PANELS, FILES, slug } from "./schema.js";

const MEANS_SOMETHING_WHEN_FALSE = ["full_cv", "portfolio"];

// Leaves out empty fields and switches in their usual position, so that files stay tidy and comparisons are fair.
export function clean(value, key) {
  if (typeof value === "string") return value.replace(/\r\n?/g, "\n").replace(/[ \t]+$/gm, "").trim() || undefined;
  if (typeof value === "boolean") return MEANS_SOMETHING_WHEN_FALSE.includes(key) ? (value ? undefined : false) : value || undefined;
  if (Array.isArray(value)) { const kept = value.map((v) => clean(v)).filter((v) => v !== undefined); return kept.length ? kept : undefined; }
  if (value && typeof value === "object") { const kept = Object.entries(value).map(([k, v]) => [k, clean(v, k)]).filter(([, v]) => v !== undefined); return kept.length ? Object.fromEntries(kept) : undefined; }
  return value ?? undefined;
}
const sorted = (v) => Array.isArray(v) ? v.map(sorted) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sorted(v[k])])) : v;
const print = (value) => JSON.stringify(sorted(clean(value) ?? null));
export const same = (a, b) => print(a) === print(b);
const copy = (value) => JSON.parse(JSON.stringify(value));
// A short fingerprint of the data, to recognise a version of the site.
const mark = (text) => { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < text.length; i++) { const c = text.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } return `${(a >>> 0).toString(36)}-${(b >>> 0).toString(36)}-${text.length}`; };
const isEntry = (item) => Object.keys(item || {}).some((k) => !["id", "short_cv", "full_cv", "portfolio", "_ref"].includes(k));

// The data as it is published: tidy, and with a name for every entry that can be linked to.
// With refs, every entry also says where it comes from, for the preview.
export function finished(data, { refs = false } = {}) {
  const out = {};
  for (const [file, value] of Object.entries(data)) out[file] = value;
  const entries = (list, path) => (Array.isArray(list) ? list : []).map((item, i) => ({ ...clean(item), ...(refs && { _ref: `${path}/${i}` }) })).filter(isEntry);
  for (const panel of PANELS.filter((p) => p.kind === "list")) {
    out[panel.file] = entries(data[panel.file], panel.id);
    if (!panel.slugFrom) continue;
    const used = new Set(out[panel.file].map((i) => i.id).filter(Boolean));
    out[panel.file] = out[panel.file].map((item) => {
      if (item.id) return item;
      const start = slug(panel.slugFrom(item)) || panel.noun;
      let id = start, n = 2;
      while (used.has(id)) id = `${start}-${n++}`;
      used.add(id);
      return { id, ...item };
    });
  }
  out.custom = Object.fromEntries(Object.entries(data.custom || {}).map(([id, list]) => [id, entries(list, `custom.${id}`)]).filter(([, list]) => list.length));
  for (const file of ["profile", "portfolio", "pages", "theme", "sections"]) out[file] = clean(data[file]) || {};
  return out;
}

export function createStore(live, { key, revision }) {
  const listeners = [], elsewhere = [], past = [], future = [];
  let unsaved = false;
  let draft, base, published = null, last = { key: null, at: 0 }, timer;
  const notes = [];

  // --- Start: the live data, or the draft that this browser kept
  const kept = (() => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } })();
  const files = Object.keys(FILES);
  if (!kept?.draft) {
    base = copy(live); draft = copy(live);
  } else if (files.every((f) => same(kept.base[f], live[f]))) {
    base = copy(live); draft = kept.draft;
  } else if (kept.published?.before?.includes(mark(print(files.map((f) => live[f]))))) {
    base = kept.base; draft = kept.draft; published = kept.published; // the site is not rebuilt yet
  } else {
    base = copy(live); draft = copy(live);
    const both = [];
    for (const f of files) {
      if (same(kept.draft[f], kept.base[f])) continue; // not touched here: take what is live now
      draft[f] = kept.draft[f];
      if (!same(live[f], kept.base[f]) && !same(live[f], kept.draft[f])) both.push(f);
    }
    if (both.length) notes.push(`The live site changed after you started this draft, in the same place${both.length > 1 ? "s" : ""}: ${both.join(", ")}. You see your version. Publishing it replaces the newer one.`);
  }
  for (const f of files) if (draft[f] === undefined || draft[f] === null || draft[f] === false) draft[f] = live[f] ? copy(live[f]) : ["profile", "custom", "sections", "theme", "portfolio", "pages"].includes(f) ? {} : [];

  // --- Changes
  const save = () => {
    clearTimeout(timer); unsaved = false;
    try {
      if (!store.changed().length && !published) localStorage.removeItem(key);
      else localStorage.setItem(key, JSON.stringify({ draft, base, published, at: Date.now() }));
      store.saved = true;
    } catch { store.saved = false; }
  };
  const tell = (what) => { unsaved = true; clearTimeout(timer); timer = setTimeout(save, 300); for (const f of listeners) f(what); };
  const remember = (fieldKey) => {
    const now = Date.now();
    if (fieldKey && fieldKey === last.key && now - last.at < 2000) { last.at = now; return; }
    last = { key: fieldKey, at: now };
    past.push(JSON.stringify(draft)); if (past.length > 80) past.shift();
    future.length = 0;
  };
  const travel = (from, to) => { if (!from.length) return false; to.push(JSON.stringify(draft)); draft = JSON.parse(from.pop()); last = { key: null, at: 0 }; tell("all"); return true; };

  const store = {
    saved: true, notes,
    get draft() { return draft; },
    get base() { return base; },
    get published() { return published; },
    on: (listener) => listeners.push(listener),
    onOtherTab: (listener) => elsewhere.push(listener),
    // Typing in a field: changes that follow each other quickly are one step of undo.
    type(fieldKey, change) { remember(fieldKey); change(draft); tell("text"); },
    // Adding, deleting, moving, switching.
    edit(change) { remember(null); change(draft); tell("form"); },
    replace(data) { remember(null); draft = copy(data); for (const f of files) draft[f] ??= Array.isArray(live[f]) ? [] : {}; tell("all"); },
    reset() { store.replace(base); },
    undo: () => travel(past, future), redo: () => travel(future, past),
    get canUndo() { return past.length > 0; }, get canRedo() { return future.length > 0; },
    changed() { const now = finished(draft), before = finished(base); return files.filter((f) => !same(now[f], before[f])); },
    save,
    // After publishing, what was published is what later changes are compared with.
    markPublished(commit, data) { const version = (d) => mark(print(files.map((f) => d[f]))); published = { commit, at: Date.now(), before: [...new Set([...(published?.before || [version(live)]), version(base)])] }; base = copy(data); save(); tell("text"); },
    markLive() { published = null; save(); tell("text"); },
  };
  if (published && revision === published.commit) published = null;
  // Only write when there is something new, so that two open tabs do not undo each other's work.
  window.addEventListener("pagehide", () => { if (unsaved) save(); });
  window.addEventListener("storage", (event) => { if (event.key === key) for (const f of elsewhere) f(); });
  return store;
}
