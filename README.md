# My portfolio site

The source of [www.nigelmarshal.com](https://www.nigelmarshal.com), built with [Astro](https://astro.build).

## Run it

You need Node 22.23.4 or newer, and an even version: Astro does not support the odd ones. I use 24.

```sh
git clone https://github.com/NigelMarshal/nigelmarshal.github.io.git
cd nigelmarshal.github.io
npm ci
npm run dev       # the site while you work on it
npm run build     # writes the site to dist/
npm run preview   # shows that build
```

`overrides` in `package.json` lifts two packages that Astro brings in to versions without known security holes. Once
`npm audit` finds nothing without those lines, they can go.

## Test it

```sh
npx playwright install        # once: the browsers
npm test                      # builds, then tests in Chromium
npm test -- --browser=all     # the same in Chromium, Firefox and WebKit
```

GitHub runs the build, the test in Chromium and `npm audit` on every pull request.

## CV

My CV is written in LaTeX, in [its own repo](https://github.com/NigelMarshal/NigelMarshal-CV). The files in `public/cv/`
are made from it, so do not edit them by hand. After a change to `cv.tex` on `main` there:

```sh
brew install --cask mactex-no-gui   # once: pdflatex
brew install poppler                # once: reads the PDF
python3 cv/make.py                  # downloads cv.tex and writes public/cv/
```

Then look at `public/cv/cv.pdf` and commit the folder. After a push there, GitHub can hand out the old `cv.tex` for five
more minutes.

The script stops, and leaves `public/cv/` as it was, when the PDF is not exactly one page, when `cv.tex` uses a LaTeX
command the script does not know, or when its HTML version of the CV does not have the same words as the PDF.

The check `cv-is-current` on GitHub is red when `public/cv/cv.tex` is not the online one. GitHub does not run the script
itself: another version of LaTeX can break the page differently, so I look at it first.

## How it goes online

Not yet: www.nigelmarshal.com still shows the old site, from the branch `gh-pages`. This version will be published from
`source` by a GitHub Action.

## Do not delete

- **`public/sw.js`**: the old site left a service worker in the browsers of its visitors, which keeps showing them the
  old site. This file removes it. Someone can come back after years, so it stays for good. `tests/old-helper.spec.js`
  opens the real old site, then this one in the same browser, and fails without the file.
- **The branch `gh-pages`**: the old site as it was online. It is the way back, and the test needs it.
- **The branch `master`**: my [food delivery demo](https://github.com/NigelMarshal/react-fooddelivery-app) reads its
  menu from there.

## History

Until December 2026 this was a Gatsby site. Its last version is commit `aa7e1a8`.
