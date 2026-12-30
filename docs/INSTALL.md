# Install and verify Stubby

[Project overview](../README.md) · [Installed test procedure](../tests/browser/GUIDE.md) · [Limitations](REVIEW.md)

Read the [beta disclosure](../release/START-HERE.md) and [privacy policy](../privacy.html) first. Proceed only if you agree. Use desktop Chrome. The extension runs directly from its files. You need Node.js only to run the developer tests.

## First installation

1. Extract the beta ZIP into a folder you intend to keep. At the top level, look for [manifest.json](../manifest.json), [popup.html](../popup.html), [dashboard.html](../dashboard.html) and the `background` directory together. Avoid the separate test builds.
2. Visit `chrome://extensions`. Switch on **Developer mode**, click **Load unpacked** and choose that folder. Chrome should list **Stubby** version **0.4.2**.
3. Click Chrome's Extensions menu and pin the watchlist if you want a toolbar shortcut. Open the popup and follow the [consent and upgrade guide](V1.13.md). Choose **Open Dashboard**. A fresh profile should show an empty collection.
4. For Google checks, choose **Enable Google Search** on first open or enable it in dashboard settings. Refresh any Google results tabs that were already open. Use the English results page on `https://www.google.com/search`. The extension needs access to this site for the button and embedded list.

Chrome describes [loading and reloading unpacked extensions](https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world) in its developer guide.

## Already running Watchlist PoC?

For a trial, leave the working installation alone. Test the new beta separately using an unsigned temporary profile. The beta changes the name, icons, visible privacy disclosures and packaged files. It reads 0.3.0 records in place. An encrypted 0.4.0 profile requires explicit conversion to readable records. Use only sample data in this beta.

For an intentional in-place update after testing, keep the same Chrome profile and unpacked directory. Check local changes before replacing files, use **Reload** on the existing extension and refresh open Google tabs. Verify the extension ID and collection afterward. Loading a second folder can create a second installation with a separate list.

**Keep your existing installation if your list appears empty.** Check the profile, extension ID, loaded directory, active filters and read errors first. Chrome documents that removing an extension clears [its local storage](https://developer.chrome.com/docs/extensions/reference/api/storage). A copy of the code directory contains no backup of the saved titles.

## Check the main workflow

Use a temporary profile if you want a clean list. Use clearly identifiable samples. Leave real entries untouched.

| Action | Expected result |
|---|---|
| Use **+** in the popup. Add The Bear, 2022, TV Show. | The dashboard opens its form, saves once and shows **To watch**. A manually added title may have no season count. |
| Change it to Watching. Try adding the same title again. | One row remains. Progress and the original add time survive. |
| Search Google for `bear series` when a matching 2022 TV panel is available. | The result shows an existing save. If the panel is absent, record that condition separately. |
| Add three more samples. Open the toolbar and then search `my watchlist`. | The toolbar shows 3 of 4. Expand on Google to see all four. |
| Filter the dashboard to TV shows and pick a title. | Selection stays within the visible, unwatched set. The picker is disabled if none qualify. |
| Remove a test title in the dashboard, confirm, then use Undo there. | The row returns with its previous status unless another tab has already saved a replacement. |

This is a short walkthrough. The [two-profile checks](../tests/browser/GUIDE.md) verify more conditions. Build the isolated diagnostic kit with `node tests/build-checks.cjs ../New-Watchlist-QA` from the project root using a fresh destination. Follow the generated START-HERE guide. Keep test files separate from your normal installation.

## Troubleshooting

| Symptom | Check first |
|---|---|
| Chrome reports a missing manifest | Extract the ZIP and select the directory that directly contains the main manifest. |
| Popup works, Google button is missing | Refresh the tab, check site access, the host and the exact `/search` path. The panel needs a single supported title and a nearby compatible subtitle. Try the manual form if Google returns a different layout. |
| No embedded list | Use `my watchlist` with one space as the submitted query. Other Google hosts and alternative results paths are outside the current integration. |
| Only three entries appear | This is the toolbar preview limit. Open the dashboard or expand the panel on Google. |
| Could not confirm a save | Reopen the dashboard and check whether the title exists before retrying. A reply can be lost after a write. |
| Warning about unreadable entries | Readable titles remain available. Preserve the affected profile. Record the error and steps without sharing the contents of your list. |
| Old UI or stale dashboard | Check for multiple unpacked copies, the loaded folder and the extension ID. Reload the correct entry, reopen the dashboard and refresh Google. |

For a bug report, include the desktop OS, full Chrome build and channel, expected behavior, actual behavior and minimal steps using a sample title. Omit personal URLs, storage values and other browser tabs.
