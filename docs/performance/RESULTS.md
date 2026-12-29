# V1.9 performance evidence

28 December 2026 · E-V1.9 · BENCH9 / UNIT9 / LAB9

**Finding.** One change to a saved status now requires far fewer changes to the open pages. These measurements do not establish a faster first load. The Chrome paint target and real Google typing review remain open.

## How to interpret these numbers

The Node harness runs the project's scripts with a simulated document, worker, event delivery and in-memory storage. It cannot measure Chrome layout, paint, the cost of real storage, physical input or Google's network. The local Chrome lab is a separate measurement tool. No Chrome result is included here.

V1.8 means the detector fix build with the three-title popup. Both versions used the same harness and deterministic records. Each of five batches per version ran in its own Node process. The initial pair ran in baseline-first order. The four subsequent pairs alternated candidate-first and baseline-first. Every number below comes from the ten JSON files in this directory. No slow runs were discarded.

Host — linux x64, Node v24.24.0, AMD EPYC 7763 64-Core Processor, 9 logical CPUs and 9,967 MiB reported to the process. This shared environment has variable scheduling delays.

## PERF-1 · T-038 · NFR-01

Readiness in milliseconds from sending LIST through the next event-loop turn, including the simulated row render. Each fresh view was checked for its expected row count and summary. Each batch kept the first run separate from 20 more runs of the same view. The repeat median uses the middle two values. The nearest-rank p95 uses value 19 of 20 after sorting.

Each cell is the median of its five batch statistics, rounded to two decimals. The final column shows all five batch p95 values in run order. The first sample here does not establish a cold Chrome startup.

| Build | 100-title view | First (ms) | Repeat median (ms) | Repeat p95 (ms) | All five p95 values (ms) |
|---|---|---:|---:|---:|---|
| V1.8 | Dashboard | 28.23 | 18.85 | 54.11 | 35.48, 41.03, 54.11, 84.41, 744.78 |
| V1.8 | Popup | 26.30 | 9.25 | 20.64 | 15.41, 16.95, 34.31, 20.64, 271.42 |
| V1.8 | Embedded list | 13.16 | 11.06 | 28.11 | 17.24, 28.11, 22.29, 54.62, 38.30 |
| V1.9 | Dashboard | 54.59 | 21.28 | 54.76 | 39.79, 82.51, 35.98, 54.76, 113.12 |
| V1.9 | Popup | 12.78 | 8.53 | 17.39 | 17.39, 13.95, 12.03, 23.58, 57.50 |
| V1.9 | Embedded list | 12.19 | 12.78 | 31.24 | 34.30, 39.96, 22.90, 21.61, 31.24 |

The measured dashboard p95 summaries are close, and the range within a build is large. The 500 ms criterion requires Chrome evidence for the 100-title dashboard. The other views have separate results.

## Work done after the views are open

With 1,000 titles the script opened all three views, expanded the Google list, advanced the flipboard and changed the first visible status from the popup. The counts below were identical across all five runs of each version.

| Count | V1.8 | V1.9 |
|---|---:|---:|
| Elements created at initial dashboard open | 13,074 | 13,074 |
| Selection attribute writes on one flipboard step | 1,000 | 2 |
| Full storage reads for the overlapping refreshes | 3 | 1 |
| Elements created in the Google list after the status edit | 12,000 | 0 |
| Google rows replaced after the status edit | 1,000 | 0 |
| Dashboard title accessibility labels rewritten after the edit | 1,000 | 0 |

There are still three authorized LIST messages. The worker can share one pending read only when those requests overlap without a write or other intervening command. This does not guarantee one storage call for every edit in Chrome.

### Additional workload durations

Median of five single observations in milliseconds per version and size. Expansion is synchronous in the fake document. Edit includes the simulated storage message and refreshes of all three views. The dashboard and embedded view still process the collection.

| Titles | Expand V1.8 (ms) | Expand V1.9 (ms) | Edit V1.8 (ms) | Edit V1.9 (ms) |
|---:|---:|---:|---:|---:|
| 100 | 17.52 | 5.14 | 100.94 | 19.50 |
| 500 | 13.17 | 12.84 | 105.99 | 142.30 |
| 1000 | 58.17 | 62.41 | 343.13 | 104.26 |

The 500-title edit median increased in this run. The 1,000-title edit median decreased. The duration samples are too variable to infer a speedup for every collection size. Recheck the 500-title case in a Chrome recording if interaction feels slow.

## PERF-2 · T-039 · NFR-02

The Node workload makes 40 unrelated text changes on a simulated search page and flushes the pending timer after each. It then checks ten route polls. A single busy results batch can produce fewer callbacks on a real page. The control generates the same input without the extension observer.

| Configuration | Observer calls | Timers scheduled | Panel selector scans | Storage messages |
|---|---:|---:|---:|---:|
| Disabled | 0 | 0 | 0 | 0 |
| V1.8 | 40 | 40 | 80 | 0 |
| V1.9 | 40 | 0 | 0 | 0 |

Callbacks remain necessary to inspect the changes. Structural updates, header text changes and route changes still trigger detection. The real enabled/disabled comparison must also check long tasks, typing and idle activity. No numeric slowdown threshold was chosen.

## PERF-3 · T-049 · NFR-12

All three sizes passed the simulated correctness checks. Fixtures pair equal titles across release years, alternate movies and shows, cycle all statuses, and omit optional fields for every fifth record. At each size the suite checked row order, IDs, counts, the three-title preview, expanded list, combined filters, a status update, deletion of the last title, Undo and a new worker and dashboard reconstructed from the stored records. The 1,000-title limit is a separate capacity and usability check. A Chrome restart and keyboard usability check remain open.

## Reproduction and evidence

- The raw files are named **initial-v1.8.json**, **initial-v1.9.json** and **pair-1** through **pair-4** with the same version suffixes. They contain all individual timings and operation counts.
- Run `node tests/benchmark.cjs` from the project root to generate one more JSON batch on standard output. Keep new runs separate from this baseline. To reproduce the earlier version, make a disposable copy of the detector-fix build and copy the same tests/benchmark.cjs, tests/perf-fixtures.cjs and tests/ui-harness.cjs into that copy.
- The [V1.9 guide](../history/V1.9-README.md) explains the Chrome test package and live checks. Record new evidence in the [traceability matrix](../RTM.md). Keep search terms and personal lists out of shared traces.
