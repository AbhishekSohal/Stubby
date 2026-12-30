# Stubby · V1.12 release record

**V1.13 · 0.4.2 · 30 December 2026.** Local testing only. Follow the [current consent and migration instructions](../docs/V1.13.md) and [current package fingerprints](evidence/build.json). The V1.12 material below is historical. Do not use its store text or installed results to sign off this version.

**Owner** — Abhishek Sohal  
**Decision on 29 December 2026** — Candidate prepared. Hold public release. No exception has been approved.

**30 December 2026 update** — The panel revision includes the UI improvements and same-title navigation fix and remains a local test candidate. Live Google navigation, installed Chrome checks and store review are still open.

Current package **0.3.0** · [27 file fingerprints](evidence/before-vault.json) · [automated results](evidence/panels/matrix.md) · [browser instructions](START-HERE.md)

## Evidence and decision

| Area | Result | What to record or verify |
|---|---|---|
| Automated candidate | Pass | 208 cases including 21 recovery checks, 13 edition checks, 14 UI checks and 13 panel checks, four smoke groups, 57 V1 requirements with linked passing checks. The sender matrix and documentation examples pass separately. |
| Runtime scope | Pass, static review | Only the Google detector, action and page controller changed since the UI build. The stored schema, permissions, site pattern, script order and worker are unchanged. See [package checks](evidence/panels/package.log). Confirm actual install warnings in Chrome. |
| Clean build on Chrome | Pending | OS, Chrome version and channel, package fingerprint, date, actions and results. Check icon and disclosures in both themes, original save flow, three recent titles, dashboard, search expansion, keyboard, Undo, offline and restart. |
| Upgrade and profile isolation | Pending | [Two-profile procedure](../tests/browser/GUIDE.md), both JSON reports, same ID, same unpacked path, actual full exit, all 20 records equal, second profile empty. Only use a disposable profile. |
| Existing open items | Pending | Carry forward the [V1.11 review](../docs/REVIEW.md), including installed timing evidence, narrow layouts, real search behavior, an enabled vs disabled comparison and failure handling. |
| Tester feedback | Pending | Opt-in and a trial with sample titles. Log issues and regressions below. No external trial is claimed. |
| Privacy, screenshots and listing | Hold | [Store review](STORE.md), public policy URL, consent and local security review, accurate declarations, support contact, name check and at least one genuine screenshot. |
| Git tag and submission | Pending | Source commit, approved candidate tag, version, fingerprint, publisher authorization, visibility, date and store receipt. Suggested tag for this candidate is `v0.3.0-beta.1` if approved unchanged. |
| Review and actual publication | Pending | Review outcome and any requested changes, release authorization, live listing link and independent installation confirmation. |

### Panel retest

The [current build](evidence/before-vault.json) and [earlier UI build](evidence/before-panels.json) both show 0.3.0. Check the fingerprint. Reload the same unpacked folder, then refresh the Google results tabs. Installed results are pending. Record the actual heading and subtitle for any mismatch.

1. Search **interstellar**. If already saved, expect one **Added to Watchlist** control. Otherwise expect one Add button.
2. Search **dune**, then **dune 1**. For a full *Dune: Part One* panel the same saved entry should appear under both queries. Change to **dune 3**. Never offer Part One under that query. Add *Dune: Part Three* once its matching panel appears. Check for two distinct titles on the dashboard.
3. Search **nakhrewaalii**. When its subtitle is just **Movie**, expect a blank **Release year** field below it. Try an incomplete year. Verify nothing was saved, then supply a verified four-digit release year and press Enter. Check the dashboard. A full panel with valid year, genre and runtime uses the ordinary button.
4. Try a different part number while an old panel is visible. Check a non-film query and return with Back. A stale control must never write. If Google omits a supported panel, test the popup **+** route separately.

### UI retest

Use the [current fingerprint](evidence/before-vault.json) to distinguish this ZIP from the [edition build](evidence/before-ui.json). Both show version 0.3.0. Record the actual results below. The [automated tests](../tests/ui-polish.test.cjs) use simulated inputs.

1. Start empty. Check the name and **+** tooltip in the popup. Follow the manual route. Reject `201x`, correct it to ` 2014 ` with surrounding spaces and save one title. Confirm that the old error clears and the stored year is 2014.
2. Reopen the dashboard. Check **From your list** on open, **Your selection** after choosing a row and **Tonight’s pick** after pressing Pick for me. Compare the statuses before and after.
3. With four sample titles check the three most recent in the popup, **Showing 3 of 4** on Google and all four after expanding. Use a recent title. Press Down twice quickly from To watch and verify Watched, keyboard focus and the reopened dashboard.
4. Try Escape on both Cancel and Remove now in separate attempts on Google and the dashboard. Verify focus returns to the correct Remove button. Confirm a separate removal and test Undo.
5. Test Google light and dark against the opposite OS theme. Refresh after switching. Resize a supported result, check zoom and verify that one action remains readable beside or below the title.

### Same-title navigation

Use unsaved samples. The [sync build](evidence/before-editions.json) and [current build](evidence/before-vault.json) have the same Chrome version. Identify the ZIP by fingerprint. Run `node --test tests/edition-navigation.test.cjs` for deterministic delays. Record installed observations separately.

1. On Google, start with **Dune 2021** and search for **Dune** in the same tab. If the same document still shows the 2021 panel, **Use 2021 edition?** must leave the list unchanged. Wait for the new result. If the panel remains at 2021, only **Add 2021 to Watchlist** should save it. Try keyboard activation too.
2. If the year changes before Add, the old action must no longer save. Use the current action and compare the visible year with the only new dashboard entry. Repeat with **Dune 1984** as the explicit second query. No Add should appear for a conflicting year.
3. Try Back and Forward. Record query, visible year, action and saved year. Repeat **bear series** and **the bear** to check one record. A full page load starts a new document and may show ordinary Add immediately. Mark a transition you could not observe as unobserved.

### Synchronization retest

Compare the [prior build](evidence/before-sync.json) with the [current build](evidence/before-vault.json) by fingerprint. Both use 0.3.0 for local testing.

1. In the popup, dashboard and embedded list, change a sample from To watch to Watching and back. Compare totals, filters and the reopened dashboard.
2. Remove a sample in the dashboard and the embedded list. Check the row and counts before and after Undo. Move focus to Search during Undo and verify that typing stays there.
3. Run `node --test tests/sync-recovery.test.cjs` for the simulated failures. QA-01 and QA-03 pass there. Normal manual clicks alone cannot establish behavior during a failed read or a missed notification.

### PR #1 retest

The [original beta](evidence/before-pr1.json) and [its test results](evidence/run/report.json) remain available for comparison. The revision keeps 0.3.0 for local testing. Compare the ZIP fingerprint with the [current record](evidence/before-vault.json) before testing. Use a new build directory if an earlier ZIP is present.

1. Change a sample title from To watch to Watching, then back to To watch in each view. Reopen the dashboard to check the saved status and totals. The [automated checks](../tests/management.test.cjs) also simulate a missed notification between these selections.
2. After removing a sample title, activate Undo and immediately focus Search. Check that typing stays in Search. Repeat with keyboard focus left on Undo and check that Dismiss receives focus. Also try another control inside the Google list.

[PR #1 historical results](evidence/pr1/report.json) and the [current automated results](evidence/panels/report.json) cover the timing cases with simulated Chrome APIs. Record installed checks separately.

### Trial notes to complete

Use sample data. Keep the extension ID comparison as a yes/no observation. Omit account details, personal searches, profile paths, stored titles and unrelated tabs. Review exported reports before sharing, as they contain technical details including browser user agent and event times.

| Date and anonymous run ID | Build, OS and Chrome version | Step and expected behavior | Actual behavior | Pass, fail or blocked | Evidence |
|---|---|---|---|---|---|
| | | | | | |

### Issue triage

If data is lost, titles are exposed unexpectedly, or a core save or retrieval path is blocked, stop release. Preserve reproducible steps using sample data. Record a fix and a retest on the new candidate. Other unresolved acceptance checks require explicit review of impact, work-around, owner, date, approval and follow-up under [SRS section 7](../docs/SRS.md). Add evidence to the [RTM](../docs/RTM.md) before closing the gate.

| Issue and test ID | Impact and reproduction | Owner | Fix or decision | New build and retest |
|---|---|---|---|---|
| | | | | |

**No tester results have been entered.** Empty rows indicate missing evidence. An upload, store review and a publicly available build are distinct outcomes.

## V1.13 · Local verification record

0.4.2 retains the V1.12 record format and requires explicit Google opt-in. Tests of 0.4.0 do not cover this build. Review [the changed assumptions and upgrade procedure](../docs/V1.13.md). The [production-worker tests](../tests/vault.test.cjs) use simulated Chrome APIs. Release remains on hold for installed consent and migration checks, live searches, timings, external feedback, storage and privacy review, support and store assets. No publisher approval, tag or publication is implied.
