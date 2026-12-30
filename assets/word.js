// Makes real Word files (.docx) of the short and the full CV from the data in _data/. No HTML is converted:
// headings, bullets, links and the table are Word's own, in one column, so people and applicant tracking
// systems can both read them. The buttons on / and /cv/ and the editor's Export menu use this file.
import { pieces, plainText } from "./markdown.js";
import { strongShade, isHex } from "./color.js";
import { withoutFolders } from "./zip.js";
import { library } from "./libraries.js";

const INK = "20221F", MUTED = "535750", RULE = "C3C8BD";
const PAPER = { letter: { width: 12240, height: 15840 }, a4: { width: 11906, height: 16838 } };
// Text sizes are in half-points; margins and spaces in twentieths of a point.
const SETUP = {
  full: { margin: { top: 1080, bottom: 1080, left: 1224, right: 1224 }, body: 21, name: 2.5, tagline: 1.14, small: .9, section: 1.24, gap: 260, entry: 130, line: 264 },
  short: { margin: { top: 660, bottom: 580, left: 900, right: 900 }, body: 21, smallest: 16, name: 2.2, tagline: 1.12, small: .94, section: 1.14, gap: 112, entry: 42, line: 240 },
};
// How tall a line of each font is, as a share of its size.
const LINE = { Calibri: 1.221, Cambria: 1.173, Arial: 1.15 };
const KINDS = [["journal", "Journal articles"], ["conference", "Conference papers"], ["workshop", "Workshop papers"], ["preprint", "Preprints"]];

export const shown = (view) => (item) => view === "short" ? item.short_cv === true : item.full_cv !== false;
const list = (value) => Array.isArray(value) ? value : [];
const filled = (...parts) => parts.filter((p) => p !== undefined && p !== null && p !== "").join(", ");

export function fileName(name, view) {
  const base = String(name || "CV").normalize("NFC").replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "");
  return `${base}-CV${view === "short" ? "-short" : ""}`;
}

// The short CV takes the largest text size that keeps it on one page.
export async function wordFile(data, view, address = location.href) {
  const D = await library("docx"), set = SETUP[view];
  let body = set.body, made = build(D, data, view, address, body);
  while (view === "short" && made.height > made.room && body > set.smallest) made = build(D, data, view, address, --body);
  const bytes = withoutFolders(new Uint8Array(await D.Packer.toArrayBuffer(made.doc)));
  return new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
}

export function build(D, data, view, address, body) {
  const me = data.profile || {}, theme = data.theme || {}, setup = SETUP[view], scale = body / setup.body;
  const size = (share) => Math.round(body * share), space = (value) => Math.round(value * scale);
  const set = { ...setup, body, name: size(setup.name), tagline: size(setup.tagline), small: size(setup.small), section: size(setup.section), gap: space(setup.gap), entry: space(setup.entry) };
  const font = list(data.fonts).find((f) => f.id === theme.fonts) || list(data.fonts)[0] || {};
  const text = font.word || "Calibri", display = font.word_heading || text;
  const accent = strongShade(isHex(theme.accent) ? theme.accent : "#bd412c").slice(1).toUpperCase();
  const paper = PAPER[theme.paper] || PAPER.letter, width = paper.width - set.margin.left - set.margin.right;
  const right = [{ type: D.TabStopType.RIGHT, position: width }];

  // Adds up how tall the text will be, so that the short CV can be kept on one page.
  const pen = document.createElement("canvas").getContext("2d"), words = new WeakMap();
  let height = 0;
  const note = (piece, value, style) => { words.set(piece, { value: String(value ?? ""), ...style }); return piece; };
  const measure = (children, { size: points = set.body, bold, family = text, before = 0, after = 0, line = set.line, room = width }) => {
    let used = 0, lines = 1;
    for (const { value, bold: strong = bold, size: own = points } of children.map((c) => words.get(c)).filter(Boolean)) {
      pen.font = `${strong ? "bold " : ""}${own / 2}px ${family}, Carlito, Arial`;
      for (const word of value.split(/(?<=[\s–/-])/)) { const w = pen.measureText(word).width * 20; if (used + w > room && used) { lines++; used = 0; } used += w; }
    }
    height += lines * points * 10 * (LINE[family] || 1.2) * line / 240 + before + after;
  };

  // --- Pieces of text
  const run = (value, style = {}) => note(new D.TextRun({ text: String(value ?? ""), ...style }), value, style);
  const link = (value, url, style = {}) => {
    let target;
    try { target = new URL(url, address).href; } catch { return run(value, style); }
    return note(new D.ExternalHyperlink({ link: target, children: [new D.TextRun({ text: String(value ?? ""), style: "Hyperlink", ...style })] }), value, style);
  };
  const rich = (source, style = {}) => pieces(source).map((p) => ({ ...p, text: p.text.replace(/<[^>]+>/g, "").replace(/\s+/g, " ") })).filter((p) => p.text)
    .map((p) => { const s = { ...style, ...(p.bold && { bold: true }), ...(p.italic && { italics: true }) }; return p.href ? link(p.text, p.href, s) : run(p.text, s); });
  const named = (value, url, style) => url ? link(value, url, { color: INK, ...style }) : run(value, style);
  const date = (value) => new D.TextRun({ children: [new D.Tab(), String(value ?? "")], bold: false, color: MUTED, size: set.small });
  const mine = [me.name, ...list(me.name_variants)].filter(Boolean);
  const authors = (names) => {
    const found = mine.filter((n) => String(names || "").includes(n)).sort((a, b) => b.length - a.length)[0];
    if (!found) return [run(names)];
    const [before, ...after] = String(names).split(found);
    return [before && run(before), run(found, { bold: true, color: INK }), after.join(found) && run(after.join(found))].filter(Boolean);
  };
  const between = (items, make) => items.flatMap((item, i) => i ? [run("\u00a0\u00a0·  ", { color: MUTED }), ...[].concat(make(item))] : [].concat(make(item)));

  // --- Paragraphs
  const small = Math.round(set.entry * .35), tiny = Math.round(set.entry * .3);
  const para = (children, options = {}, shape = {}) => { const all = [].concat(children); measure(all, { after: small, ...shape }); return new D.Paragraph({ children: all, ...options }); };
  const section = (title) => para(run(title), { heading: D.HeadingLevel.HEADING_1 }, { size: set.section, bold: true, family: display, before: set.gap, after: Math.round(set.gap * .35) + 40 });
  const group = (title) => para(run(title), { heading: D.HeadingLevel.HEADING_3 }, { bold: true, before: set.entry * 1.4, after: tiny });
  // A line that ends with its date: the text turns to the next line before it reaches the date.
  const dated = (children, value, options = {}, shape = {}) => {
    const kept = value ? (String(value).length > 5 ? 1500 : 640) * scale : 0;
    return para([...[].concat(children), ...(value ? [date(value)] : [])], { ...options, ...(value && { tabStops: right, indent: { right: Math.round(kept) } }) }, { ...shape, room: width - kept });
  };
  const entry = (children, value) => dated(children, value, { heading: D.HeadingLevel.HEADING_2 }, { bold: true, before: set.entry, after: 0 });
  const details = (children, options) => para(children, { style: "Details", ...options }, { after: tiny });
  const point = (source) => para(rich(source), { style: "ListBullet" }, { after: 20, room: width - 300 });

  // --- Sections
  const make = {
    profile: () => [
      ...String(me.summary || "").split(/\n\s*\n/).filter((t) => t.trim()).map((t) => para(rich(t))),
      ...(list(me.interests).length ? [group(me.interests_title || "Research interests"), ...list(me.interests).map(point)] : []),
    ],
    experience: () => {
      const roles = list(data.experience).filter(shown(view)), earlier = view === "full" ? roles.filter((r) => r.earlier) : [];
      return [
        ...roles.filter((r) => !earlier.includes(r)).flatMap((r) => view === "short"
          ? [entry([run(r.role), ...(r.org ? [run(`, ${r.org}`, { bold: false, color: MUTED })] : [])], r.dates), ...(r.summary ? [para(rich(r.summary))] : [])]
          : [entry(run(r.role), r.dates), details(run(filled(r.org, r.place)), { keepNext: list(r.highlights).length > 0 }), ...list(r.highlights).map(point)]),
        ...(earlier.length ? [group("Earlier roles"), ...earlier.map((r) => dated([run(r.role, { bold: true }), run(filled("", r.org, r.place) && `, ${filled(r.org, r.place)}`)], r.dates))] : []),
        ...(view === "full" && me.mentoring ? [group("Mentoring"), para(rich(me.mentoring))] : []),
      ];
    },
    education: () => list(data.education).filter(shown(view)).flatMap((e) => view === "short"
      ? [entry([run(e.short || e.degree), ...(e.school ? [run(`, ${e.school}`, { bold: false, color: MUTED })] : [])], e.dates)]
      : [entry(run(e.degree), e.dates), details(run(e.school), { keepNext: list(e.notes).length > 0 }), ...list(e.notes).map((n) => para(rich(n)))]),
    publications: () => {
      const papers = list(data.publications).filter(shown(view));
      const paper = (p) => {
        const venue = view === "short" ? p.venue : p.venue_full || p.venue;
        const status = p.status || (view === "short" ? { journal: "Journal article", conference: "Conference paper", workshop: "Workshop paper", preprint: "Preprint" }[p.kind] : "");
        return [
          entry(named(p.title, p.url), p.year),
          ...(view === "short" ? [para([...authors(p.authors), run(". "), run([filled(venue), status].filter(Boolean).join(". "), { color: MUTED })])]
            : [details(authors(p.authors), { keepNext: true }), para([run([filled(venue, p.pages), status].filter(Boolean).join(". ") + "."), ...(p.code ? [run("  "), link("Code", p.code)] : [])])]),
        ];
      };
      if (view === "short") return papers.flatMap(paper);
      const byYear = (a, b) => String(b.year).localeCompare(String(a.year)), known = KINDS.map(([k]) => k);
      return [
        ...(me.citations ? [para(rich(me.citations))] : []),
        ...[...KINDS, ["", "Other publications"]].flatMap(([kind, title]) => { const some = papers.filter((p) => kind ? p.kind === kind : !known.includes(p.kind)).sort(byYear); return some.length ? [group(title), ...some.flatMap(paper)] : []; }),
      ];
    },
    projects: () => list(data.projects).filter(shown(view)).map((p) => para([named(p.name, p.url, { bold: true }), run(": "), ...rich(p.summary || p.description), ...(p.team && p.tag && view === "full" ? [run(` ${p.tag}`, { color: accent })] : [])])),
    awards: () => list(data.awards).filter(shown(view)).map((a) => dated([named(a.name, a.url, { bold: true }), ...(a.by ? [run(`, ${a.by}`)] : [])], a.year)),
    skills: () => [
      ...list(data.skills).filter(shown(view)).map((s) => para([run(`${s.group}: `, { bold: true }), run(s.items)])),
      ...(list(me.languages).length ? [para([run("Languages: ", { bold: true }), run(me.languages.map((l) => l.level ? `${l.name} (${l.level})` : l.name).join(", "))])] : []),
    ],
    certifications: () => {
      const items = list(data.certifications).filter(shown(view));
      if (!items.length) return [];
      if (view === "short") return [para(between(items, (c) => [named(c.short || c.name, c.url), run(`${c.by ? `, ${c.by}` : ""}${c.year ? ` (${c.year})` : ""}`)]))];
      return [certificateTable(items)];
    },
    courses: () => {
      const platforms = new Map();
      for (const c of list(data.courses).filter(shown(view))) platforms.set(c.platform || "", [...(platforms.get(c.platform || "") || []), c]);
      return [...platforms].map(([platform, courses]) => para([...(platform ? [run(`${platform}: `, { bold: true })] : []), ...between(courses, (c) => [...(c.url ? [link(plainText(c.name), c.url)] : rich(c.name)), ...(c.year ? [run(` (${c.year})`)] : [])])]));
    },
  };
  const custom = (id) => list(data.custom?.[id]).filter(shown(view)).flatMap((i) => [
    ...(i.title ? [entry([named(i.title, i.url), ...(view === "short" && i.org ? [run(`, ${i.org}`, { bold: false, color: MUTED })] : [])], i.dates)] : []),
    ...(i.org && view === "full" ? [details(run(i.org))] : []),
    ...(i.text ? [para(rich(i.text))] : []),
    ...(view === "full" ? list(i.points).map(point) : []),
  ]);
  function certificateTable(items) {
    const widths = [Math.round(width * .09), Math.round(width * .57)]; widths.push(width - widths[0] - widths[1]);
    const line = { style: D.BorderStyle.SINGLE, size: 4, color: RULE }, none = { style: D.BorderStyle.NONE, size: 0, color: "auto" };
    const cell = (children, i, style = "TableText") => new D.TableCell({ width: { size: widths[i], type: D.WidthType.DXA }, margins: { top: 40, bottom: 40, left: i ? 100 : 0, right: 60 }, children: [para(children, { style })] });
    return new D.Table({
      width: { size: width, type: D.WidthType.DXA }, columnWidths: widths, layout: D.TableLayoutType.FIXED,
      borders: { top: none, left: none, right: none, insideVertical: none, bottom: line, insideHorizontal: line },
      rows: [
        new D.TableRow({ tableHeader: true, cantSplit: true, children: ["Year", "Certificate", "Issued by"].map((t, i) => cell(run(t, { bold: true, color: MUTED }), i)) }),
        ...items.map((c) => new D.TableRow({ cantSplit: true, children: [cell(run(c.year ?? ""), 0), cell(named(c.name, c.url), 1), cell(run(filled(c.by, c.platform, c.taught_by && `${c.by || c.platform ? "taught" : "Taught"} by ${c.taught_by}`)), 2)] })),
      ],
    });
  }

  // --- The document
  const title = filled(me.name, me.degree), short = (url) => url.replace(/^(https?:\/\/|mailto:)(www\.)?/, "").replace(/\/$/, "");
  const contact = [
    me.location && [run(me.location)], me.phone && [link(me.phone, `tel:${me.phone.replace(/\s/g, "")}`)], me.email && [link(me.email, `mailto:${me.email}`)],
    ...list(me.links).filter((l) => l.url).map((l) => [link(short(l.url), l.url)]),
  ].filter(Boolean);
  const children = [
    para(run(title), { heading: D.HeadingLevel.TITLE }, { size: set.name, bold: true, family: display, after: 20 }),
    ...(me.tagline || me.headline ? [para(run(view === "short" ? me.tagline || me.headline : [me.headline, me.tagline].filter(Boolean).join(". ")), { style: "Tagline" }, { size: set.tagline, after: 40 })] : []),
    ...(contact.length ? [para(between(contact, (c) => c), { style: "Contact" }, { size: set.small, after: Math.round(set.gap * .4) })] : []),
    ...(view === "short" && me.lead ? [para(rich(me.lead))] : []),
  ];
  for (const s of list(data.sections?.[view]).filter((x) => !x.hidden)) {
    const content = make[s.id] ? make[s.id]() : custom(s.id);
    if (content.length) children.push(section(s.title), ...content);
  }

  const heading = (size, color, before, after, extra = {}) => ({ run: { font: display, size, bold: true, color }, paragraph: { spacing: { before, after }, keepNext: true, keepLines: true, ...extra } });
  const doc = new D.Document({
    title: `${title}, CV`, creator: me.name || "", lastModifiedBy: me.name || "", description: me.headline || "", keywords: list(me.interests).join(", "),
    styles: {
      default: {
        document: { run: { font: text, size: set.body, color: INK, language: { value: "en-US" } }, paragraph: { spacing: { line: set.line, after: small } } },
        title: heading(set.name, INK, 0, 20),
        heading1: heading(set.section, accent, set.gap, Math.round(set.gap * .35), { border: { bottom: { style: D.BorderStyle.SINGLE, size: 4, color: RULE, space: 2 } } }),
        heading2: { ...heading(set.body + (view === "full" ? 1 : 0), INK, set.entry, 0), run: { font: text, size: set.body + (view === "full" ? 1 : 0), bold: true, color: INK } },
        heading3: { ...heading(set.body, accent, Math.round(set.entry * 1.4), tiny), run: { font: text, size: set.body, bold: true, color: accent } },
        hyperlink: { run: { color: accent, underline: { type: D.UnderlineType.SINGLE, color: RULE } } },
      },
      paragraphStyles: [
        { id: "Tagline", name: "Tagline", basedOn: "Normal", next: "Normal", quickFormat: true, run: { size: set.tagline, color: MUTED }, paragraph: { spacing: { after: 40 } } },
        { id: "Contact", name: "Contact", basedOn: "Normal", next: "Normal", quickFormat: true, run: { size: set.small }, paragraph: { spacing: { after: Math.round(set.gap * .4) } } },
        { id: "Details", name: "Details", basedOn: "Normal", next: "Normal", quickFormat: true, run: { color: MUTED }, paragraph: { spacing: { after: tiny } } },
        { id: "TableText", name: "Table Text", basedOn: "Normal", quickFormat: true, paragraph: { spacing: { after: 0 } } },
        { id: "ListBullet", name: "List Bullet", basedOn: "Normal", quickFormat: true, paragraph: { spacing: { after: 20 }, numbering: { reference: "points", level: 0 } } },
      ],
    },
    numbering: { config: [{ reference: "points", levels: [{ level: 0, format: D.LevelFormat.BULLET, text: "•", alignment: D.AlignmentType.LEFT, style: { paragraph: { indent: { left: 300, hanging: 200 } }, run: { color: accent } } }] }] },
    sections: [{
      properties: { page: { size: paper, margin: { ...set.margin, header: 400, footer: 500 } } },
      ...(view === "full" && { footers: { default: new D.Footer({ children: [para([run(title, { color: MUTED, size: 17 }), new D.TextRun({ children: [new D.Tab(), "Page ", D.PageNumber.CURRENT, " of ", D.PageNumber.TOTAL_PAGES], color: MUTED, size: 17 })], { tabStops: right })] }) } }),
      children,
    }],
  });
  // Two lines are kept free, because Word and LibreOffice do not break every line at the same word.
  return { doc, height, room: paper.height - set.margin.top - set.margin.bottom - 2 * set.body * 10 * 1.2 };
}

export function save(blob, name) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

export async function downloadWord(data, view, address) {
  const name = `${fileName(data.profile?.name, view)}.docx`;
  save(await wordFile(data, view, address), name);
  return name;
}
