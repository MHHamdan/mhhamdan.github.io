// The forms on the left, made from schema.js.
import { h, icon, sortable, toast } from "./dom.js";
import { FLAGS, BUILT_IN, slug } from "./schema.js";
import { contrast, isHex } from "../assets/color.js";
import { plainText } from "../assets/markdown.js";

let count = 0;
const grow = (box) => { box.style.height = "auto"; box.style.height = box.scrollHeight + 2 + "px"; };
const parse = (spec, value) => (spec.type === "year" && /^\d{4}$/.test(value)) || (spec.number && value !== "" && !isNaN(value)) ? Number(value) : value;

// ctx: { store, open, refresh(), focus(ref) } from main.js. path is the place of the value in the data, for undo.
export function fields(specs, target, path, ctx) {
  return h("div", { class: "fields" }, specs.map((spec) => spec.when && !spec.when(target) ? null : render(spec, target, `${path}/${spec.key}`, ctx)));
}

function labelled(spec, control, more = {}) {
  const id = `f${++count}`, hint = spec.hint && h("p", { class: "hint", id: `${id}h` }, spec.hint);
  control.id = id;
  if (hint) control.setAttribute("aria-describedby", hint.id);
  return h("div", { class: `field${spec.half ? " half" : ""}`, ...more }, h("label", { for: id }, spec.label), control, hint);
}

function render(spec, target, path, ctx) {
  const { store } = ctx, value = target[spec.key];
  const type = (change) => store.type(path, change), mark = { "data-field": path };
  switch (spec.type) {
    case "heading": return h("h3", { class: "divider" }, spec.label);
    case "area": {
      const box = h("textarea", { rows: spec.rows || 3, value: value ?? "", placeholder: spec.placeholder, oninput: () => { type(() => { target[spec.key] = box.value; }); grow(box); ctx.typed(); } });
      requestAnimationFrame(() => box.isConnected && grow(box));
      return labelled(spec, box, mark);
    }
    case "check": {
      const box = h("input", { type: "checkbox", checked: !!value, onchange: () => { store.edit(() => { target[spec.key] = box.checked; }); ctx.refresh(); } });
      return h("div", { class: "field", ...mark }, h("label", { class: "tick" }, box, h("span", {}, spec.label)), spec.hint && h("p", { class: "hint" }, spec.hint));
    }
    case "choice": {
      const options = typeof spec.options === "function" ? spec.options(store.draft) : spec.options, current = String(value ?? "");
      const box = h("select", { onchange: () => { store.edit(() => { target[spec.key] = parse(spec, box.value); }); ctx.refresh(); } },
        !options.some(([v]) => v === current) && h("option", { value: current }, current || "Choose…"), options.map(([v, name]) => h("option", { value: v }, name)));
      box.value = current;
      return labelled(spec, box, mark);
    }
    case "lines": return h("fieldset", { class: "field many", ...mark }, h("legend", {}, spec.label), many(spec, target, path, ctx), spec.hint && h("p", { class: "hint" }, spec.hint));
    case "table": return h("fieldset", { class: "field many", ...mark }, h("legend", {}, spec.label), many(spec, target, path, ctx), spec.hint && h("p", { class: "hint" }, spec.hint));
    case "group": {
      const filledIn = value && Object.values(value).some(Boolean);
      const inner = target[spec.key] ?? {};
      const attach = () => { target[spec.key] ??= inner; };
      const inside = Object.assign(Object.create(store), { type: (k, c) => store.type(k, () => { attach(); c(); }), edit: (c) => store.edit(() => { attach(); c(); }) });
      const body = fields(spec.fields, inner, path, { ...ctx, store: inside });
      return h("details", { class: "field group", open: spec.open || filledIn || ctx.opened.has(path), ontoggle: (e) => { e.target.open ? ctx.opened.add(path) : ctx.opened.delete(path); if (e.target.open) e.target.querySelectorAll("textarea").forEach(grow); }, ...mark }, h("summary", {}, icon("fold"), spec.label), body);
    }
    default: {
      const box = h("input", { type: spec.type === "url" ? "url" : "text", inputmode: spec.type === "year" || spec.number ? "numeric" : undefined, value: value ?? "", placeholder: spec.placeholder ?? (spec.type === "url" ? "https://" : undefined), spellcheck: spec.type === "url" || spec.slug ? "false" : undefined,
        oninput: () => { type(() => { target[spec.key] = parse(spec, box.value); }); ctx.typed(); },
        onchange: () => { if (spec.slug && box.value !== slug(box.value)) { box.value = slug(box.value); type(() => { target[spec.key] = box.value; }); } } });
      return labelled(spec, box, mark);
    }
  }
}

// A list inside an entry: short texts (type "lines") or small groups of fields (type "table").
function many(spec, target, path, ctx) {
  const { store } = ctx, holder = h("div"), simple = spec.type === "lines";
  const items = () => Array.isArray(target[spec.key]) ? target[spec.key] : [];
  const change = (run, focus) => { store.edit(() => { target[spec.key] = items(); run(target[spec.key]); }); draw(); if (focus !== undefined) holder.querySelectorAll("[data-row]")[focus]?.querySelector(focus === items().length - 1 || simple ? "textarea, input" : ".handle")?.focus(); };
  function draw() {
    const list = h("ol", { class: simple ? "lines" : "rows" }, items().map((item, i) => {
      const remove = h("button", { type: "button", class: "small", "aria-label": `Delete ${spec.label.toLowerCase()} ${i + 1}`, title: "Delete", onclick: () => { change((a) => a.splice(i, 1)); toast("Deleted.", "Undo", () => { store.undo(); }); } }, icon("trash"));
      const handle = h("button", { type: "button", class: "handle", "aria-label": `Move item ${i + 1}: drag, or use the arrow keys`, title: "Drag, or use the arrow keys" }, icon("drag"));
      if (simple) {
        const box = h("textarea", { rows: 1, value: item ?? "", "aria-label": `${spec.label} ${i + 1}`,
          oninput: () => { store.type(`${path}/${i}`, () => { target[spec.key][i] = box.value; }); grow(box); ctx.typed(); },
          onkeydown: (e) => { if (e.key === "Enter" && !spec.long) { e.preventDefault(); change((a) => a.splice(i + 1, 0, ""), i + 1); } } });
        requestAnimationFrame(() => box.isConnected && grow(box));
        return h("li", { "data-row": true }, handle, box, remove);
      }
      return h("li", { "data-row": true }, h("details", { open: ctx.opened.has(`${path}/${i}`), ontoggle: (e) => { e.target.open ? ctx.opened.add(`${path}/${i}`) : ctx.opened.delete(`${path}/${i}`); } },
        h("summary", {}, icon("fold"), h("span", {}, spec.name(item) || "New")), fields(spec.fields, item, `${path}/${i}`, { ...ctx, typed: () => { ctx.typed(); const label = list.children[i]?.querySelector("summary span"); if (label) label.textContent = spec.name(item) || "New"; }, refresh: draw })), h("div", { class: "row-tools" }, handle, remove));
    }));
    sortable(list, (from, to, keep) => { change((a) => a.splice(to, 0, a.splice(from, 1)[0])); if (keep) holder.querySelectorAll(".handle")[to]?.focus(); });
    holder.replaceChildren(list, h("button", { type: "button", class: "quiet add", onclick: () => { if (!simple) ctx.opened.add(`${path}/${items().length}`); change((a) => a.push(simple ? "" : {}), items().length); } }, icon("plus"), spec.add || "Add"));
  }
  draw();
  return holder;
}

// --- A list of entries, such as the roles
export function listPanel(panel, ctx) {
  const { store } = ctx, items = () => ctx.list(panel), flags = panel.flags.map((key) => [key, FLAGS[key]]);
  const add = (entry, at) => { store.edit(() => items().splice(at, 0, entry)); ctx.show(panel.id, at, true); };
  const blank = () => { const near = items()[panel.first ? 0 : items().length - 1] || {}; return { ...Object.fromEntries((panel.copies || []).filter((k) => near[k]).map((k) => [k, near[k]])), ...(panel.id === "news" && { date: new Date().toLocaleDateString("en-CA") }) }; };
  const list = h("ol", { class: "entries" }, items().map((item, i) => row(item, i)));
  function row(item, i) {
    const isOpen = ctx.open === i, title = () => plainText(panel.name(item) || "") || `New ${panel.noun}`, detail = () => panel.detail(item).filter(Boolean).join(", ");
    const head = h("button", { type: "button", class: "entry-name", "aria-expanded": String(isOpen), onclick: () => ctx.show(panel.id, isOpen ? null : i) }, h("span", { class: "title" }, title()), h("span", { class: "detail" }, detail()));
    const move = h("button", { type: "button", class: "handle", "aria-label": `Move ${title()}: drag, or use the arrow keys`, title: "Drag, or use the arrow keys" }, icon("drag"));
    const switches = flags.map(([key, flag]) => {
      const box = h("input", { type: "checkbox", checked: item[key] ?? flag.on, "aria-label": `Show ${title()} on the ${flag.name}`, onchange: () => { store.edit(() => { item[key] = box.checked; }); line.classList.toggle("off", !flags.some(([k, f]) => item[k] ?? f.on)); if (box.checked) offerSection(panel, key, ctx); } });
      return h("label", { class: "switch", title: `Show on the ${flag.name}` }, box);
    });
    const line = h("li", { "data-row": true, "data-index": i, class: `entry-row${isOpen ? " open" : ""}${flags.length && !flags.some(([k, f]) => item[k] ?? f.on) ? " off" : ""}` },
      h("div", { class: "entry-head" }, move, head, ...switches));
    if (isOpen) {
      const inner = { ...ctx, typed: () => { ctx.typed(); head.children[0].textContent = title(); head.children[1].textContent = detail(); } };
      line.append(h("div", { class: "entry-body" }, fields(panel.fields, item, `${panel.id}/${i}`, inner),
        h("div", { class: "entry-tools" },
          h("button", { type: "button", class: "quiet", onclick: () => { const twin = JSON.parse(JSON.stringify(item)); delete twin.id; const first = panel.fields.find((f) => f.key && f.type === "text" && !f.half)?.key; if (twin[first]) twin[first] += " (copy)"; add(twin, i + 1); toast(`Duplicated ${title()}.`); } }, icon("copy"), "Duplicate"),
          h("button", { type: "button", class: "quiet danger", onclick: () => { const name = title(); store.edit(() => items().splice(i, 1)); ctx.show(panel.id, null); toast(`Deleted ${name}.`, "Undo", () => store.undo()); } }, icon("trash"), "Delete"))));
    }
    return line;
  }
  sortable(list, (from, to, keep) => {
    const opened = ctx.open === null ? null : items()[ctx.open];
    store.edit(() => items().splice(to, 0, items().splice(from, 1)[0]));
    ctx.show(panel.id, opened ? items().indexOf(opened) : null, false, true);
    if (keep) document.querySelectorAll(".entries > .entry-row > .entry-head > .handle")[to]?.focus();
  });
  const plus = h("button", { type: "button", class: "quiet add", onclick: () => add(blank(), panel.first ? 0 : items().length) }, icon("plus"), `Add ${/^[aeiou]/.test(panel.noun) ? "an" : "a"} ${panel.noun}`);
  const find = items().length > 12 && h("input", { type: "search", class: "find", placeholder: `Find a ${panel.noun}`, "aria-label": `Find a ${panel.noun}`, oninput: (e) => { const words = e.target.value.toLowerCase().trim(); list.classList.toggle("filtered", !!words); [...list.children].forEach((r, i) => { r.hidden = !!words && !JSON.stringify(items()[i]).toLowerCase().includes(words); }); } });
  return h("div", { class: `panel flags-${flags.length}` },
    h("div", { class: "panel-tools" }, plus, find),
    items().length ? [flags.length > 0 && h("div", { class: "columns", "aria-hidden": "true" }, h("span", {}), flags.map(([, f]) => h("span", {}, f.title))), list] : h("p", { class: "empty" }, `Nothing here yet. This section stays off your CV until you add ${/^[aeiou]/.test(panel.noun) ? "an" : "a"} ${panel.noun}.`));
}

// An entry can only show where its section does: if that is missing or hidden, offer to add it.
function offerSection(panel, flag, ctx) {
  const view = { short_cv: "short", full_cv: "full" }[flag], id = panel.list || panel.id;
  if (!view) return;
  const list = ctx.store.draft.sections[view] ||= [], there = list.find((s) => s.id === id);
  if (there && !there.hidden) return;
  toast(`The ${FLAGS[flag].name} has no section “${there?.title || ctx.titleOf(id)}” yet.`, "Add it", () => ctx.store.edit((d) => { const now = d.sections[view].find((s) => s.id === id); now ? delete now.hidden : d.sections[view].push({ id, title: ctx.titleOf(id) }); ctx.look(view); }));
}

// --- Order, headings and visibility of the sections, for each CV
export function sectionsPanel(ctx) {
  const { store } = ctx, all = () => store.draft.sections;
  const side = (view, name) => {
    const list = h("ol", { class: "sections" }, (all()[view] || []).map((s, i) => {
      const box = h("input", { type: "checkbox", checked: !s.hidden, "aria-label": `Show ${s.title || s.id} on the ${name}`, onchange: () => { store.edit(() => { s.hidden = !box.checked; }); line.classList.toggle("off", s.hidden); } });
      const title = h("input", { type: "text", value: s.title ?? "", "aria-label": `Heading of ${s.id} on the ${name}`, oninput: () => { store.type(`sections/${view}/${s.id}`, () => { s.title = title.value; }); ctx.typed(); } });
      const line = h("li", { "data-row": true, class: s.hidden ? "off" : "" }, h("button", { type: "button", class: "handle", "aria-label": `Move ${s.title || s.id}: drag, or use the arrow keys`, title: "Drag, or use the arrow keys" }, icon("drag")), h("label", { class: "switch", title: `Show on the ${name}` }, box), title);
      return line;
    }));
    sortable(list, (from, to, keep) => { store.edit(() => all()[view].splice(to, 0, all()[view].splice(from, 1)[0])); ctx.refresh(); if (keep) document.querySelectorAll(`[data-view="${view}"] .handle`)[to]?.focus(); });
    const missing = [...BUILT_IN, ...Object.keys(store.draft.custom || {})].filter((id) => !(all()[view] || []).some((s) => s.id === id));
    const pick = missing.length > 0 && h("select", { "aria-label": `Add a section to the ${name}`, onchange: () => { const id = pick.value; store.edit(() => { (all()[view] ||= []).push({ id, title: ctx.titleOf(id) }); }); ctx.refresh(); } }, h("option", { value: "" }, "Add a section…"), missing.map((id) => h("option", { value: id }, ctx.titleOf(id))));
    return h("section", { "data-view": view }, h("h3", {}, view === "short" ? "Short CV" : "Full CV"), list, pick);
  };
  return h("div", { class: "panel" }, h("p", { class: "note" }, "Drag to reorder, untick to hide, and type to rename a heading. Each CV has its own order."), h("div", { class: "both" }, side("short", "short CV"), side("full", "full CV")),
    h("button", { type: "button", class: "quiet add", onclick: ctx.newSection }, icon("plus"), "Add your own section"));
}

// --- Colour, fonts and paper
const SWATCHES = [["#bd412c", "Vermilion"], ["#a3324a", "Madder"], ["#7a4a9e", "Violet"], ["#2f5fa8", "Cobalt"], ["#17707a", "Petrol"], ["#3d7a3a", "Leaf"], ["#8a6100", "Ochre"], ["#4a4f57", "Slate"]];
export function designPanel(ctx) {
  const { store } = ctx, theme = store.draft.theme, fonts = store.draft.fonts || [];
  const colour = h("input", { type: "color", value: isHex(theme.accent) ? theme.accent : "#bd412c", "aria-label": "Pick any accent colour" }), code = h("input", { type: "text", class: "code", value: theme.accent ?? "", maxlength: 7, spellcheck: "false", "aria-label": "Accent colour as a code" }), advice = h("p", { class: "hint" });
  const advise = () => { const ratio = isHex(theme.accent) ? contrast(theme.accent, "#f9f9f6") : 0; advice.textContent = !ratio ? "Write a colour as # and six digits, such as #2f5fa8." : ratio < 3 ? "Light: it works for the logo and lines. Small text uses a darker shade of it, so it stays readable." : "Easy to see. Small text uses a slightly darker shade of it."; };
  const setColour = (value) => { store.type("theme/accent", () => { theme.accent = value; }); if (isHex(value)) colour.value = value; if (code.value !== value) code.value = value; swatches.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.colour === value.toLowerCase()))); advise(); ctx.typed(); };
  const swatches = h("div", { class: "swatches", role: "group", "aria-label": "Accent colours" }, SWATCHES.map(([hex, name]) => h("button", { type: "button", "data-colour": hex, "aria-label": name, title: name, "aria-pressed": String(theme.accent?.toLowerCase() === hex), style: `--c:${hex}`, onclick: () => setColour(hex) })));
  colour.addEventListener("input", () => setColour(colour.value)); code.addEventListener("input", () => setColour(code.value.trim().replace(/^(?=[\da-f]{6}$)/i, "#")));
  advise();
  const pairs = h("div", { class: "pairs", role: "radiogroup", "aria-label": "Fonts" }, fonts.map((f) => h("label", { style: `--text:${f.text};--head:${f.heading}` }, h("input", { type: "radio", name: "fonts", value: f.id, checked: (theme.fonts || fonts[0]?.id) === f.id, onchange: () => { store.edit(() => { theme.fonts = f.id; }); ctx.typed(); } }), h("span", { class: "sample" }, h("b", {}, f.name), h("span", {}, f.note)))));
  const size = (key, label, low, high, usual) => {
    const shown = h("output", {}, `${theme[key] ?? usual} pt`), box = h("input", { type: "range", min: low, max: high, step: .1, value: theme[key] ?? usual, oninput: () => { store.type(`theme/${key}`, () => { theme[key] = Number(box.value); }); shown.textContent = `${box.value} pt`; ctx.typed(); } });
    return h("div", { class: "field size", "data-field": `theme/${key}` }, h("label", {}, h("span", {}, label), shown, box));
  };
  const paper = h("div", { class: "segments", role: "radiogroup", "aria-label": "Paper" }, [["letter", "Letter"], ["a4", "A4"]].map(([v, name]) => h("label", {}, h("input", { type: "radio", name: "paper", value: v, checked: (theme.paper || "letter") === v, onchange: () => { store.edit(() => { theme.paper = v; }); ctx.typed(); } }), h("span", {}, name))));
  return h("div", { class: "panel" },
    h("h3", {}, "Accent colour"), swatches, h("div", { class: "colour" }, colour, code), advice,
    h("h3", {}, "Fonts"), pairs, h("p", { class: "hint" }, "Word files use Calibri, Cambria or Arial, which every computer can show."),
    h("h3", {}, "Paper"), paper,
    h("h3", {}, "Text size on paper"), size("short_size", "Short CV", 8, 10.5, 8.8), size("full_size", "Full CV", 8.5, 11.5, 9.6),
    h("h3", {}, "Logo"), fields([{ type: "area", key: "mark", label: "Drawing in the frame", rows: 2, hint: "An SVG path, 32 by 32. Leave it empty to use your initials." }], theme, "theme", ctx));
}
