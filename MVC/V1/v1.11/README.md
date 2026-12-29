# My Watchlist

Save a movie or series from Google Search. Type **my watchlist** on Google to find it again, or open the Chrome toolbar popup to see your three newest saves.

**Desktop Chrome · Manifest V3 · Local storage · Unpacked build**

[Install](docs/INSTALL.md) · [Architecture](docs/HLD.md) · [Code walkthrough](docs/LLD.md) · [Data model](docs/DATA-MODEL.md) · [Verification](docs/REVIEW.md)

## Try it

1. Extract the project. In `chrome://extensions`, enable **Developer mode**, choose **Load unpacked** and select the directory containing the project's main [manifest.json](manifest.json). Existing users can keep their V1.10 installation. [Detailed instructions](docs/INSTALL.md) cover upgrades and troubleshooting.
2. Search for **Interstellar movie** on www.google.com. When a matching English panel appears, select **Add to Watchlist**. If the panel is missing, open the toolbar popup and click **+** to enter the title, year and type yourself.
3. Open the popup and change Interstellar to **Watching**. Search **my watchlist** on Google. The same title should show its updated status.
4. Open **Dashboard** to filter, sort, pick a title or manage the full list. You can reopen the popup and dashboard offline.

### Which view should I use?

| Where | What it does |
|---|---|
| A movie or TV result | Save a recognized title once. Reopening the same result shows its saved state. |
| Toolbar popup | See the three latest additions across all statuses, update progress or open the dashboard. The **+** button opens the manual form there. |
| Google search for `my watchlist` | Preview three titles. **Expand watchlist** appears when there are more. Edit a status or remove and undo in place. Native results remain accessible. |
| Dashboard | Search by title, filter by status and type, change sort order, add missing titles and browse the flipboard. **Pick for me** randomly selects from visible titles still to watch or in progress. |

### Privacy and limits

The extension saves your list in this Chrome profile. It has no account, catalogue API, analytics or application server. Searches still go to Google. **Page scripts can read titles displayed in the embedded Google panel.** To view your list outside the search page, use the popup or dashboard. Removing the extension can erase its local list. V1 has no backup or sync feature.

Google sometimes changes the page or returns no usable panel. The detector intentionally skips ambiguous matches. A film and TV show can share a name. Two films with identical normalized names and years can collide. See [limits, evidence and follow-ups](docs/REVIEW.md).

## For developers

No build step or package install is required. For the development checks, use Node.js 24 in the directory with the main manifest.

```sh
node tests/check-docs.cjs
node tests/run.cjs
```

The first command runs the documented example and checks the message permissions against the worker. The second runs the V1 regression suite on disposable data and writes a fresh report. Its banner still says V1.10, the milestone that introduced the runner. [Browser checks](tests/browser/GUIDE.md) cover installation, real Google results, multiple Chrome profiles and restart behavior. The [evidence review](docs/REVIEW.md) identifies what remains unverified.

**Follow one title through the code.** Read [the component map](docs/HLD.md), then [the two-tab save walkthrough](docs/LLD.md). Compare the actual stored value with [The Bear example](docs/DATA-MODEL.md). To replay an earlier detection bug safely, run `node tests/learn-v1.10.cjs`.

## Project status

V1.11 is the documentation milestone. The manifest retains version `0.2.0` and the development name **Watchlist PoC**. V1.12 covers beta and release review. Store publication is pending.

| Milestone | Scope |
|---|---|
| V1 | Local movie and TV watchlist for Chrome. This repository contains the current implementation. |
| V2 | Planned catalogue matching, real posters, ratings, India streaming availability, title details and file portability. |
| V3 | Planned accounts, sync and a standalone web dashboard. |
| V4 | Planned opt-in AI recommendations and assistant features. |

The [SRS](docs/SRS.md) defines scope, the [RTM](docs/RTM.md) connects requirements to tests and the [ADR register](docs/ADR.md) explains the choices. Older version guides are historical. Use this page for the current build.

The dashboard bundles Barlow Condensed. See its [SIL Open Font License](fonts/OFL.txt).
