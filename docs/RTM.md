# Watchlist · Requirements Traceability Matrix

**V1.13 update.** The [consent and storage design](V1.13.md) and the amendment below supersede earlier automatic Google activation and readable persistence descriptions. The domain model stays unchanged.

**Baseline 1.0 · 21 December 2026 · Current work V1.13 · Amendment C · 30 December 2026 · Owner Abhishek Sohal**

[Requirements](SRS.md) · [Traceability and tests](RTM.md) · [Architecture decisions](ADR.md) · [Current build](../README.md) · [Documentation review](REVIEW.md) · [Beta release](../release/SIGNOFF.md)

## How to use this file

V1.1 closed for refactoring. V1.2 developer confirmed. V1.3 closed after developer-reported live checks. V1.4 closed after the developer confirmed all requested live checks on the corrected build (USER4FIX). V1.5 closed after the developer reported all live checks passed (USER5). V1.6 closed on the developer’s live confirmation (USER6). V1.7 has a developer success report and four screenshots (USER7). The developer reported the base V1.8 build working (USER8). The developer reported the revised popup working (POP8USER). The developer reported the DET-02 fix working (USERDET02). The V1.9 Chrome lab report and developer confirmation are logged as CHROME9 and USER9. RC10 covers the automated V1.10 subset. DOC11 records the previous documentation review. BETA12 verifies the Stubby package and simulated checks. Installed checks remain separate. For each requirement, find its SRS ID, primary stage, decision and test. Update progress and evidence after running the test. The short test codes are permanent. Each test is defined by the action and expected result in its row.

**Initial snapshot** uses the PoC code and developer feedback. P = prototype behavior exists or is partially evidenced. G = gap or stronger acceptance test needed. W = current work. D = deferred beyond V1. These are planning states only. Read the Result column for current evidence. USER3 is a group confirmation and does not establish a specific profile-isolation or 20-record snapshot test. Every verification entry starts as **NR** (no documented baseline run). Use PASS, FAIL or BLOCKED with a run ID after testing. Never convert a PoC report directly into a release pass.

**Coverage** · 37 functional requirements + 15 quality requirements + 7 MVP additions = 59 tracked items. 57 apply to V1. File portability and cloud synchronization have separate later gates. All V1 rows also feed V1.10 and V1.12.

## Google detection

| SRS ID | Stage | Decision | State | Test | Action and expected result | Result / run |
|---|---|---|---|---|---|---|
| FR-01.1 | V1.4 | ADR-03 | P | T-001 | Interstellar with 2014 and 2h 49m produces one movie candidate. | PASS / HEADER4 + FIX4, USER4FIX group report |
| FR-01.2 | V1.4 | ADR-03 | P | T-002 | Breaking Bad with 2008 and 5 seasons produces one TV candidate. | PASS / HEADER4 + FIX4, USER4FIX group report |
| FR-01.3 | V1.4 | ADR-03 | P | T-003 | Search interstellar movie and bear series with their respective headers. Store Interstellar and The Bear. Reopening the bear shows the same saved TV record. | PASS simulated / UNIT4 + SIM4 + FIXDET02 |
| FR-01.4 | V1.4 | ADR-03 | P | T-004 | Parse CBFC U/A 2023 · Thriller · 3 hours. Year is numeric 2023. | PASS / UNIT4 + SIM4 |
| FR-01.5 | V1.4 | ADR-03 | P | T-005 | Try 3 hours, 2h 49m and 1 season. Only TV has a season count. | PASS / UNIT4 |
| FR-01.6 | V1.4 | ADR-03 | P | T-006 | Try Virat Kohli, Python programming and an empty query. No media action appears. | PASS / UNIT4 + SIM4 |
| FR-01.7 | V1.4 | ADR-03 | G | T-007 | Present conflicting panels or two plausible titles. No silent save. Manual fallback is checked separately in T-053 at V1.7. | PASS detection / UNIT4 + SIM4 + FIXDET02 |

## Saving and feedback

| SRS ID | Stage | Decision | State | Test | Action and expected result | Result / run |
|---|---|---|---|---|---|---|
| FR-02.1 | V1.5 | ADR-03 | G | T-008 | Resize the results page and trigger repeated mutations. Exactly one action remains and covers no Google controls. | PASS simulated / UNIT5 + SIM5, USER5 group report |
| FR-02.2 | V1.3 | ADR-04 | P | T-009 | Click once and inspect the key and default plan_to_watch status. Searching alone writes nothing. | PASS simulated / UNIT3 |
| FR-02.3 | V1.5 | ADR-07 | G | T-010 | Save and keep typing. Confirmation follows a successful write and no modal alert interrupts. | PASS simulated / UNIT5, USER5 group report |
| FR-02.4 | V1.2 | ADR-04 | P | T-011 | Save case and whitespace variants. One record remains with the original date and status. | PASS simulated / UNIT2 |
| FR-02.5 | V1.5 | ADR-05 | P | T-012 | Revisit a saved movie. The action shows Added before another save is attempted. | PASS simulated / UNIT5 + SIM5, USER5 group report |
| FR-02.6 | V1.5 | ADR-05 | P | T-013 | Remove the movie from the dashboard. The open movie tab offers Add again. | PASS simulated / UNIT5 + SIM5, USER5 group report |
| FR-02.7 | V1.5 | ADR-03 | G | T-014 | Navigate A to B and back while metadata is delayed. No action can save the previous result. | PASS simulated / SIM4 + UNIT5 + SIM5, USER5 group report, EDITIONS12. Live QA-02 pending |

## Access and synchronization

| SRS ID | Stage | Decision | State | Test | Action and expected result | Result / run |
|---|---|---|---|---|---|---|
| FR-03.1 | V1.4 | ADR-03 | P | T-015 | Try My Watchlist and my watchlist ideas. Only the first opens the embedded list. | PASS / UNIT4 + SIM4 |
| FR-03.2 | V1.5 | ADR-07 | P | T-016 | Query my watchlist with two records. Both appear once and regular results remain usable. | PASS simulated / UNIT5 + SIM5, USER5 group report |
| FR-03.3 | V1.6 | ADR-07 | P | T-017 | With six titles, show three newest across movies and TV, 3 of 6 and six in the header. Verify zero through four, ties, status changes, removal and Undo. | PASS simulated / POP8. Reported working / POP8USER |
| FR-03.4 | V1.6 | ADR-07 | P | T-018 | Use Open Dashboard. A single working extension tab shows all six titles. | PASS simulated / UNIT6 + SIM6, USER6 group report. Navigation retested in POP8 |
| FR-03.5 | V1.3 | ADR-05 | P | T-019 | Change a status from each writable view. Other open views converge without reload. Reopened popup agrees. | PASS simulated / UNIT3 + SIM4, USER3 group report |
| FR-03.6 | V1.6 | ADR-07 | P | T-020 | Start empty and remove the last title. All counts are zero and each view gives an actionable message. | PASS simulated / UNIT6, USER6 group report |

## Managing the list

| SRS ID | Stage | Decision | State | Test | Action and expected result | Result / run |
|---|---|---|---|---|---|---|
| FR-04.1 | V1.6 | ADR-07 | P | T-021 | Display a movie and a TV show with missing optional fields. No undefined or null labels. | PASS simulated / UNIT6, USER6 group report |
| FR-04.2 | V1.7 | ADR-04 | P | T-022 | Move a watched item back. Counts change and watchedAt clears. | PASS simulated / UNIT7 |
| FR-04.3 | V1.7 | ADR-04 | P | T-023 | Set Watching in the dashboard. Reload and check the status and summary. | PASS simulated / UNIT7 |
| FR-04.4 | V1.7 | ADR-04 | P | T-024 | Mark watched from Google. Confirm dashboard status and watchedAt. | PASS simulated / UNIT7 |
| FR-04.5 | V1.7 | ADR-04 | P | T-025 | Cancel a removal then confirm it. Only the intended record disappears. | PASS simulated / UNIT7 |
| FR-04.6 | V1.7 | ADR-07 | G | T-026 | Search STELLAR. Interstellar matches. Clearing restores all rows without changing storage. | PASS simulated / UNIT7 |
| FR-04.7 | V1.7 | ADR-07 | G | T-027 | Select Watching. Only matching rows remain. A zero-match state differs from an empty library. | PASS simulated / UNIT7 |
| FR-04.8 | V1.7 | ADR-07 | G | T-028 | Combine TV and Watching filters. Every result satisfies both and clearing resets them. | PASS simulated / UNIT7 |
| FR-04.9 | V1.7 | ADR-07 | G | T-029 | Change each sort on known fixtures including ties. Order is deterministic and records are unchanged. | PASS simulated / UNIT7 |
| FR-04.10 | V1.7 | ADR-04 | G | T-030 | Remove then undo. Original identity, dates and status return once. Re-adding before undo never overwrites newer data. | PASS simulated / UNIT7 |

## Persistence and portability

| SRS ID | Stage | Decision | State | Test | Action and expected result | Result / run |
|---|---|---|---|---|---|---|
| FR-05.1 | V1.3 | ADR-02 | P | T-031 | Save in profile A. Profile B has no records. No application server receives the save. | PASS simulated / RC10. Compare two Chrome profiles in LIVE10 |
| FR-05.2 | V1.3 | ADR-02 | P | T-032 | Restart Chrome with the same profile and installation. Compare IDs, fields and counts. | PASS simulated / RC10 + USER3 group report. Exact installed restart comparison pending |
| FR-05.3 | V1.3 | ADR-04 | G | T-033 | Load legacy fixtures, run migration twice and compare. Preserve valid fields and unrelated keys. | PASS simulated / UNIT3 |
| FR-05.4 | V1.3 | ADR-02 | P | T-034 | Disable networking and reopen the popup and dashboard. View and update a title locally. | PASS reported / USER3 checklist |
| FR-05.5 | V1.8 | ADR-06 | G | T-035 | Simulate read rejection, quota failure and malformed data. No false success, mass reset or loss of unaffected rows. | PASS simulated / UNIT8, faults use disposable fixtures |
| FR-05.6 | V2.9 | ADR-08 | D | T-036 | Round-trip a mixed list. Report invalid records and conflicts before changes. No silent overwrite. | NR |
| FR-05.7 | V3.6 | ADR-09 | D | T-037 | Sync two signed-in clients and verify isolation from a second account. Include the V3.7 offline conflict test. | NR |

## Quality requirements

| SRS ID | Stage | Decision | State | Test | Action and expected result | Result / run |
|---|---|---|---|---|---|---|
| NFR-01 | V1.9 | ADR-10 | G | T-038 | Run PERF-1 below. Record timing distribution, environment and fixture. | CHROME9 p95 31.8 ms frame estimate + USER9. Paint trace unavailable for independent review |
| NFR-02 | V1.9 | ADR-03 | G | T-039 | Run PERF-2 with extension enabled and disabled. Investigate sustained work or input lag. | PASS synthetic / BENCH9 + CHROME9 + RC10. Live checklist completed per USER9 |
| NFR-03 | V1.3 | ADR-05 | P | T-040 | Double-click and save from two tabs. Verify one key and no reset of a pre-existing status. | PASS simulated / UNIT3, USER3 group report |
| NFR-04 | V1.3 | ADR-02 | P | T-041 | Compare a mixed 20-record snapshot after a full close and reopen on the same profile. | PASS fresh Node process / RC10. Full Chrome restart and exact snapshot pending LIVE10 |
| NFR-05 | V1.8 | ADR-06 | G | T-042 | Use a fixture title containing HTML-like text. It displays literally without creating elements or running scripts. | PASS fixture and source review / UNIT8 + REVIEW8, installed rendering pending |
| NFR-06 | V1.8 | ADR-06 | G | T-043 | Search an unrelated phrase. Inspect extension logs, storage and extension-originated requests for the phrase. | PASS simulated app logs, messages, storage and fetch / UNIT8, live network attribution pending |
| NFR-07 | V1.8 | ADR-06 | P | T-044 | Audit manifest against ADR-06. Document each permission and verify unrelated sites receive no injection. | PASS manifest and caller checks / REVIEW8 + UNIT8, installed site coverage pending |
| NFR-08 | V1.5 | ADR-07 | P | T-045 | From an unambiguous result, one activation persists the title without a second confirmation step. | PASS simulated / UNIT5 + SIM5, USER5 group report |
| NFR-09 | V1.1 | ADR-01 | P | T-046 | Review module boundaries and run the V1.1 regression suite below. No duplicate declarations. | PASS / REVIEW1 |
| NFR-10 | V1.10 | ADR-01 | G | T-047 | Record OS and Chrome build. Clean install and upgrade from PoC both pass the core flow. | PASS simulated clean and PoC paths / RC10. Installed stable Chrome verification pending LIVE10 |
| NFR-11 | V1.3 | ADR-04 | G | T-048 | Run the service against an in-memory repository without modifying business logic. | PASS simulated / UNIT3 |
| NFR-12 | V1.9 | ADR-10 | G | T-049 | Run PERF-3. Verify count, retrieval, updates and deletion without loss, hangs or duplicate rows. | PASS simulated / UNIT9 + RC10. CHROME9 opened 1,000 titles. USER9 checklist completed |
| NFR-13 | V1.6 | ADR-07 | G | T-050 | Tab through each view. Activate actions by keyboard, check focus after redraw and test both themes. | PASS focus simulation and token contrast / UNIT6, USER6 group report |
| NFR-14 | V1.2 | ADR-04 | P | T-051 | Run identity, validation and transition tests without a live Google page or Chrome storage. | PASS / UNIT2 |
| NFR-15 | V1.4 | ADR-03 | G | T-052 | Remove selectors and change metadata order. No wrong title is saved. Popup and dashboard stay usable. | PASS / HEADER4 + FIX4, USER4FIX group report |

## MVP additions

| SRS ID | Stage | Decision | State | Test | Action and expected result | Result / run |
|---|---|---|---|---|---|---|
| ADD-01 | V1.7 | ADR-03 | G | T-053 | Use the dashboard to add a valid missing title. Check validation and duplicates against a Google-saved entry. | PASS simulated / UNIT7 |
| ADD-02 | V1.5 | ADR-03 | P | T-054 | Insert metadata late, remove the button and panel separately, then navigate away. Restore once only on eligible pages. | PASS simulated / UNIT5 + SIM5, USER5 group report |
| ADD-03 | V1.6 | ADR-07 | G | T-055 | Change a status from the popup. Dashboard and embedded summary update with no duplicate save. | PASS simulated / UNIT6, USER6 group report. Retested in POP8 |
| ADD-04 | V1.6 | ADR-07 | G | T-056 | Check narrow popup, wide dashboard and Google in both themes under slow and failed reads. Controls remain accessible. | PASS simulated loading and retries / UNIT6, USER6 group report |
| ADD-05 | V1.7 | ADR-07 | W | T-057 | Select a title, step, collapse and pick within the filtered set. Exercise one, none, all watched, reduced motion and long names. Verify no storage writes. | PASS logic / UNIT7, USER7 shows the board, motion not separately logged |
| ADD-06 | V1.7 | ADR-07 | W | T-058 | On Google display three of six, expand, change status, collapse and open the dashboard. Native results remain. The popup stays at the three newest titles. | PASS simulated / UNIT7 + POP8 |
| ADD-07 | V1.7 | ADR-07 | W | T-059 | Check local fonts, permissions, themes, narrow surfaces and focus across the redesign. No generated artwork or remote dependency. | PASS static and simulated portions / UNIT7, USER7 dark screenshots, light and keyboard checks not individually documented |

## Completed checkpoint · V1.1 regression run

Use the working PoC as the reference. Run in a separate Chrome test profile with synthetic records for destructive cases. Keep the same unpacked extension path for upgrade testing. Compare records before and after. Mark future features as pending in their own rows. V1.1 is complete when behavior survives the split, even though later requirements remain open.

| Check | Procedure and expected baseline | Result |
|---|---|---|
| R-01 | Load the refactored manifest. Open a fresh results tab. No missing scripts, duplicate declarations or undefined functions. | PASS / USER1 + SIM1 |
| R-02 | Search Interstellar and Breaking Bad. Verify one correctly typed action for each. | PASS / USER1 + SIM1 |
| R-03 | Search Virat Kohli and Python programming. No action remains. | PASS / USER1 + SIM1 |
| R-04 | Save both titles, try to re-add, refresh and compare keys. Exactly two records remain. | PASS / USER1 + SIM1 |
| R-05 | Search my watchlist. The embedded list appears once, with correct details and totals. | PASS / USER1 + SIM1 |
| R-06 | Open the toolbar popup and click Open Dashboard. Confirm one dashboard tab opens. This guards the previously lost click listener. | PASS / USER1 + SIM1 |
| R-07 | Change a title to Watching in the dashboard and mark it watched on Google. Verify the dashboard, Google and reopened popup agree. | PASS / USER1 + SIM1 |
| R-08 | Cancel removal then confirm it. Verify the movie button resets and the record disappears in all views. | PASS / USER1 + SIM1 |
| R-09 | On a recognized result remove the injected button in DevTools. On my watchlist remove the panel. Each returns once. | PASS / USER1 + SIM1 |
| R-10 | Use back/forward and change queries while a panel is delayed. Do not save a previous title. Record pre-existing issues separately. | Known limitation NAV-01 / SIM1 |
| R-11 | Load the same profile after a restart. Valid keys, timestamps and status survive. Verify an empty list after removing the remaining fixture. | Restart confirmed / USER1, exact snapshot unverified |
| R-12 | Compare the diff. No schema, permissions, popup behavior or service-worker change was introduced in V1.1. | PASS / REVIEW1 |

## Performance and resilience protocol

These procedures make the original goals reproducible. Sample sizes and percentile choices are proposed measurement conventions, not measured results.

- **PERF-1** · Use 100 mixed local records as the proposed normal fixture. On the dashboard measure from the start of the list read until the first painted, usable list with correct counts. Use browser performance marks and a trace to confirm paint. Record a cold run separately and 20 repeat runs with median and p95. Proposed pass rule is p95 at or below 500 ms. Report popup and embedded-list times separately, excluding Google's network load.
- **PERF-2** · Compare the same scripted searches and mutations with the extension enabled and disabled on the same device. Capture a trace, observer callback count, long tasks and typing responsiveness. Check that updates settle and no repeated storage reads continue on an idle page. No numeric slowdown threshold was agreed. Record reviewer judgment and agree a budget before claiming a quantitative pass.
- **PERF-3** · Run at 100, 500 and 1,000 distinct records. Mix status, movie/TV, title collisions across years and missing optional fields. Compare exact IDs after browse, filter, update, delete, undo and restart. Count all entries even if rendering is paginated. The 1,000-record test checks correctness and usability separately from the normal 500 ms goal.
- **Failure injection** · Independently delay a read until after a newer read, reject a write, simulate quota failure, supply a malformed row, remove a selector and race two updates. Confirm outdated reads do not repaint, failed writes never report success, and unrelated records survive. Document the write conflict policy tested. Never run fault injection against a personal list.

## V1.3 extra verification

| Check | Evidence / outcome |
|---|---|
| Concurrent duplicate save, both delete/update orders, FIFO status changes | PASS in simulated worker, UNIT3 |
| Failure recovery and repository portability | PASS in UNIT3; simulated quota, read error, in-memory repository |
| Restart behavior | Simulated reactivation PASS. Developer reported the live checklist passed (USER3) |
| Offline operations and profile isolation | Offline checklist passed as reported. Separate profile test was optional and remains unverified |
| Legacy normalization | Repeat reads and lazy upgrade PASS; no bulk rewrite |
| NAV-01 | Reproduced on V1.3, fixed in V1.4 simulation / SIM4 |

## Stage-to-evidence index

The SRS defines the exact exit check for each stage. This index tracks stage evidence independently of individual tests. Future stage checks are planning commitments, not additional V1 requirements.

| Stage | Deliverable | Decision | Evidence ID | Run |
|---|---|---|---|---|
| V1.1 | Architecture and restructuring | ADR-01 | E-V1.1 | Closed / REVIEW1, USER1, SIM1 |
| V1.2 | Data model and business rules | ADR-04 | E-V1.2 | Closed / UNIT2 + USER2 |
| V1.3 | Storage and repository | ADR-04 | E-V1.3 | Closed / UNIT3 + USER3 |
| V1.4 | Reliable detection | ADR-03 | E-V1.4 | Closed / HEADER4 + FIX4 + USER4FIX |
| V1.5 | Google interface | ADR-03, ADR-05, ADR-07 | E-V1.5 | Closed / UNIT5 + SIM5 + USER5 |
| V1.6 | Popup and dashboard | ADR-07 | E-V1.6 | Closed / UNIT6 + SIM6 + USER6 |
| V1.7 | Management | ADR-04, ADR-05, ADR-07 | E-V1.7 | Developer-reported working / UNIT7 + SIM7 + USER7. Recheck unrecorded cases at V1.10 |
| V1.8 | Privacy, security and failures | ADR-06, ADR-07 | E-V1.8 | Base build / REVIEW8 + UNIT8 + SIM8 + USER8. Popup amendment / POP8 + POP8USER. DET-02 / FIXDET02 + USERDET02 |
| V1.9 | Performance | ADR-03, ADR-05, ADR-07, ADR-10 | E-V1.9 | Developer checklist complete / UNIT9, BENCH9, LAB9, CHROME9, USER9. Trace retained by reviewer if recorded |
| V1.10 | Tests and regression | ADR-01, ADR-02, ADR-04, ADR-10 | E-V1.10 | PASS automated / RC10 + NEG10. Installed candidate verification pending LIVE10 |
| V1.11 | Documentation | ADR-11 | E-V1.11 | Reviewed / DOC11. See [findings](REVIEW.md). LIVE10 remains separate. |
| V1.12 | Beta and release | ADR-11 | E-V1.12 | BETA12 automated PASS. LIVE12 and STORE12 pending. [Release on hold](../release/SIGNOFF.md). |
| V2.1 | Provider evaluation | ADR-08 | E-V2.1 | NR |
| V2.2 | TMDB integration | ADR-08 | E-V2.2 | NR |
| V2.3 | Stable matching | ADR-08 | E-V2.3 | NR |
| V2.4 | Posters and backdrops | ADR-08 | E-V2.4 | NR |
| V2.5 | Details and ratings | ADR-08 | E-V2.5 | NR |
| V2.6 | India streaming availability | ADR-08 | E-V2.6 | NR |
| V2.7 | Quick preview panel and dedicated title page | ADR-07, ADR-08 | E-V2.7 | NR. Hybrid design selected, implementation planned |
| V2.8 | Advanced filtering | ADR-08 | E-V2.8 | NR |
| V2.9 | File import and export | ADR-08 | E-V2.9 | NR |
| V2.10 | Google import feasibility | ADR-08 | E-V2.10 | NR |
| V2.11 | API resilience | ADR-08 | E-V2.11 | NR |
| V2.12 | Release | ADR-11 | E-V2.12 | NR |
| V3.1 | Backend and API design | ADR-09 | E-V3.1 | NR |
| V3.2 | Backend setup | ADR-09 | E-V3.2 | NR |
| V3.3 | Database modelling | ADR-09 | E-V3.3 | NR |
| V3.4 | Authentication and authorization | ADR-09 | E-V3.4 | NR |
| V3.5 | Watchlist APIs | ADR-09 | E-V3.5 | NR |
| V3.6 | Cloud synchronization | ADR-09 | E-V3.6 | NR |
| V3.7 | Offline conflict handling | ADR-09 | E-V3.7 | NR |
| V3.8 | Standalone web dashboard | ADR-09 | E-V3.8 | NR |
| V3.9 | Season and episode progress | ADR-09 | E-V3.9 | NR |
| V3.10 | Notifications | ADR-09 | E-V3.10 | NR |
| V3.11 | Personal analytics | ADR-09 | E-V3.11 | NR |
| V3.12 | Rate limiting and caching | ADR-09 | E-V3.12 | NR |
| V3.13 | Docker and CI/CD | ADR-11 | E-V3.13 | NR |
| V3.14 | Deployment and monitoring | ADR-11 | E-V3.14 | NR |
| V3.15 | Load testing and release | ADR-10 | E-V3.15 | NR |
| V4.1 | Consent and data strategy | ADR-12 | E-V4.1 | NR |
| V4.2 | Preference model | ADR-12 | E-V4.2 | NR |
| V4.3 | Content-based baseline | ADR-12 | E-V4.3 | NR |
| V4.4 | Embeddings | ADR-12 | E-V4.4 | NR |
| V4.5 | Semantic search | ADR-12 | E-V4.5 | NR |
| V4.6 | Personalization | ADR-12 | E-V4.6 | NR |
| V4.7 | Natural-language filters | ADR-12 | E-V4.7 | NR |
| V4.8 | Mood recommendations | ADR-12 | E-V4.8 | NR |
| V4.9 | Assistant | ADR-12 | E-V4.9 | NR |
| V4.10 | Tool calling | ADR-12 | E-V4.10 | NR |
| V4.11 | Evaluation | ADR-12 | E-V4.11 | NR |
| V4.12 | Guardrails and release readiness | ADR-12 | E-V4.12 | NR |

## Evidence log

Copy the blank row for each run. Use the same Run ID in the applicable test and stage rows. Keep redacted artifacts in the repository or CI. Include actual values, not just a screenshot of a success message.

| Run ID / date | Test IDs | Commit / build | Chrome / OS / fixture | Expected vs observed | Result | Evidence or defect | Retest |
|---|---|---|---|---|---|---|---|
| USER1 / 2026-12-21 | R-01–09, R-11 | V1.1 | User Chrome, build unrecorded | Developer confirmed previous flows, console, restart persistence and both recovery checks as a group | Pass reported | No separate per-step logs or field comparison | Repeat on release candidate |
| SIM1 / 2026-12-21 | R-01–10, partial | V1.1 and PoC8 | Node simulated DOM and storage | Matching flows for save, management, opening, recovery and the same rapid-return defect | Baseline parity | NAV-01 | V1.4 |
| REVIEW1 / 2026-12-21 | R-12, T-046 | V1.1 | Uploaded sources | Split matches ADR-01, storage and permissions unchanged, dashboard handler present | PASS | No new regression identified | V1.10 |
| UNIT1 / 2026-12-21 | T-051 | V1.2 draft | Node, synthetic inputs | Six standalone tests passed across identity, creation, validation, transitions, legacy and corrupt data | PASS | tests/media.test.cjs | Repeat after integration |
| UNIT2 / 2026-12-21 | T-011, T-051, entry points, legacy compatibility | V1.2 | Node 24, mocked storage | 13 tests passed. Simulated Google and popup/dashboard regression also passed except known NAV-01. | PASS within test scope | tests/media.test.cjs and tests/storage.test.cjs | Confirm on installed extension |
| USER3 / 2026-12-25 | V1.3 live checklist | V1.3 | Developer's installed Chrome, build unrecorded | Developer reported all requested live checks worked. No separate per-case logs, optional second profile or exact dataset supplied. | PASS as reported | User confirmation | Repeat on release candidate |
| UNIT4 / 2026-12-25 | T-001–007, T-015, T-052 | V1.4 | Node 24, English fixtures | 34 tests passed, including 14 detector tests and 20 domain and storage regressions | PASS within fixture scope | tests/detector.test.cjs and tests/panel-fixture.cjs | Live Chrome |
| SIM4 / 2026-12-25 | T-001–004, T-006–007, T-014–015, T-019, T-052, NAV-01 | V1.4 | Node 24, simulated DOM and extension APIs | All four UI check groups passed. No stale ADD message. One action after a rapid return. Existing popup and dashboard flows passed. | PASS simulated | tests/ui-smoke.cjs | Live Chrome and V1.5 |
| USER4 / 2026-12-25 | T-001, T-015 | Original V1.4 | Developer Chrome | Embedded list present, movie button absent | FAIL for movie | DET-01 | Recheck after detector replacement |
| HEADER4 / 2026-12-25 | T-001, T-002, T-052 | DET-01 | Live Google India English results, separate Chrome session | Both original header checks rejected the layout. Revised checks found a shared container and three subtitle fields for Interstellar and Breaking Bad. | PASS for DOM predicates | Installed extension not exercised | Developer Chrome |
| FIX4 / 2026-12-25 | T-001–007, T-014, T-015, T-052 | V1.4 detector fix | Node 24 with both observed header shapes and text | Three new tests and the UI button assertion failed before the fix. After the fix all 38 tests and four simulated UI groups passed. | PASS simulated | tests/detector.test.cjs and tests/ui-smoke.cjs | Confirm installed button |
| USER4FIX / 2026-12-25 | V1.4 live checklist | V1.4 with DET-01 correction | Developer's installed Chrome | Developer confirmed the button worked and all requested live checks passed | PASS as reported | Group confirmation without separate logs or recorded Chrome build | V1.5 regression |
| LAYOUT5 / 2026-12-25 | T-008, T-016 context | Native Google results | Separate desktop browser, English results | Interstellar heading clipped in a nonwrapping row. The search results container was present on my watchlist. | Layout observed | No extension installed in this browser. No visual pass claimed. | Installed Chrome |
| UNIT5 / 2026-12-25 | T-008, T-010, T-012–014, T-016, T-045, T-054 plus regression | V1.5 | Node 24, simulated DOM and Chrome APIs | 51 tests passed including 13 Google UI cases. Delayed writes, out-of-order reads, duplicate activation, retries, late anchors and removal exercised. | PASS within test scope | tests/google-ui.test.cjs plus 38 existing tests | Installed Chrome |
| SIM5 / 2026-12-25 | T-008, T-012–016, T-019, T-045, T-052, T-054 | V1.5 | Node 24, simulated tabs and shared worker | Four integration groups passed. Matching controls restore once, stale clicks send no ADD, native routes, popup, dashboard and embedded list agree. | PASS simulated | tests/ui-smoke.cjs and tests/ui-harness.cjs | Installed Chrome |
| USER5 / 2026-12-27 | V1.5 desktop Chrome checklist | V1.5 | Developer installation | Developer reported all requested checks worked | PASS as reported | Group confirmation without individual logs or exact Chrome build | Repeat before release |
| UNIT6 / 2026-12-27 | T-017, T-018, T-020, T-021, T-050, T-055, T-056 | V1.6 | Node 24, simulated tabs, CSS values | 66 tests passed including 13 new behavior cases and two theme token checks. The full collection drove preview totals. Failed writes rolled back and old reads could not overwrite newer state. | PASS within scope | tests/pages.test.cjs and 51 regression tests | Installed Chrome |
| SIM6 / 2026-12-27 | T-018, T-019 and Google regressions | V1.6 | Node 24 simulated extension | Four integration groups passed including Open Dashboard, shared state, navigation and recovery. | PASS simulated | tests/ui-smoke.cjs | Installed Chrome |
| USER6 / recorded 2026-12-28 | V1.6 live checklist | V1.6 | Developer installation | Developer reported all requested checks passed before the design discussion. | PASS as reported | Group report without individual logs or exact Chrome build | Repeat on updated UI |
| UNIT7 / 2026-12-28 | T-022 through T-030, T-053, T-057 through T-059 and regression | V1.7 | Node 24, simulated Chrome APIs and DOM | 84 tests passed including 18 new checks for collection operations, manual entry, restore conflicts, selection, expansion and local assets. | PASS within test scope | tests/management.test.cjs, tests/storage.test.cjs, earlier suites | Installed Chrome, themes and interaction |
| SIM7 / 2026-12-28 | Save, navigation, updates and recovery | V1.7 | Node 24, simulated tabs | All four smoke groups passed on the new interfaces and worker. | PASS simulated | tests/ui-smoke.cjs | Installed Chrome |
| USER7 / 2026-12-28 | V1.7 installed report | V1.7 | Developer desktop Chrome | Reported working. Screenshots show the dashboard, embedded list, saved search button and popup in dark mode with two titles. | PASS as reported | No separate per-step logs. Screenshots alone cannot establish animation, six-title expansion or failure recovery. | Repeat on release candidate |
| REVIEW8 / 2026-12-28 | T-042 to T-044 | V1.8 | Source and manifest review | Same storage permission and Google match as V1.7. Narrower worker messages, a stricter page policy, local assets and safe text output. | PASS source review | ADR-06 addendum and tests/privacy.test.cjs | Verify installed pages and network attribution |
| UNIT8 / 2026-12-28 | T-035, T-042, T-043, T-044 and regression | V1.8 | Node 24, simulated DOM and Chrome APIs | All 103 tests passed. The 19 new cases include read rejection, quota, unknown outcomes, warnings, safe text, caller validation and unrelated query handling. | PASS within fixture scope | tests/privacy.test.cjs and the earlier suites | Installed Chrome |
| SIM8 / 2026-12-28 | Cross-view regression and recovery | V1.8 | Node 24, disposable data | Four integrated smoke groups passed. The guided failure demo passed with a rejected write followed by a successful retry. | PASS simulated | tests/ui-smoke.cjs and tests/learn-v1.8.cjs | Installed Chrome |
| USER8 / 2026-12-28 | V1.8 base build | V1.8 | Developer report | The developer reported the previous build working before the popup discussion. | Reported working | Individual checks and Chrome version were not supplied. | Repeat on release candidate |
| POP8 / 2026-12-28 | T-017, T-018, T-020, T-021, T-035, T-050, T-055, T-056, T-058 and regression | V1.8 amendment B | Node 24, simulated browser and storage | 105 tests, four smoke groups and the guided failure demo passed. New tests cover preview boundaries, a fourth save, and access to older items. | PASS simulated | tests/pages.test.cjs, tests/management.test.cjs, tests/privacy.test.cjs and prior suites | Check the revised popup on installed Chrome |
| POP8USER / 2026-12-28 | Popup follow-up | V1.8 amendment B | Developer report | Reported working overall. The search bear series showed a correct TV header without an Add button. The full title worked. | Popup reported working, separate detector issue | Screenshot and user report, no per-test logs | DET-02 |
| FIXDET02 / 2026-12-28 | T-002, T-003, T-006, T-007, T-012, T-014 | V1.8 detector fix | Node 24, simulated Google header and storage | Reproduced the missing button. Three new tests failed before the fix. All four new cases and all 109 tests passed after the fix. Four smoke groups and the recovery demo passed. | PASS simulated | tests/detector.test.cjs and tests/google-ui.test.cjs | Recheck bear series and the bear on installed Chrome |
| USERDET02 / 2026-12-28 | DET-02 | V1.8 detector fix | Developer report | The developer reported the fix working and requested V1.9. | Reported working | Individual Chrome results and trace unavailable | Retain T-003 for regression |
| UNIT9 / 2026-12-28 | T-038, T-039, T-049 and regression | V1.9 | Node 24.24.0, simulated storage, DOM and worker | 123 tests passed, four smoke groups passed and failure recovery demo passed. Exact records checked at 100, 500 and 1,000 titles. | PASS simulated | tests/performance.test.cjs and existing suites | Verify real Chrome behavior |
| BENCH9 / 2026-12-28 | PERF-1 to PERF-3 | V1.8 detector fix and V1.9 | Node, same harness and input data | Five batches per version. Reused all expanded rows for a single edit and avoided unrelated panel scans. Initial load timings remain noisy. | Recorded simulated evidence | [Raw run summary](performance/RESULTS.md) | Chrome paint, real searches and large-list checks pending |
| LAB9 / 2026-12-28 | Browser test preparation | V1.9 separate lab | Node VM, mocked navigation | The three lab tests included in UNIT9 checked the offline build, rejection of foreign data, and report flow. | PASS simulated | tests/lab.test.cjs and tests/build-lab.cjs | Installed lab run NR |
| CHROME9 / 2026-12-28 | PERF-1, PERF-2, PERF-3 | V1.9 lab | Windows, Chrome 159 per user agent | 100-title dashboard p95 31.8 ms. Popup 21.0 ms, embedded 20.8 ms. Single 1,000-title load 135.5 ms. Zero idle reads and long tasks in the activity fixture. | Frame estimates and a controlled search comparison | [Rounded results](regression/chrome-v19.json) | Actual paint needs a trace |
| USER9 / 2026-12-28 | V1.9 live checklist | V1.9 | Developer report | Developer reported completing the remaining live checks and requested V1.10. | Completed as a group | No per-item times, trace or browser logs supplied | Carry observations separately from automated evidence |
| RC10 / 2026-12-28 | All 57 V1 items | V1.10 candidate | Node 24, simulated browser, file-backed and memory storage | 134 tests passed, four smoke groups, failure recovery and regression exercise passed. Candidate runtime identical to V1.9. | PASS automated subset | [Matrix](regression/run/matrix.md) and [report](regression/run/report.json) | Installed checks pending |
| NEG10 / 2026-12-28 | DET-02 regression control | Disposable copy | Node 24 | Disabling the leading article fallback triggered seven test failures, including T-003. Runner returned a nonzero exit. | Expected failure observed | [Control](regression/negative-control.json) | No change to candidate |
| LIVE10 / pending | T-031, T-032, T-034, T-041, T-047, T-050, T-056, T-059 and live flows | V1.10 | Installed Chrome | Follow the separate browser guide and record OS, full version and channel. | NR | [Chrome checks](../tests/browser/GUIDE.md) | Developer to record results |
| DOC11 / 2026-12-29 | E-V1.11, 57 V1 rows | V1.11, manifest 0.2.0 | Node 24, Linux, simulated Chrome | Reviewed 21 unchanged application files, 28 sender/action pairs, data example, queued progress and local links. 134 tests and four smoke groups passed. | PASS documentation and automation | [Documentation checks](review/checks.log) and [regression summary](review/regression.log) | Abhishek Sohal to review LIVE10 before beta sign-off |
| BETA12 / 2026-12-29 | E-V1.12, all 57 V1 items | Stubby 0.3.0 | Node 24, Linux, simulated Chrome and ZIP inspection | 27 runtime files, 138 checks and 4 smoke groups pass | PASS automated | See [evidence](../release/evidence/run/report.json) | Rerun against every new candidate |
| PR1 / 2026-12-29 | E-V1.12, T-022–024, T-030, T-050 | Stubby 0.3.0 revised | Node 24, Linux, simulated Chrome and ZIP inspection | 144 tests, 4 smoke groups and 57 V1 mappings pass | PASS automated | [Revised matrix](../release/evidence/pr1/matrix.md) and [package checks](../release/evidence/pr1/package.log) | Repeat installed checks on this ZIP |
| SYNC12 / 2026-12-30 | E-V1.12, T-019, T-022–025, T-030, T-035, T-050, T-056 | Stubby 0.3.0 sync revision | Node 24, simulated Chrome and ZIP verification | 165 tests, including 21 recovery checks, four smoke groups and 57 V1 mappings pass | PASS automated | [Matrix](../release/evidence/sync/matrix.md) and [package comparison](../release/evidence/sync/package.log) | Verify in desktop Chrome. Check QA-02 separately under T-014. |
| EDITIONS12 / 2026-12-30 | E-V1.12, T-003, T-007, T-010, T-012–014, T-050, T-052 | Stubby 0.3.0 edition revision | Node 24, simulated Google navigation and Chrome APIs | 179 tests including 13 edition cases, four smoke groups and 57 V1 mappings pass | PASS automated | [Matrix](../release/evidence/editions/matrix.md) and [ZIP comparison](../release/evidence/editions/package.log) | Live navigation pending under LIVE12 |
| UI12 / 2026-12-30 | E-V1.12, T-008, T-019, T-020, T-025, T-050, T-053, T-056–059 | Stubby 0.3.0 UI revision | Node 24, simulated Chrome and ZIP verification | 194 cases including 14 UI cases, four smoke groups and 57 V1 mappings pass | PASS automated | [Matrix](../release/evidence/ui/matrix.md) and [ZIP checks](../release/evidence/ui/package.log) | Installed evidence pending under LIVE12 |
| PANELS12 / 2026-12-30 | E-V1.12, T-001, T-003, T-004, T-006–007, T-009–010, T-012–014, T-043, T-050, T-052–053 | Stubby 0.3.0 panel revision | Node 24, simulated Chrome and ZIP verification | 208 cases including 13 panel cases, four smoke groups and 57 V1 mappings pass | PASS automated | [Matrix](../release/evidence/panels/matrix.md) and [ZIP checks](../release/evidence/panels/package.log) | Live retry pending under LIVE12 |
| LIVE12 / pending | E-V1.12, LIVE10 | Stubby 0.3.0 | Stable desktop Chrome | Install, upgrade, restart, profile isolation, performance, actual searches and tester feedback | Pending | See [procedure](../release/START-HERE.md) | Record installed evidence separately |
| STORE12 / pending | E-V1.12 | Stubby 0.3.0 | Publisher review | Review privacy, screenshots and public release conditions | Hold | Record submission, decision and publication separately | Recheck before submission |

**DET-02 · Fixed in fixtures and reported working by the developer.** The submitted query `bear series` and a single TV panel for The Bear (2022) should give one action. After saving, `the bear` should show Added for that same entry. With that TV header, `bear movie` and `bear series 2021` must yield no action. The screenshot supplies visible text. The simulated panel uses the existing Google header fixture.

**DET-01 · Closed in V1.4.** The original fixtures used a shallow structure and different punctuation. Replaying the observed nesting and U+2027 separators exposed two failures. FIX4 covered the revised detector. USER4FIX confirmed the missing button was restored on the installed build. The English layout remains a dependency.

**NAV-01 · Closed for V1.4, retained for regression.** A rapid return to a reused title left zero buttons in V1.3. SIM4 and SIM5 check one correct action. USER4FIX is a report on the entire V1.4 checklist. The developer confirmed the V1.5 navigation checklist as part of USER5.

## V1.8 verification

The developer reported V1.7 working and shared four screenshots. The [V1.8 checklist](history/V1.8-README.md) covers installation, literal title rendering, unrelated searches, the scoped Google views, allowed commands and cross-view updates. Log browser version, results and failures without personal data. Run fault injection only against disposable fixtures. The live extension and production network were not exercised by the automated run. For POP8, use four saved titles. Check the 3 of 4 preview, quick edits, expansion on Google, and the unfiltered dashboard. Verify focus and both themes in Chrome. The V1.9 measurements follow below.

## E-V1.9 verification

[Chrome lab timings](regression/chrome-v19.json) and USER9 supplement [the original simulations](performance/RESULTS.md). The developer reported completing the remaining live checks as a group. The JSON captures a second animation frame, with no trace attached for independent first-paint review. The current application runtime matches that build. Repeat the performance comparison if the runtime changes.

## E-V1.10 verification

The [57-row automated matrix](regression/run/matrix.md) is the RC10 supplement to each V1 test row above. Older evidence remains historical. The [test report](regression/RESULTS.md) documents the browser boundaries and test tool fixes. Use the [live record](regression/LIVE.md) for the separate candidate results.

| Check | Automation | Remaining installed evidence |
|---|---|---|
| T-031, T-032, T-041, T-047 | File stores and distinct Node processes, old writer, guide simulation | Same ID in two test profiles, full restart, exact 20-record comparison, clean and upgrade flows, Chrome version |
| T-034, T-044 | Local behavior without network in the harness and manifest audit | Offline interaction and no injection outside the supported page |
| T-001–T-030, T-040, T-045, T-052–T-055, T-057–T-058 | Scripted fixtures and view checks | Actual Google and toolbar round trip including the qualified title, navigation and Undo |
| T-050, T-056, T-059 | State, focus, styles and contrast checks | Both themes, real keyboard navigation, narrow layout and recovery behavior |
| T-038, T-039, T-049 | Repeated stress suite and synthetic benchmark. CHROME9 and USER9 cover identical runtime | Preserve the original measurement conditions and trace caveat |

## E-V1.11 verification

[Documentation review](REVIEW.md) links the installation guide, HLD, LLD, schema and ADR register. The [data example](DATA-MODEL.md) and [message matrix](LLD.md) are checked by [check-docs.cjs](../tests/check-docs.cjs). The V1.10 matrix still applies to the identical application files. DOC11 remains separate from the 134 regression cases. Reuse LIVE10 reports if supplied. No new live Chrome result, approval or exception is inferred from progression to this milestone.

## E-V1.12 verification

BETA12 links the [original beta](../release/evidence/before-pr1.json) with its [first matrix](../release/evidence/run/matrix.md). PR1 links the [revised package](../release/evidence/before-sync.json) with its [matrix](../release/evidence/pr1/matrix.md). Three UI scripts changed to refresh status after a successful command with no write and to preserve focus after Undo. The service, domain, repository, messaging and permissions are unchanged. No requirements were added.

SYNC12 links the [sync package](../release/evidence/before-editions.json) and [test results](../release/evidence/sync/report.json). QA-01 covers a failed list read after a successful status change. QA-03 covers a missing notification after Remove or Undo. Both pass in the initiating views. The [new suite](../tests/sync-recovery.test.cjs) also simulates rejected writes, late notifications and re-add conflicts.

**EDITIONS12 · T-014 / QA-02.** [Edition package](../release/evidence/before-ui.json) · [results](../release/evidence/editions/report.json) · [navigation tests](../tests/edition-navigation.test.cjs). In the original fixture, changing Dune 2021 to Dune allowed a click to save 2021 before a 1984 panel arrived. The revised fixture records zero early writes. A separate Add after replacement saves only 1984. If the panel stays at 2021, choosing that edition and explicitly adding it saves only 2021. All 13 new scenarios pass in simulation. Live Google timing and actual keyboard behavior remain open under LIVE12.

**UI12 · Beta feedback.** [UI package](../release/evidence/before-panels.json) · [results](../release/evidence/ui/report.json) · [UI cases](../tests/ui-polish.test.cjs). BUG-01 and BUG-02 cover spacing and theme selection. BUG-03 retains the existing event guard. BUG-04 through BUG-09 cover the form, popup, keyboard cancellation, labels, counts and first-use help. BUG-10 covers rapid Google changes with delays and failed writes. These are automated checks. Record live keyboard and layout evidence against this exact ZIP.

**PANELS12 · Search feedback.** [Current package](../release/evidence/before-vault.json) · [results](../release/evidence/panels/report.json) · [tests](../tests/panel-variants.test.cjs). The reported UI showed Interstellar as saved and no button for Dune parts one and three or Nakhrewaalii. Simulated panels now accept the correct part and offer manual year entry for the exact Movie label. Actual Google markup and device testing are pending under [LIVE12](../release/SIGNOFF.md#panel-retest).

LIVE12 carries forward the open LIVE10 evidence. Collect both installed reports, same-ID and browser-exit observations, actual UI behavior on the ordinary package, performance observations and tester feedback. STORE12 requires the [privacy and listing review](../release/STORE.md), real screenshots, decision on blockers, approved version and recorded store outcome. See the [live record](../release/SIGNOFF.md). No new exceptions.

## Planned E-V2.7 checks

These design checks have no implementation result yet.

- Select two different titles in succession. The side panel should represent the last selection even if the earlier response arrives later.
- Open **View Full Details**. Verify the same saved ID, title, media type, year and status on the dedicated page. Test remakes, a TV show, missing metadata and a removed record.
- Change a status, return to the dashboard and verify the shared record, filters, sort, scroll position and focus. When the row no longer matches, focus a nearby entry or the heading.

## Release gates

- **V1.1** · R-01 through R-12 documented. Preserve known PoC limitations as tracked issues. Stop for newly introduced regressions.
- **V1.10** · Recheck all 57 V1 items on a release candidate. Include isolated unit tests, repository integration, real browser flows and test results for PERF-1 to PERF-3. Keep noisy live Google tests separate from deterministic fixture tests.
- **V1.11** · Confirm architecture and data documentation match the actual code and each exception has an owner and a follow-up.
- **V1.12** · Test clean install and upgrade, review permissions and disclosures, resolve blocking beta issues, and record the submitted build and store outcome separately.
- **V2–V4** · Add detailed feature tests when each stage is designed. Require the corresponding SRS exit checks, any deferred FRs now in scope and regression evidence for prior releases. Future scope must not manufacture a V1 failure.

## Change and exception log

| Date | Affected IDs | Before / after | Reason and risk | Approved by | Follow-up / link |
|---|---|---|---|---|---|
| 2026-12-21 | Baseline 1.0 | Initial mapping | No release runs recorded | — | V1.1 first |
| 2026-12-28 | ADD-05 to ADD-07, FR-04.10 | New V1.7 criteria and an explicit Undo lifetime | The combined design adds selection and inline expansion. Extra visual regression checks are required. A closed view loses its Undo slot. | Owner approved the design direction. Undo lifetime is an implementation choice for review. | SRS amendment A and ADR-04, ADR-05, ADR-07 addendum. Keep V2.4 posters and V4 AI in their original versions. |
| 2026-12-28 | FR-03.3, ADD-03, ADD-06, E-V2.7 | Five filtered popup entries become three recent saves. Specify hybrid dashboard details for V2.7. | Reduce repetitive navigation and preserve the full list. Guard against a misleading count or stale detail view. | Owner proposed three and selected hybrid. Removing popup tabs is a design choice in this build. | SRS amendment B and ADR-07, ADR-08. POP8 covers the preview. E-V2.7 stays planned. |
| 2026-12-28 | FR-01.2, FR-01.3, FR-01.6, FR-01.7 | DET-02 accepts a missing leading The with a matching qualifier. | Keep strict media and year checks to reduce unrelated matches. | Implementation choice following the developer report | SRS DET-02 and ADR-03. See USERDET02. |
| 2026-12-28 | NFR-01, NFR-02, NFR-12 | V1.9 reduces repeat reads and DOM work and adds reproducible performance evidence. | Preserve the existing feature boundaries and data. | ADR-10 with ADR-03, ADR-05, ADR-07 | Run the Chrome lab and real Google comparison. |
| 2026-12-28 | V1.10 | Add a repeatable candidate run and separate installed checks. | Retain 57 V1 items and two deferred items. | Existing V1.10 scope | RC10, NEG10, LIVE10 |
| 2026-12-29 | E-V1.11 | Add current implementation guides, code checks and an open-items review. | Prevent documentation drift. Same product behavior. | Existing ADR-11 scope. No exception approved. | Abhishek Sohal to review LIVE10 and remaining [release items](REVIEW.md) by V1.12. |
| 2026-12-29 | E-V1.12 | Adopt Stubby branding, notices, packaging and a release record. | Separate developer checks from installed and store outcomes. | Existing ADR-06, ADR-07, ADR-11 | BETA12, LIVE12, STORE12 |
| 2026-12-30 | FR-01.3, FR-01.7, FR-02.7, ADD-01 | Recognize numbered film searches and allow manual year entry with a matching Movie or Film label. | Preserve edition identity and require a complete record. | ADR-03, based on reported panels | PANELS12, LIVE12 |

## New evidence

USER2 — developer confirmed V1.2 complete in chat, exact per-test logs not supplied. UNIT3 — Node 24, 20 tests passed, full simulated UI smoke run passed except NAV-01. See tests/media.test.cjs, tests/storage.test.cjs and tests/ui-smoke.cjs. USER3 later confirmed the live checklist as a group.

### V1.13 · Additional privacy checks

| SRS | Decision | Automated coverage | Pending installed evidence |
|---|---|---|---|
| CONSENT-13 | ADR-12 | Worker sender restrictions, inactive page detector and teardown | Cancel, first use, revocation across Google and dashboard tabs |
| STORE-13 | ADR-12 | Session loss, new tickets, wrong phrase, damaged snapshot, stale edits | Native popup unlock, full restart, protected storage inspection and fresh timings |
| MIGRATE-13 | ADR-12 | Exact 20, interrupted cleanup, quota failure, conflict and 1,000 readable records plus one invalid entry | Same-path signed-out test with 0.3.0, then restart |

[Production-worker tests](../tests/vault.test.cjs) · [Manual procedure](V1.13.md) · [Build](../release/evidence/build.json)
