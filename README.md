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

- **Project images:** drop a 16:9 image in `assets/img/projects/` and add
  `image: /assets/img/projects/name.jpg` to the project in `projects.yml`.
- **Book covers:** add the cover to `assets/img/books/` and reference its file name with `cover:`.
- **Publication links:** besides `doi`, a publication can have `preprint`, `pdf`, `code` and `project` URLs.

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
