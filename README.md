# Lacrosse Legends

Lacrosse Legends is a landscape, pixel-art lacrosse game for phone and desktop browsers. Play Exhibition or Shootaround, run a pro or college Franchise, or take a created player from the high-school showcase through college and into the pros. It uses vanilla JavaScript, HTML, CSS, Canvas 2D, and Web Audio.

This export uses the exact published game source from version 244 (commit `edbd57ebcd1d65a982b46a9489f8f3c9aeabe4ce`). The files in `dist/` are the editable game as well as the deployable site. The folder name is historical. No bundler, generated JavaScript bundle, or package install is required.

## Project layout

| Path | Contents |
| --- | --- |
| `dist/index.html` | Entry point, menus, match canvas, and script loading order |
| `dist/game.js`, `dist/aim.js`, `dist/settings.js` | Match loop, controls, gameplay tuning, and difficulty |
| `dist/franchise.js`, `dist/league.js`, `dist/career*.js` | Menus, Franchise simulation, and player Career |
| `dist/team-schedules.js`, `dist/awards.js`, `dist/college*.js` | Schedules, archives, awards, and college data |
| `dist/save-transfer.js` | Import and export for individual Franchise and Career slots |
| `dist/*.css`, `dist/crease-pixel.ttf` | Styles and the bundled pixel font |
| `dist/team-art/`, `dist/college-art/`, `dist/assets/` | Team and college graphics, plus game assets |
| `dist/soundtrack/`, `dist/menu-playlist.js`, `dist/stadium-audio.js` | Bundled menu tracks, audio credits, and stadium sound |
| `dist/app.webmanifest` | Standalone home-screen launch and icons |
| `.github/workflows/pages.yml` | Manual GitHub Pages publishing |
| `AGENTS.md` | Contribution rules for coding agents |

Menu music is by Shane Ivers of [Silverman Sound](https://www.silvermansound.com/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Track credits are available in the game. Keep the credits when moving or publishing the project.

## Run locally

From the extracted project root:

```sh
python -m http.server 8080 --bind 127.0.0.1 --directory dist
```

On Windows, `py` also works in place of `python`. Open [http://127.0.0.1:8080/](http://127.0.0.1:8080/) in a browser, tap **Tap to Start**, and choose a mode. Run via HTTP so the browser can load the assets and use its normal site storage. Use the in-game **How to Play** screen for controls.

## Edit, test, and build

Edit `dist/` directly. If you modify a file with a `?v=` reference in `index.html`, bump that reference to refresh cached copies. Use `node --check dist/game.js` as a syntax check, substituting each edited JavaScript file. Open a match in Exhibition, try controls and pause, and verify the affected menus and saves in a desktop and a mobile landscape viewport. Use a test slot for save work.

There is no compilation step. Deploy the contents of `dist/` together. `index.html` belongs at the top of the published site with its relative asset paths intact.

## Create a private GitHub repository

1. Extract this archive. Create an empty repository named `lacrosse-legends` at [GitHub New Repository](https://github.com/new). Select **Private** and leave GitHub's README, license, and ignore-file options off.
2. Open a terminal in the extracted folder, where `README.md` is, and run the commands below. Replace `YOUR-USERNAME` and sign in with GitHub if prompted. [GitHub's guide to uploading local code](https://docs.github.com/en/migrations/importing-source-code/using-the-command-line-to-import-source-code/adding-locally-hosted-code-to-github)
3. Open the repository in GitHub and grant each coding tool access only to this repository. Use branches and pull requests for concurrent work.

```sh
git init -b main
git add .
git commit -m "Import Lacrosse Legends"
git remote add origin https://github.com/YOUR-USERNAME/lacrosse-legends.git
git push -u origin main
```

## Publish to GitHub Pages

1. Open **Settings → Pages** for the repository. Under **Build and deployment → Source**, choose **GitHub Actions**.
2. Open **Actions → Publish Lacrosse Legends**, select `main`, and click **Run workflow**. The deploy job uploads `dist/` and reports the URL. Repeat after changes when you want to publish.
3. If you keep the repository private, check that your GitHub plan supports Pages from private repositories. The published Pages site can still be public even when the repository is private. Uploading the repository alone does not publish it. [GitHub Pages publishing settings](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

## Hosting, saves, and secrets

| Item | How it works on GitHub Pages |
| --- | --- |
| ChatGPT Sites hosting | Pages replaces static file serving. The game requires no ChatGPT login, database, server API, or AI service. League and opponent AI run in the browser. |
| Data and assets | The game reads bundled files. External credits and reference links are optional and do not supply gameplay data at runtime. |
| Franchise and Career saves | Current slots live in your browser's `localStorage`. The new URL has separate storage. On the existing site, choose **Export** on the corresponding slot screen. On the new site, choose **Import** on the same mode's slot screen and pick a destination. Export each slot you want to keep. |
| Other local state | Your settings and in-progress match checkpoint are browser-local. The slot export does not include device settings or an in-progress match. Finish any match before exporting a slot. |
| Secrets | None required by the game. GitHub Actions uses its managed `GITHUB_TOKEN`; no custom repository secrets are required. |

The export contains the game files and repository setup. It excludes personal save files, Git metadata, and the ChatGPT Sites hosting configuration.
