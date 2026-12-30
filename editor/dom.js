// Small helpers for building the page: elements, icons, sorting by dragging, and messages.

export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [name, value] of Object.entries(props || {})) {
    if (value === undefined || value === null || value === false) continue;
    if (name.startsWith("on")) el.addEventListener(name.slice(2), value);
    else if (name === "class") el.className = value;
    else if (name === "value" || name === "checked") el[name] = value;
    else el.setAttribute(name, value === true ? "" : value);
  }
  el.append(...children.flat(9).filter((c) => c !== undefined && c !== null && c !== false));
  return el;
}

export function icon(name) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"), use = document.createElementNS("http://www.w3.org/2000/svg", "use");
  svg.setAttribute("class", "icon"); svg.setAttribute("aria-hidden", "true"); use.setAttribute("href", `#e-${name}`); svg.append(use);
  return svg;
}

// Lets people drag the rows of a list by their handles, or move them with the arrow keys.
export function sortable(list, move) {
  const rows = () => [...list.children].filter((r) => r.hasAttribute("data-row"));
  list.addEventListener("keydown", (event) => {
    const handle = event.target.closest(".handle"), row = handle?.closest("[data-row]");
    if (!row || row.parentElement !== list || !["ArrowUp", "ArrowDown"].includes(event.key)) return;
    event.preventDefault();
    const all = rows(), from = all.indexOf(row), to = from + (event.key === "ArrowUp" ? -1 : 1);
    if (to >= 0 && to < all.length) move(from, to, true);
  });
  list.addEventListener("pointerdown", (event) => {
    const handle = event.target.closest(".handle"), row = handle?.closest("[data-row]");
    if (!row || row.parentElement !== list || handle.disabled || event.button) return;
    event.preventDefault();
    const all = rows(), from = all.indexOf(row), boxes = all.map((r) => r.getBoundingClientRect());
    let scroller = list; while (scroller.parentElement && !/auto|scroll/.test(getComputedStyle(scroller).overflowY)) scroller = scroller.parentElement;
    const start = event.clientY, scrolled = scroller.scrollTop;
    let to = from, y = start, frame;
    handle.setPointerCapture(event.pointerId);
    list.classList.add("sorting"); row.classList.add("dragged");
    const place = () => {
      const by = y - start + scroller.scrollTop - scrolled, middle = boxes[from].top + boxes[from].height / 2 + by;
      to = all.filter((_, i) => i !== from && boxes[i].top + boxes[i].height / 2 < middle).length;
      row.style.transform = `translateY(${by}px)`;
      all.forEach((r, i) => { if (i !== from) r.style.transform = i > from && i <= to ? `translateY(${-boxes[from].height}px)` : i < from && i >= to ? `translateY(${boxes[from].height}px)` : ""; });
    };
    const scroll = () => {
      const box = scroller.getBoundingClientRect(), edge = 56, speed = y < box.top + edge ? y - box.top - edge : y > box.bottom - edge ? y - box.bottom + edge : 0;
      if (speed) { scroller.scrollTop += speed / 4; place(); }
      frame = requestAnimationFrame(scroll);
    };
    const drag = (e) => { y = e.clientY; place(); };
    const drop = (e) => {
      cancelAnimationFrame(frame);
      handle.removeEventListener("pointermove", drag); handle.removeEventListener("pointerup", drop); handle.removeEventListener("pointercancel", drop);
      list.classList.remove("sorting"); row.classList.remove("dragged"); all.forEach((r) => { r.style.transform = ""; });
      // The list is drawn again after the touch has ended; otherwise the browser would ignore the next tap.
      if (e.type === "pointerup" && to !== from) setTimeout(() => move(from, to), 30);
    };
    handle.addEventListener("pointermove", drag); handle.addEventListener("pointerup", drop); handle.addEventListener("pointercancel", drop);
    scroll();
  });
}

// A short message at the foot of the page, with an optional button.
let timer;
export function toast(message, action, run) {
  const box = document.querySelector("#toast");
  clearTimeout(timer);
  box.replaceChildren(h("span", {}, message), ...(action ? [h("button", { type: "button", class: "quiet", onclick: () => { box.replaceChildren(); run(); } }, action)] : []));
  timer = setTimeout(() => box.replaceChildren(), action ? 9000 : 5000);
}
