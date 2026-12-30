"use strict";

document.documentElement.classList.add("js");

const viewer = document.querySelector("#scan-stage");
const caption = document.querySelector("#view-caption");
const viewOptions = document.querySelectorAll("[data-view]");

function changeView(mode) {
  viewer.dataset.mode = mode;
  caption.textContent = caption.dataset[mode];
  for (const option of viewOptions) {
    option.setAttribute("aria-pressed", String(option.dataset.view === mode));
  }
}

for (const option of viewOptions) {
  option.addEventListener("click", () => changeView(option.dataset.view));
}

const filters = document.querySelectorAll("[data-filter]");
const papers = document.querySelectorAll(".papers li");
const resultStatus = document.querySelector("#filter-status");

for (const filter of filters) {
  filter.addEventListener("click", () => {
    const kind = filter.dataset.filter;
    let count = 0;
    for (const paper of papers) {
      paper.hidden = kind !== "all" && paper.dataset.kind !== kind;
      if (!paper.hidden) count++;
    }
    for (const option of filters) {
      option.setAttribute("aria-pressed", String(option === filter));
    }
    resultStatus.textContent = count + (count === 1 ? " publication shown." : " publications shown.");
  });
}

const menu = document.querySelector(".menu-toggle");
const nav = document.querySelector("#site-nav");
const navAnchors = Array.from(nav.querySelectorAll('a[href^="#"]'));

function setMenu(open) {
  menu.setAttribute("aria-expanded", String(open));
  nav.classList.toggle("is-open", open);
}

menu.addEventListener("click", () => setMenu(!nav.classList.contains("is-open")));
nav.addEventListener("click", (event) => {
  if (event.target.closest("a")) setMenu(false);
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && nav.classList.contains("is-open")) {
    setMenu(false);
    menu.focus();
  }
});

const sections = navAnchors.map((anchor) => document.querySelector(anchor.hash));
const header = document.querySelector(".site-header");
function markCurrentSection() {
  const threshold = header.offsetHeight + Math.min(170, window.innerHeight * 0.2);
  let active = sections[0];
  for (const section of sections) {
    if (section.getBoundingClientRect().top <= threshold) active = section;
  }
  if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2) {
    active = sections[sections.length - 1];
  }
  for (const anchor of navAnchors) {
    if (anchor.hash === "#" + active.id) anchor.setAttribute("aria-current", "location");
    else anchor.removeAttribute("aria-current");
  }
}
let frameRequested = false;
function scheduleSectionUpdate() {
  if (frameRequested) return;
  frameRequested = true;
  requestAnimationFrame(() => {
    markCurrentSection();
    frameRequested = false;
  });
}
window.addEventListener("scroll", scheduleSectionUpdate, { passive: true });
window.addEventListener("resize", scheduleSectionUpdate);
window.addEventListener("hashchange", scheduleSectionUpdate);
markCurrentSection();

// The CV pages link to single projects; open the folded list when the target is inside it.
function revealTarget() {
  const target = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)));
  const folded = target && target.closest("details:not([open])");
  if (!folded) return;
  folded.open = true;
  target.scrollIntoView();
}
window.addEventListener("hashchange", revealTarget);
revealTarget();

// The PDF and Word buttons of the CV pages.
const base = document.body.dataset.base;

for (const button of document.querySelectorAll("[data-print]")) {
  button.addEventListener("click", () => {
    const title = document.title;
    // Browsers suggest the title of the page as the name of the PDF.
    document.title = document.body.dataset.name + (button.dataset.print === "short" ? " CV short" : " CV");
    window.addEventListener("afterprint", () => { document.title = title; }, { once: true });
    window.print();
  });
}

// The short CV has one page. If it got too long, print it with smaller text, down to 8 points.
const printStyles = document.querySelector('link[media="print"]');
if (printStyles && document.querySelector(".cv-body:not(.full)")) {
  window.addEventListener("beforeprint", () => {
    const root = document.documentElement, main = document.querySelector("main"), mm = 96 / 25.4;
    const [width, height] = document.body.dataset.paper === "a4" ? [210 * mm, 297 * mm] : [816, 1056];
    const room = height - 22 * mm;
    root.style.removeProperty("--short-size");
    // Lay the page out as on paper for a moment, only to measure it.
    printStyles.media = "all";
    main.style.width = Math.ceil(width - 28 * mm) + "px";
    let size = parseFloat(getComputedStyle(root).getPropertyValue("--short-size"));
    while (main.getBoundingClientRect().height > room && size > 8) {
      size = Math.max(8, Math.round(size * 10 - 1) / 10);
      root.style.setProperty("--short-size", size + "pt");
    }
    printStyles.media = "print";
    main.style.width = "";
  });
}

for (const button of document.querySelectorAll("[data-word]")) {
  button.addEventListener("click", async () => {
    if (button.getAttribute("aria-busy") === "true") return;
    const buttons = button.closest(".downloads");
    buttons.parentElement.querySelector(".download-note")?.remove();
    button.setAttribute("aria-busy", "true");
    try {
      const [{ downloadWord }, data] = await Promise.all([import(base + "assets/word.js"), fetch(base + "assets/cv-data.json").then((r) => r.json())]);
      await downloadWord(data.data, button.dataset.word, data.address);
    } catch (error) {
      const note = document.createElement("p");
      note.className = "download-note";
      note.setAttribute("role", "alert");
      note.textContent = "The Word file could not be made. " + error.message;
      buttons.parentElement.append(note);
    }
    button.removeAttribute("aria-busy");
  });
}
