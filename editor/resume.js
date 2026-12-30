// JSON Resume (jsonresume.org, schema 1.0.0), in both directions. The formats differ, so this keeps what both know.
import { finished } from "./store.js";
import { plainText } from "../assets/markdown.js";

const list = (value) => Array.isArray(value) ? value : [];
const drop = (object) => Object.fromEntries(Object.entries(object).filter(([, v]) => v !== undefined && v !== null && v !== "" && !(Array.isArray(v) && !v.length)));
export const isResume = (json) => !!json && typeof json === "object" && !Array.isArray(json) && (json.basics || json.work || /jsonresume/.test(json.$schema || ""));

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const showDate = (iso) => { const [, y, m] = String(iso || "").match(/^(\d{4})(?:-(\d\d))?/) || []; return y ? (m ? `${MONTHS[m - 1]} ${y}` : y) : ""; };
const showDates = (from, to) => { const a = showDate(from), b = showDate(to); return a ? b ? a === b ? a : `${a} – ${b}` : `${a} – present` : b; };
const readDate = (text) => { const m = String(text || "").match(/(?:([A-Za-z]{3})[a-z]*\.?\s+)?(\d{4})(?:-(\d\d))?/); if (!m) return undefined; const month = m[3] || (m[1] && MONTHS.findIndex((x) => x.toLowerCase() === m[1].toLowerCase()) + 1); return month ? `${m[2]}-${String(month).padStart(2, "0")}` : m[2]; };
const readDates = (dates) => { const text = String(dates || ""), [from, ...rest] = text.split(/\s*(?:–|—|\s-\s|\bto\b)\s*/), to = rest.join(" "); return { startDate: readDate(from), endDate: to ? /present|now|today|current/i.test(to) ? undefined : readDate(to) : readDate(from) }; };
const ICON = { github: "github", linkedin: "linkedin", "google scholar": "scholar", scholar: "scholar" };

export function toResume(data, address) {
  const d = finished(data), me = d.profile, place = String(me.location || "").split(",").map((s) => s.trim()).filter(Boolean);
  const profile = (l) => drop({ network: l.label, url: l.url, username: (l.url.match(/(?:github\.com|linkedin\.com\/in|kaggle\.com|huggingface\.co|x\.com|twitter\.com|orcid\.org)\/([^/?#]+)/) || [])[1] });
  const entry = (i) => drop({ organization: i.org, position: i.title, url: i.url, ...readDates(i.dates), summary: i.text && plainText(i.text), highlights: list(i.points).map(plainText) });
  return drop({
    $schema: "https://raw.githubusercontent.com/jsonresume/resume-schema/v1.0.0/schema.json",
    basics: drop({ name: me.name, label: me.headline, email: me.email, phone: me.phone, url: address, summary: plainText(me.summary || me.lead), location: place.length ? drop({ city: place[0], region: place.length > 2 ? place[1] : undefined }) : undefined, profiles: list(me.links).filter((l) => l.url).map(profile) }),
    work: d.experience.map((r) => drop({ name: r.org, position: r.role, location: r.place, ...readDates(r.dates), summary: r.summary && plainText(r.summary), highlights: list(r.highlights).map(plainText) })),
    volunteer: list(d.custom.volunteering || d.custom.volunteer).map(entry),
    education: d.education.map((e) => { const [type, area] = String(e.degree || "").split(/\s+in\s+(.*)/s); return drop({ institution: e.school, studyType: type, area, ...readDates(e.dates), courses: undefined }); }),
    awards: d.awards.map((a) => drop({ title: a.name, awarder: a.by, date: readDate(String(a.year ?? "").split(",").pop()), summary: undefined })),
    // The format wants the exact day of a certificate. A year alone goes beside the issuer instead of inventing one.
    certificates: d.certifications.map((c) => { const day = /^\d{4}-\d\d-\d\d$/.test(c.year); return drop({ name: c.name, issuer: [c.by, c.platform, !day && c.year].filter(Boolean).join(", "), date: day ? c.year : undefined, url: c.url }); }),
    publications: d.publications.map((p) => drop({ name: p.title, publisher: p.venue_full || p.venue, releaseDate: readDate(p.year), url: p.url, summary: [p.authors, p.pages, p.status].filter(Boolean).join(". ") })),
    skills: d.skills.map((s) => drop({ name: s.group, keywords: String(s.items || "").split(/,\s*(?![^(]*\))/).filter(Boolean) })),
    languages: list(me.languages).map((l) => drop({ language: l.name, fluency: l.level })),
    interests: list(me.interests).map((name) => ({ name })),
    projects: d.projects.map((p) => drop({ name: p.name, description: plainText(p.summary || p.description), url: p.url, entity: p.tag, highlights: [p.problem, p.my_part, p.built].filter(Boolean).map(plainText) })),
    meta: { lastModified: new Date().toISOString().slice(0, 19), note: "Exported from the CV editor. A backup file keeps everything; this format does not." },
  });
}

export function fromResume(r, current) {
  const b = r.basics || {}, place = b.location || {}, data = JSON.parse(JSON.stringify(current));
  const url = b.url ? [{ label: "Website", icon: "globe", url: b.url }] : [];
  const summary = b.summary || "", first = (summary.match(/^(?:[^.!?]*[.!?]\s*){1,2}/) || [summary])[0].trim();
  data.profile = drop({
    name: b.name, headline: b.label, email: b.email, phone: b.phone, location: [place.city, place.region, place.countryCode].filter(Boolean).join(", "), lead: first, summary,
    links: [...list(b.profiles).filter((p) => p.url).map((p) => ({ label: p.network || p.username || "Profile", icon: ICON[String(p.network || "").toLowerCase()] || "link", url: p.url })), ...url],
    interests: list(r.interests).map((i) => [i.name, list(i.keywords).join(", ")].filter(Boolean).join(": ")), languages: list(r.languages).map((l) => drop({ name: l.language, level: l.fluency })),
  });
  data.experience = list(r.work).map((w, i) => drop({ role: w.position, org: w.name || w.company, place: w.location, dates: showDates(w.startDate, w.endDate), short_cv: i < 5 || undefined, summary: w.summary, highlights: list(w.highlights) }));
  data.education = list(r.education).map((e) => drop({ degree: [e.studyType, e.area].filter(Boolean).join(" in "), school: e.institution, dates: showDates(e.startDate, e.endDate || e.startDate), short_cv: true, notes: [e.score && `Grade: ${e.score}`, list(e.courses).length && `Courses: ${e.courses.join(", ")}`].filter(Boolean) }));
  data.awards = list(r.awards).map((a) => drop({ name: a.title, by: a.awarder, year: Number(String(a.date || "").slice(0, 4)) || undefined }));
  data.certifications = list(r.certificates).map((c, i) => { const [, by, year] = String(c.issuer || "").match(/^(.*?)(?:,\s*(\d{4}))?$/s) || []; return drop({ name: c.name, by, year: Number(String(c.date || year || "").slice(0, 4)) || undefined, url: c.url, short_cv: i < 5 || undefined }); });
  data.publications = list(r.publications).map((p, i) => drop({ title: p.name, authors: b.name, venue: p.publisher, kind: "other", year: Number(String(p.releaseDate || "").slice(0, 4)) || undefined, url: p.url, short_cv: i < 4 || undefined }));
  data.skills = list(r.skills).map((s) => drop({ group: s.name, items: list(s.keywords).join(", ") || s.level, short_cv: true }));
  data.projects = list(r.projects).map((p, i) => drop({ name: p.name, url: p.url, tag: showDates(p.startDate, p.endDate), summary: p.description, description: [p.description, ...list(p.highlights)].filter(Boolean).join(" "), short_cv: i < 4 || undefined }));
  data.courses = []; data.news = [];
  const more = { volunteering: ["Volunteering", list(r.volunteer).map((v) => drop({ title: v.position, org: v.organization, dates: showDates(v.startDate, v.endDate), url: v.url, text: v.summary, points: list(v.highlights) }))], references: ["References", list(r.references).map((x) => drop({ title: x.name, text: x.reference }))] };
  data.custom = {};
  data.sections = { short: list(current.sections?.short).filter((s) => !current.custom?.[s.id]), full: list(current.sections?.full).filter((s) => !current.custom?.[s.id]) };
  for (const [id, [title, items]] of Object.entries(more)) if (items.length) { data.custom[id] = items; if (!data.sections.full.some((s) => s.id === id)) data.sections.full = [...data.sections.full, { id, title }]; }
  data.pages = {};
  data.portfolio = { projects_title: "Projects", publications_title: "Publications", about_title: "About me", about_lead: first };
  return data;
}
