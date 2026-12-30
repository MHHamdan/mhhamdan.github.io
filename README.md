# A CV site that you edit in the browser

A personal site for GitHub Pages: a one-page CV, a full CV and a project portfolio, all made from a few
data files. Its editor runs in your browser. You see the page as you type, publish it with one click, and
export it as PDF or Word. There is no server, no build tool and nothing to install.

**See it live:** <https://mhhamdan.github.io>

| Page | What it shows |
| --- | --- |
| `/` | Short CV, with the latest updates |
| `/cv/` | Full CV |
| `/projects/` | Portfolio: projects and publications in detail |
| `/editor/` | The editor. Search engines are told to leave it out, and only you can publish with it |

[Make your own copy](#make-your-own-copy) · [Let the editor publish](#let-the-editor-publish) ·
[Make it yours](#make-it-yours) · [PDF and Word](#pdf-and-word) · [Edit the files by hand](#edit-the-files-by-hand) ·
[How it works](#how-it-works)

## Make your own copy

1. **Copy it.** Click **Use this template → Create a new repository**, or fork it. Keep the copy public:
   GitHub Pages is free for public repositories. The name decides the address:
   - `your-username.github.io` gives `https://your-username.github.io/`
   - any other name, such as `resume`, gives `https://your-username.github.io/resume/`
2. **Switch the site on.** In your copy, open **Settings → Pages**. Under “Build and deployment”, choose
   **Deploy from a branch**, then **main** and **/ (root)**, and save. The site is up a minute or two later.
3. **Write your CV.** Open `/editor/` on your site, click **Import → Start from a blank CV**, fill it in, and
   click **Publish**. The first time, it asks for a [token](#let-the-editor-publish).

You do not have to change any settings: the site finds its own address and repository. If you like tidy
files, put your repository in [`_config.yml`](_config.yml), and delete the pictures in [`assets/`](assets)
that you do not use.

## Let the editor publish

The editor saves through GitHub, so it needs a key to your repository: a **fine-grained personal access
token**. The only permission it needs is **Contents: Read and write**, for this one repository.

1. In the editor, click **Publish**, then **Make a token on GitHub**. The form there is already filled in.
   (By hand: GitHub → Settings → Developer settings → Personal access tokens → Fine-grained tokens →
   Generate new token.)
2. Under **Repository access**, choose **Only select repositories** and pick the repository of your site.
3. Check that **Permissions** lists **Contents: Read and write**. GitHub adds “Metadata: Read-only” by itself.
4. Click **Generate token**, copy the token, and paste it into the editor.

Good to know:

- The token goes from your browser to `api.github.com` and nowhere else. It is never part of the site, a
  commit or a download.
- By default it is forgotten when you close the tab. With “Remember the token in this browser” it stays, but
  then every page under the same address could read it, for example your other GitHub Pages sites. Use that only
  on your own computer.
- A token runs out on the date you chose. Make a new one the same way. You can revoke it at any time in the
  GitHub settings.
- Each publish is one commit with only the files that changed. If those files changed on GitHub in the
  meantime, the editor stops and asks before it replaces anything.

Without a token you can still use everything else: **Export → Data files** gives you the changed files to
upload yourself.

## Make it yours

Everything here is in the editor, and in one file each:

| To change | In the editor | File |
| --- | --- | --- |
| Order, names and visibility of sections, for each CV | Sections | [`_data/sections.yml`](_data/sections.yml) |
| A section of your own, such as Volunteering or Talks | New section | [`_data/custom.yml`](_data/custom.yml) |
| Accent colour, fonts, paper size, text size, logo | Design | [`_data/theme.yml`](_data/theme.yml) |
| Where an entry shows | the Short, Full and Portfolio boxes | `short_cv`, `full_cv`, `portfolio` in its file |
| Text and pictures of the portfolio page | Portfolio page | [`_data/portfolio.yml`](_data/portfolio.yml) |
| Titles for search engines and shared links | Page titles | [`_data/pages.yml`](_data/pages.yml) |

**Hidden is not private.** The data files are public, like the site. Do not write anything in them that you
would not show, even if the entry is hidden.

To add a font pairing, put the font files in [`assets/fonts/`](assets/fonts), declare them in `fonts.css` there, and add an entry
to [`_data/fonts.yml`](_data/fonts.yml). To add a field, add it to [`editor/schema.js`](editor/schema.js) and
use it in the template of its section in [`_includes/sections/`](_includes/sections).

## PDF and Word

The buttons on `/` and `/cv/` export what is published. **Export** in the editor exports your draft, so you can
make a version for one application without publishing it.

- **PDF** opens the print dialog: choose “Save as PDF”. The text can be selected and searched, and links work.
  The short CV fits one page: the editor marks where the page ends, says how many lines are free or too many,
  and can choose the largest text size that fits. In the dialog, leave “Headers and footers” off.
- **Word** makes a real `.docx` with Word's own headings, bullets and links, in one column, so that people can
  edit it and applicant tracking systems can read it. The short one picks its text size to stay on one page.

**Export → Backup** saves everything in one JSON file, and **Import** reads it again. Import and export also
work with [JSON Resume](https://jsonresume.org).

## Edit the files by hand

Open a file, edit it on GitHub and commit to `main`. The change is live a minute or two later.

| To change | Edit |
| --- | --- |
| Latest updates | [`news.yml`](_data/news.yml) |
| Publications | [`publications.yml`](_data/publications.yml) |
| Projects | [`projects.yml`](_data/projects.yml) |
| Roles | [`experience.yml`](_data/experience.yml) |
| Name, summary, interests, links, languages | [`profile.yml`](_data/profile.yml) |
| Degrees | [`education.yml`](_data/education.yml) |
| Skills | [`skills.yml`](_data/skills.yml) |
| Awards | [`awards.yml`](_data/awards.yml) |
| Certificates and programs | [`certifications.yml`](_data/certifications.yml) |
| Courses | [`courses.yml`](_data/courses.yml) |

`short_cv: true` shows an entry on the short CV as well. `full_cv: false` hides it from the full CV.

### Copy and paste

An update (`news.yml`, anywhere in the list; the page sorts by date):

```yaml
- date: 2027-01-08
  text: >-
    Presented [a paper](https://example.com) at a conference.
```

A paper (`publications.yml`, at the top):

```yaml
- id: short-name
  title: "Title: with quotes if it contains a colon"
  authors: First Author, Second Author
  venue: TMLR
  kind: journal          # journal, conference, workshop or preprint
  year: 2027
  url: https://doi.org/...   # leave out if there is no link yet
  short_cv: true
```

A project (`projects.yml`; the list order is the page order):

```yaml
- id: short-name
  name: Project name
  url: https://github.com/...
  tag: Independent open source · 2027
  summary: One line that says what it does.
```

A role (`experience.yml`, at the top):

```yaml
- id: short-name
  role: Job title
  org: Employer
  place: City
  dates: 2027 – present
  short_cv: true
  summary: One line for the short CV.
  highlights:
    - What you did, one point per line.
```

A certificate (`certifications.yml`, at the top):

```yaml
- name: "Certificate name: with quotes if it contains a colon"
  by: Issuer
  platform: Coursera         # leave out if the issuer runs the site
  year: 2027
  url: https://...           # link to the certificate, optional
  short_cv: true
```

A course (`courses.yml`; courses with the same platform are shown together):

```yaml
- name: Course name
  platform: Udemy
  year: 2027
  url: https://...           # link to the certificate, optional
```

### If a change does not appear

The **Actions** tab of the repository shows a red cross, and its log names the file and line. The previous
version of the site stays online until the error is fixed. The usual cause is a colon inside plain text: put
the text in quotes, or below `>-` as in the update example. The editor adds the quotes for you.

In a repository called `your-username.github.io`, avoid other repositories named `cv`, `projects`, `editor` or
`assets` with Pages switched on: GitHub serves those in place of the folders here.

## How it works

```
_data/          your CV, one file per topic
_includes/      templates: views/ (the pages), sections/ (one file per section), art/ (project pictures)
_layouts/       the frame around every page
assets/         styles, fonts, print rules, and word.js, which makes the Word files
editor/         the editor: plain JavaScript modules, no build step
_config.yml     repository, branch, language and time zone
```

- GitHub Pages builds the site with Jekyll on every commit. `assets/cv-data.json` is built along with it and
  holds all data, for the editor and the Word export.
- The preview renders the templates in `_includes/` with [LiquidJS](https://liquidjs.com), so it shows what
  Jekyll will build. Change a template, and the preview changes too.
- Outside code: [docx](https://docx.js.org), [js-yaml](https://github.com/nodeca/js-yaml) and LiquidJS, loaded from
  jsDelivr when needed. Each is pinned to one version, and the browser refuses a file that does not match its
  hash. They are listed in [`assets/libraries.js`](assets/libraries.js); the editor's security policy in
  [`editor/index.html`](editor/index.html) names the same versions.
- Drafts stay in your browser until you publish. To run the site without the editor, delete `editor/` and
  the “Edit” link in [`_includes/site-footer.html`](_includes/site-footer.html).

To see the site on your own computer (needs Ruby):

```bash
bundle install
bundle exec jekyll serve
```

The fonts in [`assets/fonts/`](assets/fonts) are under the SIL Open Font License; the licence texts are next to them.
