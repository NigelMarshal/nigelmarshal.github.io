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

## How it goes online

`.github/workflows/publish.yml` builds and tests the site, then publishes that same build. It runs only when I start it,
and only on `source`:

```sh
gh workflow run publish.yml --ref source
```

Not yet: www.nigelmarshal.com still shows the old site, because GitHub Pages is set to the branch `gh-pages`. Until I
switch, GitHub refuses what the workflow wants to publish. The switch is in Settings, Pages, Source: "GitHub Actions".
Then start the workflow.

**The way back to the old site:** in the same place choose "Deploy from a branch", `gh-pages`, `/ (root)`, and save. If
the old site does not come back: in Settings, Environments, `github-pages`, allow the branch `gh-pages`, then push an
empty commit to `gh-pages`, which publishes it again. After that, do not start the workflow: it could put the new site
back online.

After either switch, check that the custom domain is still set on the Pages page. My project sites use it too.

## Do not delete

- **`public/sw.js`**: the old site left a service worker in the browsers of its visitors, which keeps showing them the
  old site. This file removes it. Someone can come back after years, so it stays for good. `tests/old-helper.spec.js`
  opens the real old site, then this one in the same browser, and fails without the file.
- **The branch `gh-pages`**: the old site as it was online. It is the way back, and the test needs it.
- **The branch `master`**: my [food delivery demo](https://github.com/NigelMarshal/react-fooddelivery-app) reads its
  menu from there.

## History

Until December 2026 this was a Gatsby site. Its last version is commit `aa7e1a8`.
