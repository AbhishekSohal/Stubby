# V1.12 · Automated test evidence

Node v24.24.0 · linux x64 · **PASS**

194 of 194 test cases and 4 smoke groups passed. See report.json for runtime file fingerprints and all test names.

Each row records the linked automated subset. Installed acceptance, keyboard checks and live Google behavior require separate evidence. T-036 and T-037 belong to later versions.

| Requirement | Test | Linked cases | Automated subset | Example |
|---|---|---:|---|---|
| FR-01.1 | T-001 | 5 | PASS | T-001 T-002 · DET-01 independently read the two nested branches in the live Google layout |
| FR-01.2 | T-002 | 5 | PASS | T-001 T-002 · DET-01 independently read the two nested branches in the live Google layout |
| FR-01.3 | T-003 | 7 | PASS | T-001/T-003 use the displayed title, including casing, for qualified searches |
| FR-01.4 | T-004 | 2 | PASS | T-004 certification spacing and rating digits stay out of the year |
| FR-01.5 | T-005 | 1 | PASS | T-005 whole runtime fields accept short, long and minute-only forms |
| FR-01.6 | T-006 | 1 | PASS | T-006 unrelated searches and incomplete page states yield null |
| FR-01.7 | T-007 | 6 | PASS | T-007 a bare runtime needs a film label or certification, a season count can stand alone |
| FR-02.1 | T-008 | 2 | PASS | T-008 · Resize moves a single host, preserving the title, button and reads |
| FR-02.2 | T-009 | 2 | PASS | T-009 T-051 · new entries set defaults and ignore supplied progress |
| FR-02.3 | T-010 | 3 | PASS | T-014 T-010 · QA-02 · A failed read and Retry cannot substitute for choosing the year |
| FR-02.4 | T-011 | 3 | PASS | T-011 T-051 · preserve existing IDs |
| FR-02.5 | T-012 | 5 | PASS | T-014 T-012 T-013 · QA-02 · Another tab can save and remove the questioned edition |
| FR-02.6 | T-013 | 2 | PASS | T-014 T-012 T-013 · QA-02 · Another tab can save and remove the questioned edition |
| FR-02.7 | T-014 | 16 | PASS | T-014 · NAV-01 a prior title can return, but a half-updated pair is suppressed |
| FR-03.1 | T-015 | 1 | PASS | T-015 only the reserved phrase ignores case and surrounding spaces |
| FR-03.2 | T-016 | 4 | PASS | T-016 and T-054 · Late results retain the original link, one list and two rows |
| FR-03.3 | T-017 | 4 | PASS | T-017 · Three newest by date added across movies and TV, full totals include the sixth |
| FR-03.4 | T-018 | 2 | PASS | T-018 · Repeated activation opens one dashboard and only closes after success |
| FR-03.5 | T-019 | 19 | PASS | T-009 T-019 T-034 T-047 · Offline popup to dashboard and back using the real worker in a simulated browser |
| FR-03.6 | T-020 | 2 | PASS | T-020 · Zero records and removing the last entry give helpful empty states |
| FR-04.1 | T-021 | 1 | PASS | T-021 · Optional metadata, singular seasons and accessible status labels |
| FR-04.2 | T-022 | 12 | PASS | T-022–025 · Google, dashboard and popup agree on all three states and dates |
| FR-04.3 | T-023 | 11 | PASS | T-022–025 · Google, dashboard and popup agree on all three states and dates |
| FR-04.4 | T-024 | 12 | PASS | T-022–025 · Google, dashboard and popup agree on all three states and dates |
| FR-04.5 | T-025 | 12 | PASS | T-022–025 · Google, dashboard and popup agree on all three states and dates |
| FR-04.6 | T-026 | 2 | PASS | T-026–029 · Match, combine, order and count without rewriting input |
| FR-04.7 | T-027 | 3 | PASS | T-026–029 · Match, combine, order and count without rewriting input |
| FR-04.8 | T-028 | 2 | PASS | T-026–029 · Match, combine, order and count without rewriting input |
| FR-04.9 | T-029 | 2 | PASS | T-026–029 · Match, combine, order and count without rewriting input |
| FR-04.10 | T-030 | 19 | PASS | T-025, T-030 · Restore a completed title in either view with every original field |
| FR-05.1 | T-031 | 2 | PASS | T-031 T-047 T-053 T-057 · Clean guide edits through the candidate UI and refuses occupied stores |
| FR-05.2 | T-032 | 2 | PASS | T-032 T-041 · Fresh Node process recovers the exact 20-record snapshot |
| FR-05.3 | T-033 | 4 | PASS | T-033 T-051 · legacy read is idempotent and preserves unknown completion dates |
| FR-05.4 | T-034 | 1 | PASS | T-009 T-019 T-034 T-047 · Offline popup to dashboard and back using the real worker in a simulated browser |
| FR-05.5 | T-035 | 19 | PASS | T-035 T-051 · reject future versions, corrupted IDs and impossible dates |
| NFR-01 | T-038 | 6 | PASS | T-038 · p95 uses rank 19 in 20 measured runs and median uses the middle pair |
| NFR-02 | T-039 | 2 | PASS | T-039 · Ignore unrelated text, keep relevant text, mixed batches and navigation |
| NFR-03 | T-040 | 2 | PASS | T-011 T-040 · Two simultaneous qualified Google tabs preserve the same saved progress |
| NFR-04 | T-041 | 2 | PASS | T-041 T-047 · Guide checks all fields, rejects a same-session repeat and detects timestamp-only damage |
| NFR-05 | T-042 | 2 | PASS | T-042 · Markup-like titles stay text in rows, flipboard, filter results and removal notice |
| NFR-06 | T-043 | 5 | PASS | T-043 · Unrelated queries leave no app messages, storage writes, listeners, logs or requests |
| NFR-07 | T-044 | 5 | PASS | T-044 T-046 T-047 · Check packages isolate the original writer and preserve all candidate runtime scripts |
| NFR-08 | T-045 | 1 | PASS | T-010 and T-045 · A double activation during a delayed save sends one ADD |
| NFR-09 | T-046 | 2 | PASS | T-044 T-046 T-047 · Check packages isolate the original writer and preserve all candidate runtime scripts |
| NFR-10 | T-047 | 5 | PASS | T-044 T-046 T-047 · Check packages isolate the original writer and preserve all candidate runtime scripts |
| NFR-11 | T-048 | 1 | PASS | T-048 · service works with an in-memory repository without Chrome |
| NFR-12 | T-049 | 3 | PASS | T-049 · 100 exact records across actions, three views and restart |
| NFR-13 | T-050 | 11 | PASS | T-014 T-050 · QA-02 · Holding Enter cannot confirm the year and save in one gesture |
| NFR-14 | T-051 | 6 | PASS | T-011 T-051 · preserve existing IDs |
| NFR-15 | T-052 | 4 | PASS | T-007/T-052 reject malformed, conflicting, reordered and non-media details |
| ADD-01 | T-053 | 5 | PASS | T-031 T-047 T-053 T-057 · Clean guide edits through the candidate UI and refuses occupied stores |
| ADD-02 | T-054 | 2 | PASS | T-054 · Replacing the header for the same ID invalidates its old button |
| ADD-03 | T-055 | 3 | PASS | T-055 · Popup edits persist once, synchronize other views and survive reopening |
| ADD-04 | T-056 | 15 | PASS | T-056 · Delayed and failed first reads remain distinct from an empty list |
| ADD-05 | T-057 | 6 | PASS | T-031 T-047 T-053 T-057 · Clean guide edits through the candidate UI and refuses occupied stores |
| ADD-06 | T-058 | 3 | PASS | T-058 · Expand every saved title inline, keep expansion after an edit and open the fixed dashboard |
| ADD-07 | T-059 | 4 | PASS | T-059 · Local assets, both themes, reduced motion and existing manifest scope |
