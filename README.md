# mohtasimhadi.github.io

Personal academic website of Mohtasim Hadi Rafi, built with plain Jekyll and
deployed by GitHub Pages straight from the `master` branch (no build workflow).

## Updating content

Almost everything lives in YAML files under `_data/`, so you rarely need to touch HTML.

| What | File |
| --- | --- |
| Name, role, bio, links, research interests | `_data/profile.yml` |
| News items (newest first) | `_data/news.yml` |
| Publications (set `selected: true` to show on Home) | `_data/publications.yml` |
| Research themes & project cards | `_data/projects.yml` |
| Education, experience, talks, awards, service | `_data/cv.yml` |
| Books (Writing page) | `_data/books.yml` |
| Top navigation | `_data/nav.yml` |
| CV PDF | replace `assets/files/CV_Mohtasim_Hadi_Rafi.pdf` |

- **Blog posts:** add a Markdown file to `_posts/` named `YYYY-MM-DD-title.md` with front matter
  `title:` (and optionally `description:` and `tags:`). The Blog link appears in the menu automatically
  once the first post exists. The RSS feed is at `/blog/feed.xml`.
- **Talk materials:** add `slides:`, `poster_pdf:` or `video:` to a talk in `_data/cv.yml`. Put the PDFs in
  `assets/files/` and use paths like `/assets/files/ashs2026-slides.pdf`.
- **BibTeX:** add a multi-line `bibtex: |` block to a publication to get a "BibTeX" copy button.
  For a DOI you can fetch it with `curl -LH "Accept: application/x-bibtex" https://doi.org/<doi>`.
- **Project images:** drop a 16:9 image in `assets/img/projects/` and add
  `image: /assets/img/projects/name.jpg` to the project in `projects.yml`.
- **Book covers:** add the cover to `assets/img/books/` and reference its file name with `cover:`.
- **Publication links:** besides `doi`, a publication can have `preprint`, `pdf`, `code` and `project` URLs.

## Citation counts (automatic)

`.github/workflows/citations.yml` runs every Monday. It calls `.github/scripts/update_citations.rb`,
which looks up each publication's DOI on [OpenAlex](https://openalex.org) and writes `_data/citations.json`.
It commits only when a number changes. The author totals use `openalex_author` in `_config.yml`.
You can run it by hand from the repository's **Actions** tab ("Update citation counts" → *Run workflow*)
or locally with `ruby .github/scripts/update_citations.rb`. OpenAlex counts are usually somewhat lower
than Google Scholar's.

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
