// The CV editor: starts everything, and connects the forms, the preview and the buttons.
import { h, icon, toast } from "./dom.js";
import { PANELS, SITE_PANELS, FLAGS, customPanel, slug } from "./schema.js";
import { createStore, finished } from "./store.js";
import { fields, listPanel, sectionsPanel, designPanel } from "./forms.js";
import { createRenderer, createPreview, printDraft } from "./preview.js";
import { settings, check, publish, tokenPage } from "./github.js";
import { dataFiles, zipped, save, backup, readJson, describe } from "./files.js";
import { toResume } from "./resume.js";
import { library } from "../assets/libraries.js";
import { downloadWord, fileName } from "../assets/word.js";

const $ = (selector) => document.querySelector(selector);
const base = document.body.dataset.base;
const plural = (n, word, many = `${word}s`) => `${n} ${n === 1 ? word : many}`;

start().catch((error) => { $("#loading").replaceChildren(h("p", {}, "The editor could not start."), h("p", {}, error.message), h("button", { type: "button", class: "solid", onclick: () => location.reload() }, "Try again")); });

async function start() {
  const [answer, liquidjs] = await Promise.all([fetch(`${base}assets/cv-data.json?now=${Date.now()}`, { cache: "no-store" }), library("liquid")]);
  if (!answer.ok) throw new Error(`The data of the site could not be loaded (${answer.status}).`);
  const bundle = await answer.json(), render = await createRenderer(bundle, liquidjs);
  const store = createStore(bundle.data, { key: `cv-editor/${bundle.repository}/draft`, revision: bundle.revision });
  const github = settings(bundle);

  // --- Which form is open
  let panelId = "experience", open = null;
  const opened = new Set();
  const titleOf = (id) => PANELS.find((p) => p.id === id)?.title || [...(store.draft.sections.full || []), ...(store.draft.sections.short || [])].find((s) => s.id === id)?.title || id;
  const customs = () => Object.keys(store.draft.custom || {}).map((id) => customPanel(id, titleOf(id)));
  const panels = () => [...PANELS, ...customs(), ...SITE_PANELS];
  const panel = () => panels().find((p) => p.id === panelId) || PANELS[1];
  const listOf = (p) => p.list ? (store.draft.custom[p.list] ||= []) : (store.draft[p.file] ||= []);

  const preview = createPreview({
    frame: $("#page"), desk: $("#desk"), status: $("#fit"), bundle, render,
    onPick: (ref) => { const [id, key] = ref.split("/"); if (!panels().some((p) => p.id === id)) return; if (matchMedia("(max-width: 899px)").matches) setPane("edit"); isNaN(key) ? show(id, null, false, false, ref) : show(id, Number(key), true); },
    onFit: async () => {
      const size = await preview.largestSize();
      if (!size) { toast("Too long for one page, even at 8 pt. Hide an entry from the short CV, or shorten a text."); return; }
      store.edit((d) => { d.theme.short_size = size; });
      toast(`Text size on paper set to ${size} pt.`, "Undo", () => store.undo());
    },
  });

  const ctx = {
    store, opened, get open() { return open; }, list: listOf, titleOf, newSection,
    show, refresh: () => drawForm(), typed: () => drawRail(), look: (view) => setView(view),
  };

  function show(id, index = null, focus = false, stay = false, field) {
    const other = id !== panelId;
    panelId = id; open = index;
    drawRail(); drawForm();
    const p = panel(), scroller = $("#form");
    if (other && !stay) scroller.scrollTop = 0;
    const row = index !== null && scroller.querySelector(`[data-index="${index}"]`);
    if (row && !stay) {
      const box = row.getBoundingClientRect(), view = scroller.getBoundingClientRect();
      if (box.top < view.top || box.top > view.top + view.height * .5) scroller.scrollTop += box.top - view.top - 12;
      if (focus) row.querySelector(".entry-body input, .entry-body textarea")?.focus({ preventScroll: true });
    }
    if (field) { const spot = scroller.querySelector(`[data-field="${CSS.escape(field)}"]`); if (spot) { spot.scrollIntoView({ block: "center" }); spot.querySelector("input, textarea, select, summary")?.focus({ preventScroll: true }); } }
    // Show the page on which this is visible.
    const need = p.id === "portfolio" ? ["portfolio", false] : p.id === "news" ? ["short", false] : null;
    if (need && (preview.view !== need[0] || preview.paper)) setView(...need);
    else if (index !== null && !preview.shows(`${id}/${index}`)) { const item = listOf(p)[index], next = item?.short_cv ? "short" : item?.full_cv === false ? null : "full"; if (next && next !== preview.view) setView(next); }
    preview.pick(index !== null ? `${id}/${index}` : field, p.title);
  }

  // --- The list of forms
  function drawRail() {
    const button = (p) => { const n = p.kind === "list" ? (p.list ? store.draft.custom[p.list] : store.draft[p.file])?.length || 0 : null; return h("button", { type: "button", "aria-current": p.id === panelId ? "true" : undefined, onclick: () => show(p.id) }, h("span", {}, p.title), n !== null && h("span", { class: "count" }, String(n))); };
    $("#rail").replaceChildren(h("div", {}, PANELS.map(button), customs().map(button), h("button", { type: "button", class: "new", onclick: newSection }, icon("plus"), h("span", {}, "New section"))), h("div", {}, SITE_PANELS.map(button)));
  }

  function drawForm() {
    const p = panel(), keep = $("#form").scrollTop, title = p.custom
      ? h("div", { class: "rename" }, h("input", { type: "text", value: p.title, "aria-label": "Name of the section", oninput: (e) => store.type(`name/${p.list}`, (d) => { for (const v of ["short", "full"]) for (const s of d.sections[v] || []) if (s.id === p.list) s.title = e.target.value; }), onchange: drawRail }),
        h("button", { type: "button", class: "quiet danger", onclick: () => { store.edit((d) => { delete d.custom[p.list]; for (const v of ["short", "full"]) d.sections[v] = (d.sections[v] || []).filter((s) => s.id !== p.list); }); show("experience"); toast(`Deleted the section ${p.title}.`, "Undo", () => store.undo()); } }, icon("trash"), "Delete section"))
      : h("h2", {}, p.title);
    const body = p.kind === "list" ? listPanel(p, ctx) : p.kind === "sections" ? sectionsPanel(ctx) : p.kind === "design" ? designPanel(ctx) : h("div", { class: "panel" }, fields(p.fields, store.draft[p.file], p.id, ctx));
    $("#form").replaceChildren(h("header", {}, title, p.note && h("p", { class: "note" }, p.note)), body);
    $("#form").scrollTop = keep;
  }

  function newSection() {
    const box = dialog("Add a section", (close) => {
      const name = h("input", { type: "text", id: "new-name", placeholder: "Volunteering", required: true });
      return h("form", { method: "dialog", onsubmit: (e) => {
        e.preventDefault();
        const title = name.value.trim(); if (!title) return;
        const used = [...Object.keys(store.draft.custom), ...PANELS.map((p) => p.id)], first = slug(title) || "section";
        let id = first, n = 2; while (used.includes(id)) id = `${first}-${n++}`;
        store.edit((d) => { d.custom[id] = [{}]; (d.sections.full ||= []).push({ id, title }); (d.sections.short ||= []).push({ id, title, hidden: true }); });
        close(); show(`custom.${id}`, 0, true);
      } }, h("div", { class: "field" }, h("label", { for: "new-name" }, "Heading"), name, h("p", { class: "hint" }, "It appears at the end of the full CV. You can move it, or show it on the short CV, under “Sections”.")), h("div", { class: "dialog-buttons" }, h("button", { type: "button", class: "quiet", onclick: close }, "Cancel"), h("button", { class: "solid" }, "Add section")));
    });
    box.querySelector("input").focus();
  }

  // --- Top bar
  function drawStatus() {
    const changed = store.changed(), n = changed.length;
    $("#status").textContent = store.published && !n ? "Published. The site updates in a minute or two." : !n ? "No changes" : store.saved ? `${plural(n, "file")} changed, saved in this browser` : "This browser cannot save the draft. Download a backup before you close the page.";
    $("#status").classList.toggle("bad", n > 0 && !store.saved);
    $("#dot").hidden = !n;
    $("#reset").disabled = !n;
    $("#undo").disabled = !store.canUndo; $("#redo").disabled = !store.canRedo;
  }
  let waiting;
  store.on((what) => {
    if (what === "all") { if (!panels().some((p) => p.id === panelId)) panelId = "experience"; if (open !== null && open >= (listOf(panel()).length || 0)) open = null; drawRail(); drawForm(); }
    else if (what === "form") drawRail();
    clearTimeout(waiting); waiting = setTimeout(() => { preview.update(store.draft).then(drawStatus); }, what === "text" ? 60 : 0);
    drawStatus();
  });
  store.onOtherTab(() => toast("This draft was changed in another tab. Reload to continue from there.", "Reload", () => location.reload()));
  $("#undo").onclick = () => store.undo(); $("#redo").onclick = () => store.redo();
  $("#reset").onclick = () => { store.reset(); toast("Back to the data of the live site.", "Undo", () => store.undo()); };
  document.addEventListener("keydown", (e) => {
    if (!(e.ctrlKey || e.metaKey) || document.querySelector("dialog[open]")) return;
    const typing = e.target.matches("input:not([type=checkbox], [type=radio], [type=range], [type=color]), textarea"), key = e.key.toLowerCase();
    if (key === "s") { e.preventDefault(); store.save(); toast("Drafts are saved as you type. Use Publish to update the site."); }
    else if (key === "z" && !typing) { e.preventDefault(); e.shiftKey ? store.redo() : store.undo(); }
  });

  // --- Preview
  function setView(view, paper = preview.paper) {
    document.querySelectorAll("[name=view]").forEach((r) => { r.checked = r.value === view; });
    document.querySelectorAll("[name=mode]").forEach((r) => { r.checked = (r.value === "paper") === paper; });
    $("#mode").hidden = view === "portfolio";
    return preview.show(view, paper);
  }
  document.querySelectorAll("[name=view]").forEach((r) => r.addEventListener("change", () => { $("#desk").scrollTop = 0; setView(r.value, r.value === "portfolio" ? preview.paper : preview.paper || !$("#mode").hidden && preview.paper); }));
  document.querySelectorAll("[name=mode]").forEach((r) => r.addEventListener("change", () => { $("#desk").scrollTop = 0; setView(preview.view, r.value === "paper"); }));
  const setPane = (pane) => { document.body.dataset.pane = pane; document.querySelectorAll("[data-pane-button]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.paneButton === pane))); if (pane === "preview") preview.show(preview.view); };
  document.querySelectorAll("[data-pane-button]").forEach((b) => b.addEventListener("click", () => setPane(b.dataset.paneButton)));
  splitter();

  // --- Export
  const me = () => finished(store.draft).profile, nameFor = (view) => fileName(me().name, view), busy = async (run) => { document.body.classList.add("busy"); try { await run(); } catch (error) { toast(error.message); } document.body.classList.remove("busy"); };
  async function pdf(view) {
    // Safari on iPhone and iPad cannot print a page inside a page. There, the CV opens in a tab of its own.
    const tab = /iP(hone|ad|od)/.test(navigator.userAgent) || (/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1) ? window.open("", "_blank") : null;
    if (view === "short") {
      if (preview.view !== "short" || !preview.paper) await setView("short", true);
      if ($("#fit .bad")) {
        const size = await preview.largestSize();
        if (size) { store.edit((d) => { d.theme.short_size = size; }); toast(`Text size on paper set to ${size} pt, so that the short CV fits one page.`); await new Promise((r) => setTimeout(r, 150)); }
        else if (!await ask("Longer than one page", "The short CV does not fit one page, even with small text. You can hide entries from the short CV or shorten texts first.", "Export anyway")) { tab?.close(); return; }
      }
    }
    await printDraft({ bundle, render, data: store.draft, view, name: nameFor(view), tab });
  }
  const exports = {
    "pdf-short": () => pdf("short"), "pdf-full": () => pdf("full"),
    "word-short": async () => toast(`Saved ${await downloadWord(finished(store.draft), "short", bundle.address)}.`),
    "word-full": async () => toast(`Saved ${await downloadWord(finished(store.draft), "full", bundle.address)}.`),
    zip: async () => { save(zipped(await dataFiles(store, base)), "cv-data-files.zip", "application/zip"); toast("Saved cv-data-files.zip. Unpack it over the repository to update the site."); },
    json: () => { save(backup(store.draft), `cv-backup-${new Date().toLocaleDateString("en-CA")}.json`, "application/json"); toast("Saved a backup of everything in the editor."); },
    resume: () => { save(JSON.stringify(toResume(store.draft, bundle.address), null, 2), "resume.json", "application/json"); toast("Saved resume.json in the JSON Resume format."); },
  };
  menu($("#export"), $("#export-menu"), (choice) => busy(exports[choice]));

  // --- Import
  $("#import").onclick = () => {
    const file = h("input", { type: "file", accept: ".json,application/json", hidden: true, onchange: () => busy(async () => {
      const { data, kind } = readJson(await file.files[0].text(), store.draft);
      box.close(); store.replace(data); show("profile");
      toast(kind === "resume" ? "Imported a JSON Resume. Check the dates and the short CV." : "Imported the backup.", "Undo", () => store.undo());
    }) });
    const box = dialog("Import", (close) => h("div", {},
      h("p", {}, "This replaces your draft, not the live site. You can undo it."),
      h("div", { class: "choices" },
        h("button", { type: "button", onclick: () => file.click() }, h("b", {}, "Choose a JSON file"), h("span", {}, "A backup from this editor, or a JSON Resume file (resume.json)")),
        h("button", { type: "button", onclick: () => busy(async () => { const answer = await fetch(`${base}editor/starter.json`); if (!answer.ok) throw new Error("The blank CV could not be loaded."); const { data } = readJson(await answer.text(), store.draft); close(); store.replace(data); show("profile"); toast("This is a blank CV with examples.", "Undo", () => store.undo()); }) }, h("b", {}, "Start from a blank CV"), h("span", {}, "Example entries to write over, for a new copy of this site"))),
      file, h("div", { class: "dialog-buttons" }, h("button", { type: "button", class: "quiet", onclick: close }, "Cancel"))));
  };

  // --- Publish
  $("#publish").onclick = () => github.token ? publishDialog() : settingsDialog(true);
  function settingsDialog(thenPublish) {
    dialog("GitHub settings", (close) => {
      const input = (id, label, value, more = {}) => { const box = h("input", { type: "text", id, value, spellcheck: "false", autocomplete: "off", ...more }); return [box, h("div", { class: `field${more.half ? " half" : ""}` }, h("label", { for: id }, label), box)]; };
      const [repository, a] = input("g-repo", "Repository", github.repository, { placeholder: "owner/name", required: true }), [branch, b] = input("g-branch", "Branch", github.branch, { required: true });
      const [token, c] = input("g-token", "Fine-grained personal access token", github.token, { type: "password", required: true, placeholder: "github_pat_…" });
      const remember = h("input", { type: "checkbox", checked: github.remembered }), message = h("p", { class: "message", role: "alert" }), go = h("button", { class: "solid" }, thenPublish ? "Check and continue" : "Check and save");
      const link = h("a", { href: tokenPage(github.repository), target: "_blank", rel: "noreferrer" }, "Make a token on GitHub");
      repository.addEventListener("input", () => { link.href = tokenPage(repository.value.trim()); });
      c.append(h("p", { class: "hint" }, link, " with the permission already chosen. There, pick “Only select repositories” and this repository."));
      return h("form", { onsubmit: async (e) => {
        e.preventDefault(); message.textContent = ""; go.disabled = true; go.textContent = "Checking…";
        const config = { repository: repository.value.trim().replace(/^https:\/\/github\.com\//, "").replace(/\.git$|\/$/g, ""), branch: branch.value.trim(), token: token.value.trim(), remember: remember.checked };
        try { await check(config); github.save(config); close(); thenPublish ? publishDialog() : toast("GitHub settings saved."); }
        catch (error) { message.textContent = error.message; go.disabled = false; go.textContent = "Check again"; }
      } },
      h("div", { class: "pair" }, a, b), c,
      h("div", { class: "field" }, h("label", { class: "tick" }, remember, h("span", {}, "Remember the token in this browser")), h("p", { class: "hint" }, `Without this, it is forgotten when you close the tab. With it, every page under ${location.host} could read it, so use it only on your own computer.`)),
      message, h("div", { class: "dialog-buttons" }, github.token && h("button", { type: "button", class: "quiet danger", onclick: () => { github.forget(); close(); toast("The token is removed from this browser."); } }, "Forget the token"), h("button", { type: "button", class: "quiet", onclick: close }, "Cancel"), go));
    });
  }
  function publishDialog() {
    const files = store.changed(), now = finished(store.draft), before = finished(store.base);
    const hidden = PANELS.filter((p) => p.flags?.length).flatMap((p) => now[p.file].filter((i) => p.flags.every((k) => !(i[k] ?? FLAGS[k].on)))).length;
    if (!files.length) { dialog("Publish", (close) => h("div", {}, h("p", {}, "There is nothing to publish: the draft is the same as the live site."), h("div", { class: "dialog-buttons" }, h("button", { type: "button", class: "quiet", onclick: () => { close(); settingsDialog(false); } }, "GitHub settings"), h("button", { type: "button", class: "solid", onclick: close }, "Close")))); return; }
    dialog("Publish", (close) => {
      const note = h("input", { type: "text", id: "p-note", value: `Update ${files.length > 3 ? "the CV" : files.join(", ")}`, maxlength: 120, required: true }), message = h("div", { class: "message", role: "alert" }), go = h("button", { class: "solid" }, "Publish");
      const run = async (replace) => {
        message.replaceChildren(); go.disabled = true; go.textContent = "Publishing…";
        try {
          const result = await publish({ repository: github.repository, branch: github.branch, token: github.token }, store, note.value.trim() || "Update the CV", { replace });
          store.markPublished(result.sha, result.data); drawStatus(); close(); publishedDialog(result);
        } catch (error) {
          go.disabled = false; go.textContent = "Publish";
          message.replaceChildren(...(error.conflicts ? [h("p", {}, `GitHub has newer versions of ${error.conflicts.map((f) => `${f}.yml`).join(", ")}, changed after you started this draft.`), h("button", { type: "button", class: "quiet danger", onclick: () => run(true) }, "Publish mine and replace them")]
            : [h("p", {}, error.message), ...([401, 403, 404].includes(error.status) ? [h("button", { type: "button", class: "quiet", onclick: () => { close(); settingsDialog(true); } }, "Open the GitHub settings")] : [])]));
        }
      };
      return h("form", { onsubmit: (e) => { e.preventDefault(); run(false); } },
        h("p", {}, "This makes one commit on ", h("b", {}, github.branch), " in ", h("b", {}, github.repository), ". ", h("button", { type: "button", class: "inline", onclick: () => { close(); settingsDialog(true); } }, "Change")),
        h("dl", { class: "changes" }, files.map((f) => h("div", {}, h("dt", {}, `${f}.yml`), h("dd", {}, describe(f, before[f], now[f]) || "edited")))),
        hidden > 0 && h("p", { class: "hint" }, `${plural(hidden, "entry", "entries")} ${hidden === 1 ? "is" : "are"} hidden on every page, but still in the public data files.`),
        h("div", { class: "field" }, h("label", { for: "p-note" }, "Message for the history"), note), message,
        h("div", { class: "dialog-buttons" }, h("button", { type: "button", class: "quiet", onclick: close }, "Cancel"), go));
    });
  }
  function publishedDialog(result) {
    const live = h("p", { role: "status" }, "GitHub is building the site. This usually takes a minute or two.");
    const box = dialog("Published", (close) => h("div", {}, h("p", {}, `${plural(result.files.length, "file")} in one commit: `, h("a", { href: result.url, target: "_blank", rel: "noreferrer" }, result.sha.slice(0, 7))), live, result.lostComments.length > 0 && h("p", { class: "hint" }, `Comments between the entries of ${result.lostComments.map((f) => `${f}.yml`).join(", ")} are not kept. The ones at the top of the file are.`), h("div", { class: "dialog-buttons" }, h("a", { class: "quiet", href: base, target: "_blank" }, "Open the site"), h("button", { type: "button", class: "solid", onclick: close }, "Close"))));
    watchLive(result.sha, () => { if (box.isConnected) live.textContent = "The new version is live."; else toast("The new version is live."); });
  }
  // Asks the site for its version until it is the published one.
  function watchLive(sha, done, tries = 40) {
    setTimeout(async () => {
      const now = await fetch(`${base}assets/cv-data.json?now=${Date.now()}`, { cache: "no-store" }).then((r) => r.json()).catch(() => ({}));
      if (now.revision === sha) { store.markLive(); drawStatus(); done(); } else if (tries > 0) watchLive(sha, done, tries - 1);
    }, 6000);
  }

  // --- Go
  $("#loading").remove(); $("#app").hidden = false;
  drawRail(); drawForm(); drawStatus(); setPane("edit");
  await preview.update(store.draft); await setView("short", true);
  if (store.published) watchLive(store.published.commit, () => toast("The version you published is live."));
  for (const note of store.notes) dialog("The live site changed", (close) => h("div", {}, h("p", {}, note), h("div", { class: "dialog-buttons" }, h("button", { type: "button", class: "quiet", onclick: () => { close(); store.reset(); } }, "Use the live data"), h("button", { type: "button", class: "solid", onclick: close }, "Keep my draft"))));
  document.documentElement.dataset.ready = "true";
}

// --- Small parts of the page
function dialog(title, content) {
  const id = `d${Date.now()}`, box = h("dialog", { "aria-labelledby": id }), close = () => box.close();
  box.append(h("h2", { id }, title), content(close));
  box.addEventListener("close", () => box.remove());
  box.addEventListener("pointerdown", (e) => { if (e.target !== box) return; const b = box.getBoundingClientRect(); if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) close(); });
  document.body.append(box); box.showModal();
  return box;
}
const ask = (title, text, yes) => new Promise((answer) => { const box = dialog(title, (close) => h("div", {}, h("p", {}, text), h("div", { class: "dialog-buttons" }, h("button", { type: "button", class: "quiet", onclick: () => { answer(true); close(); } }, yes), h("button", { type: "button", class: "solid", onclick: close }, "Go back")))); box.addEventListener("close", () => answer(false)); });

function menu(button, list, choose) {
  const items = () => [...list.querySelectorAll("button")], show = (open) => { list.hidden = !open; button.setAttribute("aria-expanded", String(open)); if (open) items()[0].focus(); };
  button.addEventListener("click", () => show(list.hidden));
  list.addEventListener("click", (e) => { const item = e.target.closest("[data-export]"); if (item) { show(false); button.focus(); choose(item.dataset.export); } });
  list.addEventListener("keydown", (e) => { const all = items(), at = all.indexOf(document.activeElement); if (["ArrowDown", "ArrowUp"].includes(e.key)) { e.preventDefault(); all[(at + (e.key === "ArrowDown" ? 1 : -1) + all.length) % all.length].focus(); } if (e.key === "Escape") { show(false); button.focus(); } });
  document.addEventListener("pointerdown", (e) => { if (!list.hidden && !list.contains(e.target) && !button.contains(e.target)) show(false); });
  list.addEventListener("focusout", (e) => { if (e.relatedTarget && !list.contains(e.relatedTarget) && e.relatedTarget !== button) show(false); });
}

function splitter() {
  const bar = document.querySelector("#split"), app = document.querySelector("#app"), key = "cv-editor/width";
  const set = (width) => { const w = Math.round(Math.min(Math.max(width, 330), innerWidth - 480)); app.style.setProperty("--form", `${w}px`); bar.setAttribute("aria-valuenow", String(w)); try { localStorage.setItem(key, w); } catch { /* only a preference */ } };
  const form = document.querySelector("#form"), now = () => form.getBoundingClientRect().width;
  try { const kept = Number(localStorage.getItem(key)); if (kept) set(kept); } catch { /* only a preference */ }
  bar.addEventListener("pointerdown", (e) => { e.preventDefault(); bar.setPointerCapture(e.pointerId); const from = e.clientX, start = now(), drag = (m) => set(start + m.clientX - from), end = () => { bar.removeEventListener("pointermove", drag); document.body.classList.remove("resizing"); }; document.body.classList.add("resizing"); bar.addEventListener("pointermove", drag); bar.addEventListener("pointerup", end, { once: true }); bar.addEventListener("pointercancel", end, { once: true }); });
  bar.addEventListener("keydown", (e) => { const step = { ArrowLeft: -24, ArrowRight: 24 }[e.key]; if (step) { e.preventDefault(); set(now() + step); } });
}
