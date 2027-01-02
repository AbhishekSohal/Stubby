# V1.11 · Documentation review and open items

**V1.13 · 0.4.2.** See the [consent and upgrade guide](V1.13.md). Google integration starts off. Readable local records remain the default. This supersedes the experimental 0.4.0 design.

This is the historical V1.11 review. See the [release record](../release/SIGNOFF.md) for the published version and follow-up checks.

**29 December 2026 · Engineering review · Owner Abhishek Sohal**

[Overview](../README.md) · [Requirements](SRS.md) · [Traceability](RTM.md) · [Decisions](ADR.md)

This milestone documents the existing local product. The code fingerprint check compares all 21 recorded runtime files with V1.10. The application name, permissions, UI, stored format and version remain unchanged. V1.12 covers beta review and distribution.

## How to read the evidence

| Review question | Primary evidence | Interpretation |
|---|---|---|
| Can a new user get started and preserve an existing list? | [README](../README.md), [setup](INSTALL.md), [manifest](../manifest.json) | Steps reviewed against the manifest and Chrome guidance. Installed outcomes require Chrome. |
| Which component owns the data? | [HLD](HLD.md), [worker](../background/service-worker.js), [ADR-02 and ADR-05](ADR.md) | One browser profile, local records and a per-activation queue. |
| Which actions can each view request? | [LLD](LLD.md), [message policy](../background/message-policy.js), [documentation checks](../tests/check-docs.cjs) | Seven commands across four contexts. The Google integration has two distinct contexts. |
| Does the example match the implementation? | [Data model](DATA-MODEL.md), [media rules](../domain/media.js), [documentation run](review/checks.log) | Exercise the detector, a fixed clock, status changes, duplicate saves, Undo and the queued example. |
| Did behavior change? | [V1.10 evidence](regression/RESULTS.md), [V1.11 recheck](review/regression.log), [rerun matrix](review/run/matrix.md) | 134 regression cases, four smoke groups, 57 V1 items with automated checks. The mapping documents partial evidence. Two additional items belong to V2 and V3. |
| What is still uncertain? | [Installed record](regression/LIVE.md), [performance lab](regression/chrome-v19.json) | The Chrome restart and clean-install reports are absent from this review. The V1.9 timings are a frame-based proxy. |

Run `node tests/check-docs.cjs` and `node tests/run.cjs` from the project root with Node 24. The documentation checker is separate from the 134 tests. The [raw run](review/run/report.json) and [test log](review/run/suite.log) retain the V1.10 runner label. They come from the V1.11 review. It uses the actual worker scripts with simulated browser APIs. Its fingerprint comparison is specific to these unchanged files. If a later version changes them, retain the historical evidence and review a fresh baseline. Even a line-ending conversion can change a file's fingerprint.

## Privacy and operational limits

- The manifest requests `storage` and declares a content script on `https://www.google.com/search*`. The controller and worker check the exact `/search` path for watchlist actions. The popup opens a fixed local page directly, and the embedded panel uses the worker for that operation.
- The submitted query and supported heading are evaluated locally. The application has no provider requests, telemetry or cloud account. A search submitted to Google is still a search sent to Google.
- An open shadow root separates styling. A page script can inspect displayed text, including saved titles and visible status information. Use the popup or dashboard to browse outside the Google page. Content scripts also retain the platform's default storage access for change events. Worker checks restrict the command interface. They are only one security boundary.
- An unreadable row can be skipped with a warning. Counts then represent readable items. A failed refresh can leave a previously loaded snapshot visible. Reopen the view before repeating an uncertain edit.
- A pending Undo lives in one view. A status edit applies to the entry present when the worker runs it. Removing and deliberately re-adding a title can reuse its ID. A newer copy wins over Undo.
- The [100-title dashboard lab](regression/chrome-v19.json) measured a 31.8 ms repeat p95 to the second frame on the recorded V1.9 setup. A first-paint trace is still missing. The proposed 500 ms target and the observed frame timing are different quantities.

## Open items and ownership

**No release exception has been approved in this review.** The owner is Abhishek Sohal for each item below. A missing report means the outcome remains unverified here. It does not establish that the check failed.

| Item | Impact | Follow-up and decision point |
|---|---|---|
| LIVE10 · T-031, T-032, T-034, T-041, T-047 | Simulations cannot establish installed persistence, profile isolation or upgrade safety. | Before beta sign-off, review the two [profile reports and observations](regression/LIVE.md). If already generated, reuse them. Record OS, Chrome build, actual exit and same ID. |
| T-003, T-043, T-044, T-050, T-056, T-059 | Google layout, keyboard, theme and network behavior can differ on a live machine. | Review the [live flow](../tests/browser/GUIDE.md) on the ordinary build by V1.12. Record regressions with sample titles and sanitized steps. |
| T-038, T-039, T-049 | A frame proxy cannot establish real paint time or every long-list condition. | At release review, retain the installed trace and document the enabled versus disabled judgment. Follow the performance protocol in the RTM. |
| ADR-06 · shared page | The embedded list is visible to the page. | At V1.12, review disclosure wording and the need for a viewing preference or stronger isolation. Check storage-event behavior if the design changes. |
| ADR-03, ADR-04 · aliases and matching | Conservative detection misses some results. Local identity can merge distinct titles or separate aliases. | Keep manual entry and monitor wrong matches during beta. Review provider-backed IDs at V2.3. |
| ADR-02 · profile loss | V1 cannot recover a removed local list or move it automatically. | Disclose before beta. Review file portability at V2.9 and optional sync at V3.6. |

If a release exception is proposed, record its test ID, risk, work-around, owner, date, approval and retest plan in the RTM. Unresolved data loss, privacy leaks or a blocked core save or retrieval flow prevent release under the SRS.

## Explain it in a design interview

**Why can two tabs both show Add?** They read the same earlier state. A button label is a preview. The worker checks again inside one queued operation. Demonstrate the three commands in [the walkthrough](LLD.md) and the retained Watching state.

**Why keep a repository?** The Chrome adapter implements four small operations. The application service can reuse its validation and duplicate logic with another adapter. The documented example supplies a fixed clock and temporary storage for repeatability.

**Where would this design stop working?** The queue coordinates one active worker. Cross-device editing would require explicit remote identity and conflict handling. Full-list reads still cost more as the collection grows. Measure both before committing to a new design.
