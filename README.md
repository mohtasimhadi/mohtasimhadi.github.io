# mohtasimhadi.github.io

Personal academic website of Mohtasim Hadi Rafi, built with plain Jekyll and
deployed by GitHub Pages straight from the `master` branch (no build workflow).

## Updating content

**Easiest: [Pages CMS](https://app.pagescms.org).** Sign in with GitHub, install its app on this repository,
and you get forms for news, publications, the Now page, press, blog posts, project pages, software, profile,
CV, books and the menu, plus image and PDF uploads. Each save is a commit to `master`, and the site rebuilds
in about a minute. The forms are defined in `.pages.yml`. Notes:

- New list items are added at the bottom, so drag new news and press items to the **top**.
- Saving a data file through the CMS rewrites it and drops its `#` comments. The data itself is kept,
  including keys the forms don't show (`merge: true`). Field help now lives in the CMS forms.
- Book covers and other images can be uploaded from the image fields. Older book entries keep just a file name.

You can also edit the files directly. Almost everything lives in YAML files under `_data/`, so you rarely need to touch HTML.

| What | File |
| --- | --- |
| Name, role, bio, links, research interests | `_data/profile.yml` |
| News items (newest first) | `_data/news.yml` |
| Publications (set `selected: true` to show on Home) | `_data/publications.yml` |
| Research themes & project cards | `_data/projects.yml` |
| Education, experience, talks, awards, service | `_data/cv.yml` |
| Books (Writing page) | `_data/books.yml` |
| Software page (repos) | `_data/software.yml` |
| Now page | `_data/now.yml` |
| Press & lab news stories | `_data/press.yml` |
| Travel (About page: countries, districts) | `_data/travel.yml` |
| Top navigation | `_data/nav.yml` |
| CV PDF | replace `assets/files/CV_Mohtasim_Hadi_Rafi.pdf` |

- **Blog posts:** add a Markdown file to `_posts/` named `YYYY-MM-DD-title.md` with front matter
  `title:` (and optionally `description:`, `tags:`, a `cover:` image and `cover_caption:`; `image:` is the
  link-preview card, see "Link previews" below). Posts get a
  reading-time estimate, a table of contents built from `##` headings, and topic filters on /blog/. The Blog link appears in the menu automatically
  once the first post exists. The RSS feed is at `/blog/feed.xml`.
- **Talk materials:** add `slides:`, `poster_pdf:` or `video:` to a talk in `_data/cv.yml`. Put the PDFs in
  `assets/files/` and use paths like `/assets/files/ashs2026-slides.pdf`.
- **BibTeX:** add a multi-line `bibtex: |` block to a publication to get a "BibTeX" copy button.
  For a DOI you can fetch it with `curl -LH "Accept: application/x-bibtex" https://doi.org/<doi>`.
- **Project images:** drop a 16:9 image in `assets/img/projects/` and add
  `image: /assets/img/projects/name.jpg` to the project in `projects.yml`.
- **Book covers:** add the cover to `assets/img/books/` and reference its file name with `cover:`.
- **Publication links:** besides `doi`, a publication can have `preprint`, `pdf`, `code` and `project` URLs.
  A `project:` that starts with `/` (e.g. `/research/kbtrack/`) becomes a "Project page" link.

## Project pages

Each file in `_projects/` becomes a page at `/research/<file-name>/`. Front matter:

- `project:` the `name` of the matching card in `_data/projects.yml` (pulls in the image, tags, venue and links)
- `title`, `lede`, `order` (position in previous/next navigation)
- `pub_title:` exact title of a publication in `publications.yml` (shows it with citations and BibTeX)
- `facts:` list of `{value, label}` stat tiles
- `extra_links:` list of `{label, url, internal}`

The body is Markdown. Two extras can go anywhere in it:

- **Before/after slider:** `{% include compare.html before="/assets/img/a.jpg" after="/assets/img/b.jpg" before_label="RGB" after_label="Mask" alt="..." caption="..." %}`.
  Both images need the same size and framing.
- **Interactive 3D (Gaussian splats):** put a `.splat` or `.ply` file in `assets/splats/` and set
  `splat: /assets/splats/name.splat` in the page's front matter (the blueberry page is already wired for it),
  or use `{% include splat.html src="..." caption="..." %}`. The viewer is gsplat.js, self-hosted in
  `assets/vendor/gsplat/` and loaded only when a visitor clicks "Load 3D view". Keep files under ~30 MB.

The interactive KBTrack explainer is `research/kbtrack-how-it-works.html` + `assets/js/explainer.js`
(a scripted toy scene; link to a step with `#step-3`).

## Live sketches (Research, Software, project pages)

`assets/js/vignettes.js` draws a small interactive canvas sketch for each project. Pick one with
`vignette:` on a card in `_data/projects.yml` (plus a one-line `sketch_note:`) or on any repo or product in
`_data/software.yml`. Available sketches: `track`, `track:motion`, `track:quality`, `points:azalea`,
`points:blueberry`, `spectral`, `xylem`, `rows`, `music`, `gradcam`, `berries`, `stitch`, `resnet`, `site`,
`docs`, `shelf`, `claims`, `dash`. They animate only while
on screen, follow the light/dark theme and become still frames with reduced motion. Clicking from the
Research page into a project morphs the title and sketch into the project page (view transitions).

The home-page map (`_includes/places-map.svg`) is generated from [Natural Earth](https://www.naturalearthdata.com/)
1:50m boundaries (public domain). To add a place, edit the `places` list in `.github/scripts/places_map.py`, download
`ne_50m_admin_0_countries.geojson` and `ne_50m_admin_1_states_provinces.geojson` (from the
[natural-earth-vector](https://github.com/nvkelso/natural-earth-vector/tree/master/geojson) repo) into a folder, then run
`python3 .github/scripts/places_map.py <that-folder> _includes/places-map.svg`.

## Little extras

- The home hero follows the theme: a sunlit field in light mode, fireflies in dark mode. Visitors can click
  plants to tag them, pause, or change the speed.
- It snows on the hero in December (add `?snow` to the URL to preview).
- The Konami code (↑ ↑ ↓ ↓ ← → ← → B A) makes the plants bloom and drops petals on any page.
  The browser console has a hello message that hints at it.
- Pages cross-fade into each other in browsers that support view transitions.
- Fonts are self-hosted in `assets/fonts/` (`assets/css/fonts.css`), so no requests go to Google.

## Citation counts & GitHub stats (automatic)

`.github/workflows/citations.yml` runs every Monday. It calls `.github/scripts/update_citations.rb`,
which looks up each publication's DOI on [OpenAlex](https://openalex.org) and writes `_data/citations.json`.
It commits only when a number changes. The author totals use `openalex_author` in `_config.yml`.
You can run it by hand from the repository's **Actions** tab ("Update citations and GitHub stats" → *Run workflow*)
or locally with `ruby .github/scripts/update_citations.rb`. OpenAlex counts are usually somewhat lower
than Google Scholar's.

Google Scholar usually counts a few more citations (it includes preprints and theses). To show your Scholar
totals instead, put them in `_data/scholar.yml` (or the "Google Scholar totals" form in the CMS); any value left
empty falls back to the automatic count. Per-paper "Cited by" badges always use the automatic numbers.

The same workflow runs `.github/scripts/update_github.rb`, which refreshes stars, forks and language for
every repo in `_data/software.yml` into `_data/github.json`. Stars and forks show only once they are above zero.

## Search engines & link previews

- The preview image for shared links is `assets/img/social-card.jpg` (1200×630).
- Google Search Console: add a *URL prefix* property for `https://mohtasimhadi.github.io/`, choose the
  **HTML tag** method, copy the `content="..."` value into `webmaster_verifications.google` in
  `_config.yml` (uncomment it), push, click **Verify**, then submit `sitemap.xml`.

## Local preview

GitHub Pages' Jekyll needs Ruby 3.x (Ruby 4 isn't supported yet):

```sh
brew install ruby@3.3
export PATH="/opt/homebrew/opt/ruby@3.3/bin:$PATH"
bundle config set --local path vendor/bundle
bundle install
bundle exec jekyll serve      # http://localhost:4000
```

## GitHub Pages setting

Repository → Settings → Pages → **Build and deployment**: Source = *Deploy from a branch*,
Branch = `master`, folder = `/ (root)`.

## Link previews

Shared links show a 1200×630 card (title, summary, picture) set with `image:` in each page's front matter.
The cards live in `assets/img/og/` and are generated by `.github/scripts/og_cards.py` from the site's own data.
After adding a project, post or page, download Bricolage Grotesque (800), Inter (400, 600) and JetBrains Mono (600)
as static TTFs into a folder (named `bricolage-800.ttf`, `inter-400.ttf`, `inter-600.ttf`, `mono-600.ttf`) and run
`python3 .github/scripts/og_cards.py <that-folder>`. The home page keeps `assets/img/social-card.jpg`.

## Optional services (off until you fill them in, in `_config.yml`)

- **Blog comments (giscus):** Repository → Settings → General → Features → tick **Discussions**. Install the
  [giscus app](https://github.com/apps/giscus) on this repository, create a Discussions category called
  **Comments** (type: Announcement), then open [giscus.app](https://giscus.app), enter the repository, pick that
  category and copy the `data-category-id` value into `giscus.category_id`.
- **Visit counts (GoatCounter):** sign up at [goatcounter.com](https://www.goatcounter.com), choose a code
  (e.g. `mohtasimhadi`) and put it in `goatcounter:`. No cookies or personal data; it only runs on the live site.
- **Newsletter (Buttondown):** create a free account at [buttondown.com](https://buttondown.com) and put your
  username in `buttondown:`. A sign-up box then appears on the Blog page and under each post.
- **Booking link:** `booking_url:` in `_data/profile.yml` adds a "Book a call" button to the About page.

## Installable site and offline use

`manifest.webmanifest` and `sw.js` let visitors add the site to their home screen. Pages, CSS and JS always load
fresh when online (cached copies are only a fallback); images and fonts come from the cache and refresh in the
background. Each build changes `sw.js`, which clears old caches. `/offline/` is shown for unvisited pages offline.

## Link checking

`.github/workflows/links.yml` builds the site every Monday and checks every outside link. If any are broken it
opens a GitHub issue listing them. Run it by hand from the Actions tab ("Check external links").
