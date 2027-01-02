# Stubby 0.4.2 · Check the store installation

[Chrome Web Store](https://chromewebstore.google.com/detail/stubby/imobianbclhadaebldfhkleacfamlgkl) · [Privacy](https://abhisheksohal.github.io/Stubby/privacy.html) · [Release record](SIGNOFF.md)

Use desktop Chrome and public sample titles. Leave your usual profile and any unpacked copy intact.

1. Choose **Profile → Add Chrome profile** and continue without an account. Open the store link in that profile. Choose **Add to Chrome**, review the permissions and confirm **Add extension**.
2. Open `chrome://extensions` and verify one Stubby installation. Check version **0.4.2** and ID `imobianbclhadaebldfhkleacfamlgkl` in Details or its address. Record a different version separately.
3. Choose **Use Stubby without Google**. The dashboard should be empty. Use **+** to add *The Bear* (2022, TV Show). Mark it **Watching**. Check the popup. Google results should show no Stubby controls.
4. Fully exit Chrome when safe and reopen the same profile. Check that one entry remains **Watching** and Google integration stays off.
5. To test the optional integration, read the disclosure and opt in using the dashboard gear. On www.google.com search **Interstellar movie**. On a matching English panel, save the film. Search **my watchlist** and check both titles. If the panel is missing, record that separately.
6. Turn integration off. Check that Stubby controls disappear on Google, including after reload, and the dashboard retains both titles.

Record the date, OS, Chrome version, installed version, ID, outcomes and any skipped steps in [the release record](SIGNOFF.md). A visible listing alone cannot verify installation. Use [GitHub Issues](https://github.com/AbhishekSohal/Stubby/issues) for reproducible problems with sample data.

---

## Archive · V1.12 beta

The following notes preserve earlier decisions. Use the 0.4.2 instructions above for the published version.

**Desktop Chrome · 0.3.0 · Local testing only · Public release on hold**

V1.12 is the roadmap checkpoint. Chrome uses the version inside the manifest to track upgrades. This candidate moves from 0.2.0 to 0.3.0. Google still recognizes **my watchlist** through the extension. The dashboard still calls the collection **My Watchlist**.

## Before anyone installs

Give each tester the [privacy policy](../privacy.html) and this explanation first. Use the same disclosure when asking a tester for an explicit opt-in.

> Stubby checks the query and title panel on Google Search locally, including queries unrelated to films. It saves titles you add, viewing status and timestamps in this Chrome profile. Page scripts can see the save state and entries shown on Google. Opening the popup or dashboard keeps that view outside the Google page. Stubby has no server or sync. Removing the extension erases its saved list. Do you agree to this processing for a trial with sample data?

Wait for agreement before a trial. If declined, skip installation. Keep any record of the decision private. Test with synthetic or public example titles in an unsigned temporary Chrome profile. This beta process is separate from the public product consent review in [STORE.md](STORE.md).

## Which package goes where?

| Item | Purpose |
|---|---|
| Stubby-V1.12-Beta.zip | Extract into a fresh, permanent test folder. Choose the folder containing manifest.json in Chrome. The same ZIP is the candidate for eventual review if all checks clear. |
| Source archive | Open in VS Code. Includes documentation, developer tests, editable artwork, release tooling and the QA fixture generator. Keep it out of the store upload. |
| [Chrome checks](../tests/browser/GUIDE.md) | Run `node tests/build-checks.cjs ../Stubby-QA-new` from the project root to generate two diagnostic copies for disposable profiles. These copies have extra test pages. Never replace a real installation with either of them. |

**Keep your current profile intact.** A new unpacked folder can get a different extension ID and a separate list. A new name does not migrate data. Never uninstall your original extension to switch names. See the [upgrade notes](../docs/INSTALL.md).

## Run the actual beta

In a test profile with the diagnostic extensions disabled, open `chrome://extensions`. Enable Developer mode, choose **Load unpacked**, select the extracted beta folder, and pin **Stubby**. Check the name, version, bookmark icon and the Privacy link. Refresh previously open search results. Record OS and stable Chrome version in [SIGNOFF.md](SIGNOFF.md).

| Try | Expect |
|---|---|
| Start clean and open the dashboard from the toolbar. | Empty collection. The Privacy link opens a bundled page, including offline. |
| Search **bear series** on www.google.com and save The Bear if the English 2022 TV panel appears. Search **the bear** next. | One record. The second result should say Added. Distinguish a missing Google panel from a valid panel with no action. Use the manual form to continue the other checks if necessary. |
| Save Interstellar, Breaking Bad and Dark. Use the popup **+** for at least one title. | The popup shows the latest three. Search **my watchlist** and expand for all four. The dashboard shows four with filters cleared. Google results remain accessible. |
| Change the newest title to Watching in the popup. Check both other views, filter by status and try Pick for me. | Progress agrees. The flipboard picks among eligible visible entries. |
| Remove a sample, Undo and restart Chrome completely. Open the dashboard offline. | The entry returns with its previous status and all four survive. Restore network access afterward. |
| Try an unrelated search, both themes, narrow width, zoom, Tab, Enter and Escape. | No stray save control, clipping or unreachable action. Check errors in the extension manager. |

Follow the [UI retest](SIGNOFF.md#ui-retest), including the empty state on first use. After the four-title check, try the [panel retest](SIGNOFF.md#panel-retest) and [same-title navigation checks](SIGNOFF.md#same-title-navigation). Record whether Google reuses the page or loads a fresh document.

Next run the [guided two-profile checks](../tests/browser/GUIDE.md) with the ordinary beta disabled in those profiles. Keep both exported reports and your notes on the actual browser exit and profiles. Follow [the live evidence sheet](../docs/regression/LIVE.md) for individual test IDs. Repeat the ordinary beta flow after any fix. A simulated pass cannot establish an installed result.

## What the release tooling teaches

The experimental PoC lived beside tests and developer files. Packaging the whole directory would include test fixtures and internal notes. The Python builder copies an explicit list of 27 runtime files into a ZIP with manifest.json at its root. It reopens the ZIP, compares filenames and bytes, and checks the result against the [recorded build](evidence/before-vault.json). Keeping ordering, timestamps and permissions fixed makes a repeat build comparable across machines. A matching SHA-256 fingerprint means the bytes match that record. It says nothing about browser behavior or who produced the record.

From the source root use Node.js 24 and Python 3.9 or newer. Neither tool is needed for ordinary installation.

```sh
node tests/check-docs.cjs
node tests/run.cjs
python tools/release.py
python tools/release.py --verify dist/Stubby-V1.12-Beta.zip
```

Use `python3` if that is your interpreter name. To check the downloaded beta, pass its actual path to `--verify`. If an older ZIP already occupies the default path, use `python tools/release.py --out dist/Stubby-V1.12-UI-Beta.zip` and verify that path instead. The existing record pins this candidate. For a later version, preserve this record in source control, update the version and allowlist deliberately, archive the previous proof, then use `--record` to create the next one and repeat all checks. To regenerate the separate kit, use `node tests/build-checks.cjs ../Stubby-QA-new` with a new location. No dependency install is required.

Review the [automated matrix](evidence/panels/matrix.md), [release checklist](SIGNOFF.md) and [listing draft](STORE.md). No publication, registration, payment or communication happens through these tools.
