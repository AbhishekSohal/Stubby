# Stubby · V1.12 release record

**Owner** — Abhishek Sohal  
**Decision on 29 December 2026** — Candidate prepared. Hold public release. No exception has been approved.

Current package **0.3.0** · [27 file fingerprints](evidence/build.json) · [automated results](evidence/run/matrix.md) · [browser instructions](START-HERE.md)

## Evidence and decision

| Area | Result | What to record or verify |
|---|---|---|
| Automated candidate | Pass | 138 cases, four smoke groups, 57 V1 requirements with linked passing checks. The sender matrix and documentation examples pass separately. |
| Runtime scope | Pass, static review | No JavaScript, stored schema, permission, site pattern, content script order or worker change from V1.11. Confirm actual install warnings in Chrome. |
| Clean build on Chrome | Pending | OS, Chrome version and channel, package fingerprint, date, actions and results. Check icon and disclosures in both themes, original save flow, three recent titles, dashboard, search expansion, keyboard, Undo, offline and restart. |
| Upgrade and profile isolation | Pending | [Two-profile procedure](../tests/browser/GUIDE.md), both JSON reports, same ID, same unpacked path, actual full exit, all 20 records equal, second profile empty. Only use a disposable profile. |
| Existing open items | Pending | Carry forward the [V1.11 review](../docs/REVIEW.md), including installed timing evidence, narrow layouts, real search behavior, an enabled vs disabled comparison and failure handling. |
| Tester feedback | Pending | Opt-in and a trial with sample titles. Log issues and regressions below. No external trial is claimed. |
| Privacy, screenshots and listing | Hold | [Store review](STORE.md), public policy URL, consent and local security review, accurate declarations, support contact, name check and at least one genuine screenshot. |
| Git tag and submission | Pending | Source commit, approved candidate tag, version, fingerprint, publisher authorization, visibility, date and store receipt. Suggested tag for this candidate is `v0.3.0-beta.1` if approved unchanged. |
| Review and actual publication | Pending | Review outcome and any requested changes, release authorization, live listing link and independent installation confirmation. |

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
