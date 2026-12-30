// What the editor knows about each data file: the fields of its entries, and how a list shows them.
// To add a field to the CV, add it here and use it in the template of its section (_includes/sections/).

const field = (type) => (key, label, more = {}) => ({ type, key, label, ...more });
const text = field("text"), area = field("area"), year = field("year"), url = field("url"), check = field("check"), choice = field("choice");
const lines = field("lines"), table = field("table"), group = field("group");
const heading = (label) => ({ type: "heading", label });

const MARKDOWN = "Can hold **bold**, *italic* and [links](https://example.com).";
const PICTURE = "A picture in the repository, such as /assets/photo.webp.";
const ICONS = [["link", "Link"], ["scholar", "Google Scholar"], ["github", "GitHub"], ["linkedin", "LinkedIn"], ["globe", "Website"], ["mail", "Mail"], ["file", "Document"], ["play", "Play"]];
const linkFields = [text("label", "Text"), url("url", "Address"), choice("icon", "Icon", { options: ICONS })];
const anchor = text("id", "Name in links", { half: true, hint: "Made from the title if you leave it empty.", slug: true });

// The places an entry can be shown or hidden. "on" is its state when nothing is written in the file.
export const FLAGS = {
  short_cv: { title: "Short", name: "short CV", on: false },
  full_cv: { title: "Full", name: "full CV", on: true },
  portfolio: { title: "Portfolio", name: "portfolio", on: true },
};

export const PANELS = [
  {
    id: "profile", title: "Profile", file: "profile", kind: "record",
    fields: [
      heading("Name"),
      text("name", "Name"),
      text("degree", "Title after the name", { half: true, placeholder: "Ph.D." }),
      text("headline", "Headline", { half: true, placeholder: "Data scientist" }),
      text("tagline", "What you work on", { hint: "A few words under the name on paper." }),
      text("location", "Location", { half: true }),
      lines("name_variants", "Other spellings of your name", { add: "Add a spelling", hint: "Set in bold in author lists, like your name." }),
      heading("Contact"),
      text("email", "Email", { half: true }),
      text("phone", "Phone", { half: true, hint: "Email and phone are public once you publish them." }),
      table("links", "Profiles and links", { add: "Add a link", fields: linkFields, name: (l) => l.label }),
      url("posts_url", "Link beside the latest updates"),
      heading("Texts"),
      area("lead", "Introduction on the short CV", { hint: MARKDOWN }),
      area("summary", "Profile on the full CV", { rows: 7, hint: MARKDOWN }),
      lines("interests", "Interests", { add: "Add an interest" }),
      text("interests_title", "Heading of the interests", { placeholder: "Research interests" }),
      area("mentoring", "Mentoring", { hint: "Shown under Experience on the full CV." }),
      text("citations", "Line above the publications", { hint: "For example, your citations and the date you looked them up." }),
      table("languages", "Languages", { add: "Add a language", fields: [text("name", "Language", { half: true }), text("level", "Level", { half: true })], name: (l) => l.name, hint: "Shown as the last row of the skills." }),
    ],
  },
  {
    id: "experience", title: "Experience", file: "experience", kind: "list", noun: "role", flags: ["short_cv", "full_cv"],
    name: (i) => i.role, detail: (i) => [i.dates, i.org], slugFrom: (i) => i.org || i.role,
    fields: [
      text("role", "Job title"), text("org", "Employer"),
      text("place", "Place", { half: true }), text("dates", "Dates", { half: true, placeholder: "2025 – present" }),
      area("summary", "One line for the short CV", { rows: 2 }),
      lines("highlights", "Points for the full CV", { add: "Add a point", long: true, hint: MARKDOWN }),
      check("earlier", "List it as a single line under “Earlier roles”"), anchor,
    ],
  },
  {
    id: "education", title: "Education", file: "education", kind: "list", noun: "degree", flags: ["short_cv", "full_cv"],
    name: (i) => i.degree, detail: (i) => [i.dates, i.school],
    fields: [
      text("degree", "Degree"), text("short", "Shorter version for the short CV"),
      text("school", "School"), text("dates", "Dates", { half: true, placeholder: "2019 – 2024" }),
      lines("notes", "Notes for the full CV", { add: "Add a note", long: true, hint: MARKDOWN }),
    ],
  },
  {
    id: "publications", title: "Publications", file: "publications", kind: "list", noun: "paper", flags: ["short_cv", "full_cv", "portfolio"],
    note: "The full CV groups papers by type and sorts them by year. The order here is the order on the short CV.",
    name: (i) => i.title, detail: (i) => [i.year, i.venue], slugFrom: (i) => (i.title || "").split(":")[0],
    fields: [
      text("title", "Title"), text("authors", "Authors", { hint: "Your own name is set in bold." }),
      choice("kind", "Type", { half: true, options: [["journal", "Journal article"], ["conference", "Conference paper"], ["workshop", "Workshop paper"], ["preprint", "Preprint"], ["other", "Other"]] }),
      year("year", "Year", { half: true }),
      text("venue", "Venue, short form"), text("venue_full", "Venue, full name for the full CV"),
      text("pages", "Pages or article number", { half: true }), text("status", "Status", { half: true, placeholder: "Accepted" }),
      url("url", "Link to the paper"), url("code", "Link to the code"), anchor,
    ],
  },
  {
    id: "projects", title: "Projects", file: "projects", kind: "list", noun: "project", flags: ["short_cv", "full_cv", "portfolio"],
    name: (i) => i.name, detail: (i) => [i.tag],
    fields: [
      text("name", "Name"), url("url", "Link"), text("tag", "Label", { placeholder: "Open source · 2027" }),
      area("summary", "One line for the CVs", { rows: 2, hint: MARKDOWN }),
      check("team", "This was team work"),
      choice("section", "Place on the portfolio", { options: (data) => [["", "In the list under the cards"], ...(data.portfolio?.groups || []).map((g) => [g.id, `Large card: ${g.title || g.id}`])] }),
      area("description", "Text on the portfolio", { when: (i) => !i.section, hint: "Without it, the portfolio uses the line for the CVs." }),
      text("label", "Small line above the name", { when: (i) => i.section }),
      area("problem", "Problem", { when: (i) => i.section }), area("my_part", "My part", { when: (i) => i.section }), area("built", "Built", { when: (i) => i.section }),
      area("credit", "Team credit", { when: (i) => i.section, rows: 2 }), area("note", "Note", { when: (i) => i.section, rows: 2 }),
      table("links", "Links on the card", { when: (i) => i.section, add: "Add a link", fields: linkFields, name: (l) => l.label }),
      group("art", "Picture on the card", {
        when: (i) => i.section,
        fields: [
          choice("style", "Style", { options: [["", "No picture"], ["image", "Your own picture"], ["graph", "Graph of steps"], ["citation", "Answer with a source"], ["layout", "Page with layout boxes"], ["receipt", "Receipt with a flag"], ["transcript", "Line and its transcript"]] }),
          text("image", "Picture", { when: (a) => ["image", "layout", "receipt", "transcript"].includes(a.style), hint: PICTURE }),
          text("alt", "Description of the picture", { when: (a) => a.style === "image" }),
          text("label", "Flag", { when: (a) => a.style === "receipt" }),
          text("text", "Text", { when: (a) => ["citation", "transcript"].includes(a.style) }),
          lines("tokens", "Labels", { when: (a) => a.style === "layout", add: "Add a label" }),
          lines("inputs", "Inputs", { when: (a) => a.style === "graph", add: "Add an input" }),
          text("hub", "Step", { when: (a) => a.style === "graph", half: true }), text("branch", "Branch", { when: (a) => a.style === "graph", half: true }), text("output", "Result", { when: (a) => a.style === "graph", half: true }),
        ],
      }),
      anchor,
    ],
  },
  {
    id: "certifications", title: "Certificates", file: "certifications", kind: "list", noun: "certificate", flags: ["short_cv", "full_cv"],
    name: (i) => i.name, detail: (i) => [i.year, i.by],
    fields: [
      text("name", "Name"), text("short", "Shorter name for the short CV"),
      text("by", "Issued by"), text("platform", "Platform", { half: true, placeholder: "Coursera" }), year("year", "Year", { half: true }),
      text("taught_by", "Taught by"), url("url", "Link to the certificate"),
    ],
  },
  {
    id: "courses", title: "Courses", file: "courses", kind: "list", noun: "course", flags: ["short_cv", "full_cv"],
    note: "Courses of the same platform are shown together.",
    name: (i) => i.name, detail: (i) => [i.platform, i.year], copies: ["platform", "year"],
    fields: [text("name", "Name", { hint: "Can hold links: OCR [101](https://…) and [110](https://…)" }), text("platform", "Platform", { half: true }), year("year", "Year", { half: true }), url("url", "Link to the certificate")],
  },
  {
    id: "skills", title: "Skills", file: "skills", kind: "list", noun: "group", flags: ["short_cv", "full_cv"],
    name: (i) => i.group, detail: (i) => [i.items],
    fields: [text("group", "Group"), area("items", "Skills", { hint: "Separate them with commas." })],
  },
  {
    id: "awards", title: "Awards", file: "awards", kind: "list", noun: "award", flags: ["short_cv", "full_cv"],
    name: (i) => i.name, detail: (i) => [i.year, i.by],
    fields: [text("name", "Name"), text("by", "Given by"), year("year", "Year", { half: true }), url("url", "Link")],
  },
  {
    id: "news", title: "Updates", file: "news", kind: "list", noun: "update", flags: [], first: true,
    note: "The newest five show beside your name on the site. They are not part of the PDF or Word files.",
    name: (i) => i.text, detail: (i) => [i.date],
    fields: [text("date", "Date", { half: true, placeholder: "2027-01-08", hint: "A day, a month (2027-01) or a year." }), area("text", "Text", { hint: MARKDOWN })],
  },
];

// Entries of the sections that people add themselves.
export const customPanel = (id, title) => ({
  id: `custom.${id}`, title, file: "custom", list: id, kind: "list", noun: "entry", flags: ["short_cv", "full_cv"], custom: true,
  name: (i) => i.title || i.text, detail: (i) => [i.dates, i.org],
  fields: [
    text("title", "Title"), text("org", "Organization", { half: true }), text("dates", "Dates", { half: true }), url("url", "Link"),
    area("text", "Text", { hint: MARKDOWN }), lines("points", "Points for the full CV", { add: "Add a point", long: true }),
  ],
});

export const SITE_PANELS = [
  { id: "sections", title: "Sections", file: "sections", kind: "sections" },
  { id: "design", title: "Design", file: "theme", kind: "design" },
  {
    id: "portfolio", title: "Portfolio page", file: "portfolio", kind: "record",
    note: "The texts around your projects and publications on /projects/.",
    fields: [
      heading("Introduction"),
      text("kicker", "Line above the name"), area("lead", "Text under the name", { hint: MARKDOWN }), text("location", "Location", { half: true }),
      group("figure", "Picture beside the introduction", {
        fields: [
          text("title", "Title"), text("image", "Picture", { hint: PICTURE }), text("width", "Width", { half: true, number: true }), text("height", "Height", { half: true, number: true }),
          text("alt", "Description of the picture"), text("source", "Source", { half: true }), url("url", "Link of the source", { half: true }),
          text("plain_caption", "Caption"), text("marked_caption", "Caption with the boxes"),
          table("marks", "Boxes on the picture, in percent", { add: "Add a box", fields: [text("label", "Label"), text("left", "Left", { half: true, number: true }), text("top", "Top", { half: true, number: true }), text("width", "Width", { half: true, number: true }), text("height", "Height", { half: true, number: true }), check("label_below", "Label below the box")], name: (m) => m.label }),
        ],
      }),
      heading("Projects"),
      text("projects_title", "Heading"), area("projects_intro", "Text under the heading", { rows: 2 }),
      group("projects_link", "Link beside the heading", { fields: linkFields }),
      table("groups", "Groups of large cards", { add: "Add a group", fields: [text("title", "Heading"), text("id", "Name", { half: true, slug: true }), choice("columns", "Cards in a row", { half: true, number: true, options: [["", "Three"], ["2", "Two, wider"]] })], name: (g) => g.title || g.id, hint: "A project joins a group with its setting “Place on the portfolio”." }),
      text("more_title", "Heading of the other projects"),
      heading("Publications"),
      text("publications_title", "Heading"), group("publications_link", "Link beside the heading", { fields: linkFields }), area("publications_note", "Note under the list", { rows: 2 }),
      heading("About"),
      text("about_title", "Heading"), area("about_lead", "First paragraph"), area("about", "More paragraphs", { rows: 7, hint: "Leave an empty line between paragraphs. " + MARKDOWN }),
      table("facts", "Facts beside the text", { add: "Add a fact", fields: [text("label", "Label"), text("text", "Text"), url("url", "Link"), text("code", "Number", { half: true }), choice("icon", "Icon", { half: true, options: [["", "None"], ...ICONS] }), text("note", "Note")], name: (f) => f.label }),
      lines("credits", "Image credits", { add: "Add a credit", long: true }),
    ],
  },
  {
    id: "pages", title: "Page titles", file: "pages", kind: "record",
    note: "Titles and descriptions for search engines and shared links. Empty ones are made from your profile.",
    fields: [
      ...[["short", "Short CV"], ["full", "Full CV"], ["portfolio", "Portfolio"]].map(([key, label]) => group(key, label, { open: true, fields: [text("title", "Title"), area("description", "Description", { rows: 2 }), ...(key === "portfolio" ? [area("share_description", "Description for shared links", { rows: 2 })] : [])] })),
      text("share_image", "Picture for shared links", { hint: PICTURE }), text("share_image_alt", "Description of that picture"),
    ],
  },
];

export const BUILT_IN = ["profile", "experience", "education", "publications", "projects", "awards", "skills", "certifications", "courses"];

// How each file is written: flow = small entries on one line, spaced = an empty line between entries.
export const FILES = {
  profile: { spaced: true, flow: ["links", "languages"] }, experience: { spaced: true }, education: { spaced: true }, publications: { spaced: true },
  projects: { spaced: true, flow: ["links", "art"] }, certifications: { spaced: true }, courses: {}, skills: {}, awards: { flow: ["*"] }, news: { spaced: true },
  custom: {}, sections: { flow: ["short", "full"] }, theme: {}, portfolio: { spaced: true, flow: ["marks", "projects_link", "publications_link", "groups", "facts"] }, pages: {},
};

export const slug = (value) => String(value || "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40).replace(/-$/, "");
