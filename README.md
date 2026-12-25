# mhhamdan.github.io

Source of <https://mhhamdan.github.io>. GitHub Pages rebuilds it with Jekyll on every push to `main`.

| Page | What it shows |
| --- | --- |
| [`/`](https://mhhamdan.github.io/) | Short CV, with the latest updates |
| [`/cv/`](https://mhhamdan.github.io/cv/) | Full CV |
| [`/projects/`](https://mhhamdan.github.io/projects/) | Portfolio: projects and publications in detail |

All three pages read the same files in `_data/`, so each fact is written once.

Avoid creating repositories named `cv`, `projects` or `assets` with Pages switched on: GitHub serves such a
repository in place of the folder here. That is why the portfolio is not at `/portfolio/`, an address
that the older `portfolio` repository holds.

## Update the site

Open the file, edit it in the browser and commit to `main`. The change is live a minute or two later.

| To change | Edit |
| --- | --- |
| Latest updates | [`news.yml`](https://github.com/MHHamdan/mhhamdan.github.io/edit/main/_data/news.yml) |
| Publications | [`publications.yml`](https://github.com/MHHamdan/mhhamdan.github.io/edit/main/_data/publications.yml) |
| Projects | [`projects.yml`](https://github.com/MHHamdan/mhhamdan.github.io/edit/main/_data/projects.yml) |
| Roles | [`experience.yml`](https://github.com/MHHamdan/mhhamdan.github.io/edit/main/_data/experience.yml) |
| Name, summary, interests, links, languages | [`profile.yml`](https://github.com/MHHamdan/mhhamdan.github.io/edit/main/_data/profile.yml) |
| Degrees | [`education.yml`](https://github.com/MHHamdan/mhhamdan.github.io/edit/main/_data/education.yml) |
| Skills | [`skills.yml`](https://github.com/MHHamdan/mhhamdan.github.io/edit/main/_data/skills.yml) |
| Awards | [`awards.yml`](https://github.com/MHHamdan/mhhamdan.github.io/edit/main/_data/awards.yml) |
| Certificates and programs | [`certifications.yml`](https://github.com/MHHamdan/mhhamdan.github.io/edit/main/_data/certifications.yml) |
| Courses | [`courses.yml`](https://github.com/MHHamdan/mhhamdan.github.io/edit/main/_data/courses.yml) |
| Introduction and "About me" on the portfolio | [`projects/index.html`](https://github.com/MHHamdan/mhhamdan.github.io/edit/main/projects/index.html) |

Everything appears on the full CV. Add `short_cv: true` to a role, paper, project or certificate to show
it on the short CV as well.

### Copy and paste

An update (`news.yml`, anywhere in the list; the page sorts by date):

```yaml
- date: 2027-01-08
  text: >-
    Presented [CaliDoc](https://arxiv.org/abs/2612.17853) at WACV 2027.
```

A paper (`publications.yml`, at the top):

```yaml
- id: short-name
  title: "Title: with quotes if it contains a colon"
  authors: Mohammed Hamdan, Mohamed Cheriet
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
  url: https://github.com/MHHamdan/...
  tag: Independent open source · 2027
  summary: One line that says what it does.
```

A role (`experience.yml`, at the top):

```yaml
- id: short-name
  role: Job title
  org: Employer
  place: Montréal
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

The [Actions tab](https://github.com/MHHamdan/mhhamdan.github.io/actions) shows a red cross, and its
log names the file and line. The previous version of the site stays online until the error is fixed.
The usual cause is a colon inside plain text: put the text in quotes, or below `>-` as in the update
example.

## PDF

"Save as PDF" on either CV page prints that page, so the PDF is always as current as the site. The
short CV fits on one page. To keep it there, take `short_cv: true` off an older item when you add a
new one.

## Preview locally (optional)

Needs Ruby.

```bash
bundle install
bundle exec jekyll serve
```
