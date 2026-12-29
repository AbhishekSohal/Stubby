# V1.10 regression results

**Automated checks passed. Installed Chrome acceptance remains open.** The candidate uses the same application files as V1.9. The [run report](run/report.json) records their SHA-256 fingerprints. The extra browser probes live in a separate kit.

| Evidence | Result | What it establishes |
|---|---|---|
| [Node 24.24.0, Linux x64](run/suite.log) | 134 / 134 passed | The 123 earlier cases plus 11 new ones passed in this environment. |
| [Automated matrix](run/matrix.md) | 57 / 57 linked V1 rows | Each row has passing automated evidence for at least part of its scope. The SRS and RTM retain 59 unique items. File portability and cloud sync remain deferred under T-036 and T-037. |
| [Smoke checks](run/smoke.log) | 4 / 4 groups passed | Core actions, navigation, competing panels and delayed metadata in a simulated browser. |
| [Recovery](run/recovery.log) | Passed | An unreadable record survives. A rejected write preserves the old status, and the retry succeeds. |
| [Detector exercise](run/lesson.log) | Expected failure caught, current detector passed | An in-memory change recreates the missing button for “bear series”. |
| [Chrome record](LIVE.md) | Pending | Requires a stable Chrome installation and a reviewer. |

## What can catch an actual defect?

In a disposable project copy, the detector lost the rule allowing a qualified query to omit a leading “The”. [Seven tests failed](negative-control.json) and T-003 went red. This one change broke both matching and flows depending on a match. Seven failing checks can share one underlying cause. The unchanged project passed the suite.

The storage tests use the archived PoC writer and candidate repository against temporary file storage. A fresh Node process reopens 20 mixed records. Tests compare keys and values, repeat the upgrade read, edit one legacy entry and check the other 19. A second file simulates a separate profile. The browser kit also tests whether a changed timestamp is detected. Only installed Chrome can verify the actual storage lifetime and profile boundary.

Two errors during development were in the test tools. The simulated popup tried to select a status before its rows were ready. Waiting for the queued rendering work corrected the sequence. A first catalogue count included 75 references because the SRS repeats examples. The runner now counts only the 59 definitions in section 4 and checks unique IDs against the RTM.

## Performance evidence carried forward

The developer confirmed completing the V1.9 live checks as a group. The [provided lab observations](chrome-v19.json) cover Windows and Chrome 159 as identified by the user agent. The exact build, channel, per-case checklist and a first-paint trace were unavailable. These numbers apply to the unchanged application. They are measurements from V1.9.

| PERF-1 · 100 titles | First run, ms | Repeat median, ms | Repeat p95, ms |
|---|---:|---:|---:|
| Dashboard | 57.8 | 26.45 | 31.8 |
| Popup | 19.7 | 15.75 | 21.0 |
| Embedded fixture | 19.6 | 17.5 | 20.8 |

Timing ended at the second animation frame after starting the list read. This approximates display time. A browser trace would be needed to verify actual first paint. The dashboard recorded a single 81 ms observation at 500 and 135.5 ms at 1,000 titles.

**PERF-2.** The Chrome lab measured input p95 of 17.1 ms disabled and 16.8 ms enabled. Both showed zero long tasks and zero idle reads. Enabled monitoring recorded 40 callbacks and 8 panel scans with route checks. The small timing difference does not establish a speedup.

**PERF-3.** The suite checks integrity at 100, 500 and 1,000 titles. In the [candidate simulation](rc-benchmark.json), the 1,000-title edit used one full read with overlapping views, replaced zero rows and wrote two flipboard selection states. Updating two highlights costs constant work. Reading and filtering the list still scales with its size. The isolated 40-change text fixture produced zero scans. Its input differs from the Chrome routing fixture.

The simulated dashboard p95 was 256.489 ms in a noisy Node run. Its timer ends on an event-loop turn and has no browser paint. Keep it separate from Chrome timings. The [earlier lab guide](../performance/RESULTS.md) describes the original measurement boundary.

For the remaining checks, follow the [browser guide](../../tests/browser/GUIDE.md) and keep the [installed record](LIVE.md) with the two JSON reports. Preserve any failure with steps, expected and actual behavior, impact and retest outcome.
