<img src="icons/128.png" width="74" alt="">

# Stubby

Opt in to save a movie or series from Google Search. Type **my watchlist** on Google to find it again, or open the Chrome toolbar popup to see your three newest saves.

**Desktop Chrome · V1.13 beta candidate · Manifest V3 · 0.4.2 · Local storage and optional Google integration**

This is a local beta candidate. [V1.13 guide and migration warning](docs/V1.13.md) · [Release status](release/SIGNOFF.md) · [Privacy](privacy.html)

[Install](docs/INSTALL.md) · [Architecture](docs/HLD.md) · [Code walkthrough](docs/LLD.md) · [Data model](docs/DATA-MODEL.md) · [Verification](docs/REVIEW.md)

## Try it

Read the [privacy notice](privacy.html) before installing. With Google enabled, Stubby reads the submitted Google query and title panel locally on matching results pages. Page scripts can read controls and entries shown there. Only proceed if you agree. For a trial, use sample titles in a temporary, signed-out profile.

1. Use this repository’s root for development. To test only what ships, run `python tools/release.py` from the root and extract the ZIP in `dist/` into a new folder. In `chrome://extensions`, enable **Developer mode**, choose **Load unpacked** and select the chosen folder containing [manifest.json](manifest.json). Leave any everyday installation in its original profile. [Detailed instructions](docs/INSTALL.md) cover upgrades and troubleshooting.
2. Open the popup and choose how to add your first title. Saved titles are readable in this Chrome profile. You can change your choice at any time using the settings gear beside **My Watchlist** in the dashboard.
   - **Use Stubby without Google** — Click **+** in the popup. In the dashboard, enter **Interstellar**, **2014** and **Movie**, then save. Check that Interstellar appears in the dashboard or popup.
   - **Enable Google Search** — Integration stays on until you switch it off. Search for **Interstellar movie** on www.google.com. Select **Add to Watchlist** on the matching English panel. If the panel is missing, use **+** as described above.
3. Open the popup and change Interstellar to **Watching**. Verify the status in the dashboard. With Google Search enabled, you can also search **my watchlist** on Google to see the updated status.
4. Open **Dashboard** to filter, sort, pick a title or manage the full list. You can reopen the popup and dashboard offline.

Google sometimes displays a numbered title. Searching **dune** or **dune 1** can match *Dune: Part One*, while **dune 3** matches *Dune: Part Three*. Stubby saves the full displayed title. If the matching panel says only **Movie** or **Film**, check its release year and enter it beside **Add to Watchlist**. Leave the field empty if unsure. See the [panel checks](release/SIGNOFF.md#panel-retest).

### Which view should I use?

| Where | What it does |
|---|---|
| A movie or TV result | Save a recognized title once. If you remove a year from a search and the same edition remains, choose the year before adding it. Reopening a saved result shows its saved state. |
| Toolbar popup | See the three latest additions across all statuses, update progress or open the dashboard. The **+** button opens the manual form there. |
| Google search for `my watchlist` | See three titles and the total count. **Expand watchlist** appears when there are more. Edit a status, press Escape to cancel removal, or undo a confirmed removal. Native results remain accessible. |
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

The first command runs the documented example and checks the message permissions against the worker. The second runs the V1 regression suite on disposable data and writes a fresh report. The earlier [V1.12 candidate run](release/evidence/panels/matrix.md) is historical. Rebuild the runtime ZIP with `python tools/release.py` using Python 3.9 or newer. [Browser checks](tests/browser/GUIDE.md) cover installation, real Google results, multiple Chrome profiles and restart behavior. The [evidence review](docs/REVIEW.md) identifies what remains unverified.

**Follow one title through the code.** Read [the component map](docs/HLD.md), then [the two-tab save walkthrough](docs/LLD.md). Compare the saved record with [The Bear example](docs/DATA-MODEL.md). To replay an earlier detection bug safely, run `node tests/learn-v1.10.cjs`.

## Project status

V1.13 adds persistent Google consent. Only the experimental 0.4.0 vault requires a one-time conversion with the old passphrase. Test with samples first. The search phrase, dashboard, local model and permissions stay the same. The popup and dashboard link to a local privacy page. Installed acceptance, tester feedback and store review remain open. No release has been submitted or published.

| Milestone | Scope |
|---|---|
| V1 | Local movie and TV watchlist for Chrome. This repository contains the current implementation. |
| V2 | Planned catalogue matching, real posters, ratings, India streaming availability, title details and file portability. |
| V3 | Planned accounts, sync and a standalone web dashboard. |
| V4 | Planned opt-in AI recommendations and assistant features. |

The previous proof of concept and earlier code are kept in `legacy/` for comparison. Use the root files for V1.13.

The [SRS](docs/SRS.md) defines scope, the [RTM](docs/RTM.md) connects requirements to tests and the [ADR register](docs/ADR.md) explains the choices. Older version guides are historical. Use this page for the current build.

The dashboard bundles Barlow Condensed. See its [SIL Open Font License](fonts/OFL.txt).
