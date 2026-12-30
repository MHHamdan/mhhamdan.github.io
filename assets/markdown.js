// The Markdown that CV texts use: **bold**, *italic*, `code`, [links](https://example.com), paragraphs
// and lists. The Word export turns it into Word text, and the editor's preview into the same HTML as Jekyll.

const INLINE = /\\([\\`*_{}[\]()#+\-.!"'|<>:~])|(`+)([\s\S]*?[^`])\2(?!`)|\[((?:\[[^\]]*\]|[^[\]])*)\]\(\s*(<[^>]*>|(?:\([^()\s]*\)|[^()\s])+)(?:\s+(?:"[^"]*"|'[^']*'))?\s*\)|(\*\*|__)(?=\S)([\s\S]*?\S)\6|([*_])(?=[^\s*_])([\s\S]*?[^\s])\8(?![\w*])|<((?:https?|mailto):[^>\s]+)>/g;

// Curly quotes, dashes and ellipses, as Jekyll sets them. "before" is the character in front of the text.
function smart(text, before = "") {
  const all = before + text;
  const out = all
    .replace(/---/g, "—").replace(/--/g, "–").replace(/\.\.\./g, "…")
    .replace(/<<\s?/g, "«").replace(/\s?>>/g, "»")
    .replace(/(^|[\s([{—–/-])"(?=\S)/g, "$1“").replace(/"/g, "”")
    .replace(/(^|[\s([{—–“/-])'(?=\d\ds?\b)/g, "$1’").replace(/(^|[\s([{—–“/-])'(?=\S)/g, "$1‘").replace(/'/g, "’");
  return out.slice(before.length);
}

// Splits a text into pieces: { text, bold, italic, code, href }.
export function pieces(source, style = {}, before = "") {
  const text = String(source ?? ""), out = [];
  let at = 0, last = before;
  const add = (t, extra) => { if (t) { out.push({ ...style, ...extra, text: t }); last = t.slice(-1); } };
  const plain = (t) => add(smart(t, last.slice(-1)));
  for (const m of text.matchAll(INLINE)) {
    const underscore = (m[6] || m[8] || "")[0] === "_";
    if (m.index < at || (underscore && /\w/.test(text[m.index - 1] || ""))) continue;
    plain(text.slice(at, m.index));
    at = m.index + m[0].length;
    if (m[1]) add(m[1]);
    else if (m[2]) add(m[3].trim(), { code: true });
    else if (m[5]) { const inner = pieces(m[4], { ...style, href: m[5].replace(/^<|>$/g, "") }, last); out.push(...inner); last = m[4].slice(-1) || last; }
    else if (m[6]) { out.push(...pieces(m[7], { ...style, bold: true }, last)); last = m[7].slice(-1); }
    else if (m[8]) { out.push(...pieces(m[9], { ...style, italic: true }, last)); last = m[9].slice(-1); }
    else if (m[10]) add(m[10].replace(/^mailto:/, ""), { href: m[10] });
  }
  plain(text.slice(at));
  return out;
}

export const plainText = (source) => pieces(source).map((p) => p.text).join("").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();

// Keeps HTML tags and entities that the text contains, and escapes everything else.
const escapeText = (t) => t.replace(/&(?!(?:#\d+|#x[\da-f]+|[a-z][a-z\d]*);)/gi, "&amp;").replace(/<(?!\/?[a-z][^<>]*>|!--)/gi, "&lt;").replace(/(^|[^\w"'=/-])>/g, "$1&gt;");
const escapeCode = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function inlineHtml(source) {
  let html = "", open = [];
  const same = (a, b) => a.tag === b.tag && a.href === b.href;
  for (const p of pieces(source)) {
    const want = [];
    if (p.href) want.push({ tag: "a", href: p.href });
    if (p.bold) want.push({ tag: "strong" });
    if (p.italic) want.push({ tag: "em" });
    let keep = 0;
    while (keep < open.length && keep < want.length && same(open[keep], want[keep])) keep++;
    while (open.length > keep) html += `</${open.pop().tag}>`;
    for (const w of want.slice(keep)) { html += w.tag === "a" ? `<a href="${w.href.replace(/&(?!\w+;)/g, "&amp;").replace(/"/g, "%22")}">` : `<${w.tag}>`; open.push(w); }
    html += p.code ? `<code class="language-plaintext highlighter-rouge">${escapeCode(p.text)}</code>` : escapeText(p.text);
  }
  while (open.length) html += `</${open.pop().tag}>`;
  return html;
}

// Paragraphs and simple lists.
export function blockHtml(source) {
  return String(source ?? "").replace(/\r\n?/g, "\n").trim().split(/\n\s*\n+/).filter((b) => b.trim()).map((block) => {
    const lines = block.split("\n"), bullet = /^\s{0,3}[-*+]\s+/, number = /^\s{0,3}\d+\.\s+/;
    for (const [mark, tag] of [[bullet, "ul"], [number, "ol"]]) {
      if (!mark.test(lines[0])) continue;
      const items = [];
      for (const line of lines) mark.test(line) ? items.push(line.replace(mark, "")) : items.push(items.pop() + "\n" + line.trim());
      return `<${tag}>\n${items.map((i) => `  <li>${inlineHtml(i)}</li>`).join("\n")}\n</${tag}>\n`;
    }
    return `<p>${inlineHtml(lines.map((l) => l.trim()).join("\n"))}</p>\n`;
  }).join("\n");
}
