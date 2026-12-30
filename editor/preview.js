// The page on the right. It renders the templates of the site itself (_includes/) with the draft, so what you
// see is what GitHub Pages will build. As "paper" it also loads the print styles and shows where pages end.
import { h } from "./dom.js";
import { blockHtml } from "../assets/markdown.js";
import { finished } from "./store.js";

const MM = 96 / 25.4, PAPER = { letter: [816, 1056], a4: [210 * MM, 297 * MM] }, SIDE = 14 * MM, EDGE = 11 * MM;
const TITLES = { short: "Short CV", full: "Full CV", portfolio: "Portfolio" };

export async function createRenderer(bundle, liquidjs) {
  const files = Object.fromEntries(await Promise.all(bundle.templates.map(async (name) => {
    const answer = await fetch(`${bundle.base}_includes/${name}`);
    if (!answer.ok) throw new Error(`The template ${name} could not be loaded (${answer.status}).`);
    return [name, await answer.text()];
  })));
  const engine = new liquidjs.Liquid({
    jekyllInclude: true, dynamicPartials: false, relativeReference: false, extname: "", timezoneOffset: 0, cache: true, root: [""], partials: [""], layouts: [""],
    fs: { sep: "/", dirname: () => "", resolve: (_, file) => file, exists: async (f) => f in files, existsSync: (f) => f in files, readFile: async (f) => files[f], readFileSync: (f) => files[f] },
  });
  const absolute = (value) => /^[a-z][a-z\d+.-]*:/i.test(value);
  const inside = (value) => absolute(value) ? value : bundle.base.replace(/\/$/, "") + (String(value).startsWith("/") ? "" : "/") + value;
  engine.registerFilter("markdownify", (value) => blockHtml(value));
  engine.registerFilter("relative_url", (value) => value === undefined || value === null ? value : inside(value));
  engine.registerFilter("absolute_url", (value) => new URL(inside(value ?? ""), bundle.address).href);
  const now = new Date().toISOString();
  return (template, data, { view, preview = false } = {}) => engine.renderFileSync(template, { site: { data, time: now, preview, baseurl: bundle.base.replace(/\/$/, "") }, page: { view, url: { short: "/", full: "/cv/", portfolio: "/projects/" }[view] } });
}

const page = (base, { print, extra = "" }) => `<!doctype html><html class="js" lang="en"><head><meta charset="utf-8">
${["assets/fonts/fonts.css", "assets/site.css", "assets/cv.css"].map((f) => `<link rel="stylesheet" href="${base}${f}">`).join("")}
<link rel="stylesheet" href="${base}assets/print.css" id="print" media="${print}">${extra}<style id="theme"></style></head><body><div id="icons"></div><main id="main"></main></body></html>`;
const soon = (promise, ms = 5000) => Promise.race([promise, new Promise((done) => { setTimeout(done, ms); })]);
const loaded = (frame) => new Promise((done) => { frame.onload = () => done(frame.contentDocument); });

export function createPreview({ frame, desk, status, bundle, render, onPick, onFit }) {
  let view = "short", paper = true, picked = null, seek = false, data, sheet = PAPER.letter, zoom = 1, drawing = 0;
  const ready = loaded(frame).then((doc) => {
    doc.addEventListener("click", (event) => {
      const link = event.target.closest("a"), ref = event.target.closest("[data-ref]")?.dataset.ref;
      if (event.target.closest("summary")) return;
      if (link) event.preventDefault();
      if (ref) onPick(ref);
    });
    doc.addEventListener("pointerover", (event) => { const now = event.target.closest("[data-ref]"); doc.querySelectorAll(".pointed").forEach((e) => e !== now && e.classList.remove("pointed")); now?.classList.add("pointed"); });
    return doc;
  });
  frame.srcdoc = page(bundle.base, { print: "not all", extra: `<link rel="stylesheet" href="${bundle.base}editor/paper.css">` });

  async function draw() {
    const turn = ++drawing, doc = await ready;
    if (turn !== drawing || !data) return;
    const full = finished(data, { refs: true }), onPaper = paper && view !== "portfolio";
    sheet = PAPER[full.theme.paper] || PAPER.letter;
    try {
      doc.querySelector("#theme").textContent = render("theme.html", full, { view });
      doc.querySelector("#icons").innerHTML = render("icons.html", full, { view });
      const body = render(`views/${view}.html`, full, { view, preview: true });
      doc.querySelector("#main").innerHTML = onPaper ? body : render("site-header.html", full, { view }) + body;
    } catch (error) {
      status.replaceChildren(h("span", { class: "bad" }, `The preview stopped: ${error.message.split("\n")[0]}`));
      return;
    }
    doc.querySelector("#print").media = onPaper ? "all" : "not all";
    doc.documentElement.classList.toggle("on-paper", onPaper);
    // Chrome rounds the width of the text up to a whole pixel when it prints.
    doc.documentElement.style.setProperty("--text-width", `${Math.ceil(sheet[0] - 2 * SIDE)}px`);
    await doc.fonts.ready;
    if (turn !== drawing) return;
    fit(); mark(seek); seek = false;
    // Pictures arrive later and change the height.
    doc.querySelectorAll("img").forEach((image) => image.complete || image.addEventListener("load", fit, { once: true }));
  }

  // Size and scale of the page on the desk
  function fit() {
    const doc = frame.contentDocument, onPaper = paper && view !== "portfolio", room = desk.clientWidth - (onPaper ? 56 : 0);
    const width = onPaper ? sheet[0] : Math.max(1180, room);
    zoom = Math.min(onPaper ? 1.25 : 1, room / width);
    frame.style.width = `${width}px`;
    frame.style.height = "0";
    const content = doc.querySelector("#main").getBoundingClientRect().height;
    const height = onPaper ? Math.max(sheet[1], Math.ceil(content + 2 * EDGE)) : Math.ceil(content);
    frame.style.height = `${height}px`;
    frame.style.transform = `scale(${zoom})`;
    frame.parentElement.style.cssText = `width:${width * zoom}px;height:${height * zoom}px`;
    desk.classList.toggle("web", !onPaper);
    doc.querySelectorAll(".page-end").forEach((e) => e.remove());
    if (onPaper) pages(doc, content); else status.replaceChildren(h("span", {}, view === "short" ? "As on the site, with the latest updates" : "As on the site"));
  }

  // Where the pages end. The short CV has one page; the full CV breaks before an entry that does not fit.
  function pages(doc, content) {
    const room = sheet[1] - 2 * EDGE, line = parseFloat(doc.defaultView.getComputedStyle(doc.documentElement).fontSize) * 1.34, end = (y, label, over) => doc.body.append(Object.assign(doc.createElement("div"), { className: `page-end${over ? " over" : ""}`, style: `top:${y}px${over ? `;height:${Math.max(0, content + EDGE - y)}px` : ""}`, innerHTML: `<span>${label}</span>` }));
    if (view === "short") {
      const left = room - content, count = Math.floor(Math.abs(left) / line) + (left < 0 ? 1 : 0), many = `${count} line${count === 1 ? "" : "s"}`;
      if (left < -.5) {
        end(EDGE + room, "The page ends here", true);
        status.replaceChildren(h("span", { class: "bad" }, `${many} too long for one page`), h("button", { type: "button", onclick: onFit }, "Fit to one page"));
      } else status.replaceChildren(h("span", {}, count ? `Fits one page, ${many} free` : "Fits one page, no line free"));
      return;
    }
    const top = doc.querySelector("#main").getBoundingClientRect().top, breaks = breakPoints(doc, room);
    breaks.forEach((y, i) => end(top + y, `Page ${i + 2}`));
    status.replaceChildren(h("span", {}, `${breaks.length + 1} page${breaks.length ? "s" : ""}`));
  }

  // The box around the part that is being edited
  function mark(scroll = true) {
    const doc = frame.contentDocument, zero = doc.body.getBoundingClientRect();
    doc.querySelectorAll(".picked").forEach((e) => e.remove());
    if (!picked) return;
    const parts = [...doc.querySelectorAll(`[data-ref="${CSS.escape(picked.ref)}"]`)].filter((e) => e.getClientRects().length);
    if (!parts.length) return;
    for (const part of parts) {
      const box = part.getBoundingClientRect(), pad = 5;
      const frameBox = doc.createElement("div");
      frameBox.className = "picked";
      frameBox.style.cssText = `left:${box.left - zero.left - pad}px;top:${box.top - zero.top - pad}px;width:${box.width + 2 * pad}px;height:${box.height + 2 * pad}px`;
      const label = doc.createElement("span"); label.textContent = picked.label; frameBox.append(label);
      doc.body.append(frameBox);
    }
    if (!scroll) return;
    const box = parts[0].getBoundingClientRect(), y = frame.parentElement.offsetTop + box.top * zoom, tall = desk.clientHeight;
    if (y < desk.scrollTop + 60 || y + Math.min(box.height * zoom, tall * .6) > desk.scrollTop + tall - 40) desk.scrollTo({ top: Math.max(0, y - tall * .28), behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }
  new ResizeObserver(() => { if (data && frame.contentDocument?.querySelector("#main")?.children.length) { fit(); mark(false); } }).observe(desk);

  return {
    get view() { return view; }, get paper() { return paper; },
    show(next, onPaper = paper) { view = next; paper = onPaper; seek = !!picked; return draw(); },
    update(next) { data = next; return draw(); },
    pick(ref, label) { picked = ref ? { ref, label } : null; seek = true; mark(); },
    shows: (ref) => !!frame.contentDocument?.querySelector(`[data-ref="${CSS.escape(ref)}"]`),
    // The largest text size at which the short CV fits one page, or null if even the smallest is too large.
    async largestSize(smallest = 8, largest = 10.5) {
      const doc = await ready, root = doc.documentElement, room = sheet[1] - 2 * EDGE, before = root.style.fontSize;
      let best = null;
      for (let size = Math.round(largest * 10); size >= Math.round(smallest * 10); size--) {
        root.style.setProperty("font-size", `${size / 10}pt`, "important");
        if (doc.querySelector("#main").getBoundingClientRect().height <= room - 4) { best = size / 10; break; }
      }
      root.style.fontSize = before;
      return best;
    },
  };
}

// Where new pages start. The text is laid out for a moment in columns as tall as a page: the browser breaks
// columns by the same rules as pages, so each part of the text tells on which page it will be.
function breakPoints(doc, room) {
  const main = doc.querySelector("#main"), width = main.clientWidth, gap = 60, zero = main.getBoundingClientRect().top;
  const parts = [...main.querySelectorAll(".cv-hero, .entry, .skills div, .sub, .note, .prose p, .prose h3, .interests li")].map((e) => ({ e, top: e.getBoundingClientRect().top - zero }));
  main.style.cssText = `width:${width}px;height:${room}px;columns:${width}px;column-gap:${gap}px;column-fill:auto`;
  const left = main.getBoundingClientRect().left, starts = [];
  for (const { e, top } of parts) {
    let done = 0;
    for (const box of e.getClientRects()) {
      const page = Math.floor((box.left - left + 1) / (width + gap));
      if (page > 0) starts[page] = Math.min(starts[page] ?? Infinity, top + done);
      done += box.height;
    }
  }
  main.style.cssText = "";
  return starts.filter((y) => y !== undefined);
}

// Prints a CV of the draft: the same page as on the site, in a hidden frame, or in the given tab.
export async function printDraft({ bundle, render, data, view, name, tab }) {
  document.querySelector("#printing")?.remove();
  const html = page(bundle.base, { print: "print" });
  let place, doc;
  if (tab) {
    tab.document.open(); tab.document.write(html); tab.document.close();
    [place, doc] = [tab, tab.document];
    await soon(Promise.all([...doc.querySelectorAll("link")].map((l) => l.sheet || new Promise((done) => { l.onload = l.onerror = done; }))));
  } else {
    const frame = h("iframe", { id: "printing", title: `${TITLES[view]} for printing`, sandbox: "allow-same-origin allow-modals", "aria-hidden": "true", tabindex: "-1" }), ready = loaded(frame);
    frame.srcdoc = html;
    document.body.append(frame);
    doc = await ready;
    place = frame.contentWindow;
  }
  const full = finished(data);
  doc.querySelector("#theme").textContent = render("theme.html", full, { view });
  doc.querySelector("#icons").innerHTML = render("icons.html", full, { view });
  doc.querySelector("#main").innerHTML = render(`views/${view}.html`, full, { view });
  doc.title = name;
  await soon(doc.fonts.ready);
  await soon(Promise.all([...doc.fonts].filter((f) => f.status === "loading").map((f) => f.loaded.catch(() => {}))));
  if (!tab) {
    // Browsers suggest the title as the name of the PDF.
    const title = document.title, restore = () => { document.title = title; };
    document.title = name;
    place.addEventListener("afterprint", restore, { once: true });
    setTimeout(restore, 60000);
  }
  place.focus();
  place.print();
}
