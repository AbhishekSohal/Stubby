# Stubby · V1.12 release record

**Owner** — Abhishek Sohal  
**Decision on 29 December 2026** — Candidate prepared. Hold public release. No exception has been approved.

**30 December 2026 update** — The same-title navigation revision remains a local test candidate. Live Google navigation, installed Chrome checks and store review are still open.

Current package **0.3.0** · [27 file fingerprints](evidence/build.json) · [automated results](evidence/editions/matrix.md) · [browser instructions](START-HERE.md)

## Evidence and decision

| Area | Result | What to record or verify |
|---|---|---|
| Automated candidate | Pass | 179 cases including 21 recovery checks and 13 edition checks, four smoke groups, 57 V1 requirements with linked passing checks. The sender matrix and documentation examples pass separately. |
| Runtime scope | Pass, static review | Compared with the sync build, only content.js, google/media-detector.js and google/watchlist-button.js changed. The stored schema, permissions, site pattern, script order and worker are unchanged. See [package checks](evidence/editions/package.log). Confirm actual install warnings in Chrome. |
| Clean build on Chrome | Pending | OS, Chrome version and channel, package fingerprint, date, actions and results. Check icon and disclosures in both themes, original save flow, three recent titles, dashboard, search expansion, keyboard, Undo, offline and restart. |
| Upgrade and profile isolation | Pending | [Two-profile procedure](../tests/browser/GUIDE.md), both JSON reports, same ID, same unpacked path, actual full exit, all 20 records equal, second profile empty. Only use a disposable profile. |
| Existing open items | Pending | Carry forward the [V1.11 review](../docs/REVIEW.md), including installed timing evidence, narrow layouts, real search behavior, an enabled vs disabled comparison and failure handling. |
| Tester feedback | Pending | Opt-in and a trial with sample titles. Log issues and regressions below. No external trial is claimed. |
| Privacy, screenshots and listing | Hold | [Store review](STORE.md), public policy URL, consent and local security review, accurate declarations, support contact, name check and at least one genuine screenshot. |
| Git tag and submission | Pending | Source commit, approved candidate tag, version, fingerprint, publisher authorization, visibility, date and store receipt. Suggested tag for this candidate is `v0.3.0-beta.1` if approved unchanged. |
| Review and actual publication | Pending | Review outcome and any requested changes, release authorization, live listing link and independent installation confirmation. |

### Same-title navigation

Use unsaved samples. The [sync build](evidence/before-editions.json) and [current build](evidence/build.json) have the same Chrome version. Identify the ZIP by fingerprint. Run `node --test tests/edition-navigation.test.cjs` for deterministic delays. Record installed observations separately.

1. On Google, start with **Dune 2021** and search for **Dune** in the same tab. If the same document still shows the 2021 panel, **Use 2021 edition?** must leave the list unchanged. Wait for the new result. If the panel remains at 2021, only **Add 2021 to Watchlist** should save it. Try keyboard activation too.
2. If the year changes before Add, the old action must no longer save. Use the current action and compare the visible year with the only new dashboard entry. Repeat with **Dune 1984** as the explicit second query. No Add should appear for a conflicting year.
3. Try Back and Forward. Record query, visible year, action and saved year. Repeat **bear series** and **the bear** to check one record. A full page load starts a new document and may show ordinary Add immediately. Mark a transition you could not observe as unobserved.

### Synchronization retest

Compare the [prior build](evidence/before-sync.json) with the [current build](evidence/build.json) by fingerprint. Both use 0.3.0 for local testing.

1. In the popup, dashboard and embedded list, change a sample from To watch to Watching and back. Compare totals, filters and the reopened dashboard.
2. Remove a sample in the dashboard and the embedded list. Check the row and counts before and after Undo. Move focus to Search during Undo and verify that typing stays there.
3. Run `node --test tests/sync-recovery.test.cjs` for the simulated failures. QA-01 and QA-03 pass there. Normal manual clicks alone cannot establish behavior during a failed read or a missed notification.

### PR #1 retest

The [original beta](evidence/before-pr1.json) and [its test results](evidence/run/report.json) remain available for comparison. The revision keeps 0.3.0 for local testing. Compare the ZIP fingerprint with the [current record](evidence/build.json) before testing. Use a new build directory if an earlier ZIP is present.

1. Change a sample title from To watch to Watching, then back to To watch in each view. Reopen the dashboard to check the saved status and totals. The [automated checks](../tests/management.test.cjs) also simulate a missed notification between these selections.
2. After removing a sample title, activate Undo and immediately focus Search. Check that typing stays in Search. Repeat with keyboard focus left on Undo and check that Dismiss receives focus. Also try another control inside the Google list.

[PR #1 historical results](evidence/pr1/report.json) and the [current automated results](evidence/editions/report.json) cover the timing cases with simulated Chrome APIs. Record installed checks separately.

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
