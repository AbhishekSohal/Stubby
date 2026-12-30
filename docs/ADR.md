# Watchlist · Architecture Decision Records

**V1.13 · 0.4.2.** See the [consent and upgrade guide](V1.13.md). Google integration starts off. Readable local records remain the default. This supersedes the experimental 0.4.0 design.

**Baseline 1.0 · 21 December 2026 · Current work V1.13 · Amendment C · 30 December 2026 · Owner Abhishek Sohal**

[Requirements](SRS.md) · [Traceability and tests](RTM.md) · [Architecture decisions](ADR.md) · [Current build](../README.md) · [Documentation review](REVIEW.md) · [Beta release](../release/SIGNOFF.md)

**Current implementation** · Start with [the component map](HLD.md), [the code walkthrough](LLD.md) and [the data model](DATA-MODEL.md). The V1.1 and V1.2 snapshots below describe earlier designs. In the current code, storage.js sends messages and the worker constructs the Chrome repository.

## Reading the register

This is one register containing 12 decisions. **Accepted** records a design direction, not a claim that every test passed. **Proposed** requires review at its named stage. **Deferred** reserves the question for a future version. Where status is mixed, the unresolved part is explicit. The original register dates to 21 December 2026. Dated amendments below keep the same decision IDs.

## V1.2 integration (historical)

The Google manifest, popup and dashboard now load domain/media.js before storage.js. WatchlistMedia creates plain objects and validates status changes without browser dependencies. Reads project a versioned copy of a legacy record without rewriting it. An actual status edit persists the new shape. Future or malformed rows are skipped with a count warning in the console and protected from normal edits. Concurrent writes remain a V1.3 concern.

## V1.1 implementation boundary (historical)

Keep the current project root. Only the Google split and manifest wiring belong in this refactor.

```text
watchlist-poc/
├── manifest.json
├── storage.js
├── content.js
├── google/
│   ├── media-detector.js
│   ├── watchlist-view.js
│   └── watchlist-button.js
├── pages.js
├── pages.css
├── popup.html
└── dashboard.html
```

| Load order on Google | Responsibilities and state |
|---|---|
| 1. storage.js | Existing CRUD, generateMediaId, isMediaSaved and subscribeWatchlistChanges. |
| 2. google/media-detector.js | getSearchQuery, isWatchlistQuery, detectMedia, readPanel, samePanel. |
| 3. google/watchlist-view.js | createMediaRow, showWatchlist, watchlistRenderVersion and watchlistRenderPending. |
| 4. google/watchlist-button.js | injectWatchlistButton, clearMediaButton, activeButtonKey and activeButtonRefresh. |
| 5. content.js | activeQuery, lastPanel, stalePanel, reconcileTimer, cleanup, reconciliation, observer, navigation checks and storage subscription. |

Popup and dashboard load storage.js before pages.js. They do not load the Google controller. Each context owns its in-memory state. The shared storage record connects them. A button click calls back into the controller to schedule reconciliation, and the controller touches view state. These dependencies remain explicit technical debt. Avoid claiming full dependency inversion at V1.1.

### Runtime flows to defend in a design review

1. **Save** · read the current panel, validate the current button identity, request a local save, then refresh the affected views from storage. A failed write must not produce a success indication.
2. **Read** · the exact watchlist query selects the embedded panel. Popup and dashboard read independently. An old read result cannot replace a newer render. New contexts must perform their own initial read.
3. **Navigate** · invalidate pending work, remove old UI and wait for a valid panel. Repeated observer callbacks must not inject duplicates. A layout failure stays local to detection.
4. **Concurrent edit** · two contexts can read the same record before either writes. A status update based on an old read can undo a deletion. Treat this as a V1.3 write coordination issue, separate from UI versioning.

## ADR-01 · Split the Google integration by responsibility

**Accepted · V1.1**

**Context** — The PoC combined parsing, rendering, storage callbacks and page coordination. Google markup can change independently of our dashboard.

**Decision or proposed direction** — Keep classic scripts in manifest order. Extract five detection helpers, two view functions and two button functions. Keep orchestration in content.js and keep popup/dashboard code intact.

**Alternatives** — A single script was quick for feasibility. A full framework or build pipeline would expand the current change beyond the tested split.

**Consequences and checks** — Shared names and script order remain dependencies. A missing function can break startup. Review R-01 through R-12, especially the dashboard click handler.

**Revisit when** — Revisit explicit modules or bundling when globals collide, tests require extensive setup or multiple providers share the logic.

**Primary requirements** — NFR-09, NFR-10

## ADR-02 · Local-first persistence

**Accepted · V1**

**Context** — Users need quick saves without accounts and access to titles when offline.

**Decision or proposed direction** — Use chrome.storage.local as the authoritative local record store. Share storage.js across extension contexts and keep one media key per title.

**Alternatives** — A server-first design adds accounts, network dependency and hosting. A single array requires rewriting unrelated entries on each update.

**Consequences and checks** — No automatic cross-device recovery. Local data may be lost on uninstall or profile loss. Verify restart, offline and upgrade scenarios.

**Revisit when** — Revisit export at V2.9 and authenticated synchronization at V3.6. Preserve local access through migration.

**Primary requirements** — FR-05.1, FR-05.2, FR-05.4, NFR-04

## ADR-03 · Google detection and UI recovery

**Accepted · V1.4 live checks confirmed · V1.5 live checklist confirmed by developer**

**Context** — Google may load information late, replace a result or leave stale metadata while navigating.

**Decision · 25 December 2026.** Separate DOM reading, pure parsing, search agreement and navigation state. Google-specific code produces a candidate or `null`. The domain and storage layers remain independent of the Google layout.

- **DOM reading.** Use one title and one subtitle with `data-attrid`. Exclude fields under explicit hidden or aria-hidden=true markers. Walk up to three parent links on each side for a shared header. Stop at article, section or region boundaries and exclude broad page containers. Unrecognized layouts and extra matches suppress Add.
- **Parsing.** Split the metadata into complete fields. Strip recognized certification text only from the year field, then accept 1900–2099. Support middle dots (U+00B7), bullets (U+2022), hyphenation points (U+2027) and English duration or season units. Require a known category when supplied. A runtime without either a media category or certification is ambiguous. Unknown formats return `null`.
- **Search agreement.** Compare normalized words including numbers. Allow an exact title, a matching year, a compatible type suffix or both. Keep the displayed title for storage. The exact watchlist command has priority.
- **Navigation.** Keep the last accepted text pair in this document. The QA-02 revision below also tracks the last qualified edition while its key remains current. If a different title still has the preceding subtitle, wait for a fresh pair. A return to the same correct title is eligible even when Google reuses the DOM nodes. The same checks run on click. A matching ID uses the latest details.
- **Existing coordination.** Keep the 150 ms mutation window and 500 ms query fallback. Keep route changes and UI cleanup in content.js. Add observation of visibility attributes. The worker still owns the order of storage operations.

**DET-01 · V1.4 correction.** Google India placed both the title and subtitle inside separate wrapper chains on the observed Interstellar and Breaking Bad results. Their first shared ancestor was three parent links away on both sides. The previous single-wrapper test rejected both layouts, and splitting only on a middle dot or bullet left one field instead of three. Use the bounded ancestor walk and explicit Unicode delimiters above. Keep query agreement, unique fields, stale-panel protection and click-time validation. This preserves the existing module boundaries.

**DET-02 · Qualified searches omitting “The” · 28 December 2026.** In the reported example, the parser recognized The Bear, 2022 and five seasons. The previous search check rejected `bear series` before it could evaluate the TV qualifier. In `queryMatchesMedia`, try the full title first. If the title starts with the word “The”, compare the remaining words using the same qualifier checks. Require at least one matching type or year for that shorter form. Never shorten the title passed to storage.

This narrow exception handles a common omission without accepting arbitrary substrings or a generic search such as `bear`. A title sharing those words can still be ambiguous. Keep the unique panel, year, media evidence and click-time recheck rules. The displayed Google title determines the record identity. This local fix leaves fuzzy matching, other articles and provider-backed identity outside its scope.

### V1.5 · Attaching a single action

The movie ID answers which record to read. The current header, title and subtitle nodes answer where a button can safely live. Google can replace any of the three while keeping exactly the same film and ID. Keep the current view when the query, key, nodes and attachment agree. Otherwise remove only the extension host and build a fresh view. Recheck the current panel just before ADD. A click on a detached or conflicting result schedules a new check without a write.

The reference title was clipped inside a nonwrapping flex row. Put the extension host after the heading, leaving the heading text intact. Reserve room for the widest button state and check the resulting row and title for overflow. Fall back to the shared header below the metadata when space is scarce. A floating corner button can overlap account controls. Inserting inside the title risks changing the source text the detector reads.

A document observer handles Google mutations, including a removed host. Each view observes its own shadow root for removal of its direct children because the outer observer cannot see inside it. Disconnect that observer when destroying the view. Resize repositions the current host. On a persisted pageshow, check the route and refresh retained views to recover missed state changes. USER5 records the group confirmation. Retest T-008, T-014 and T-054 before release because simulated widths cannot prove visual fit.

**Alternatives.** Reading only the first title and subtitle can mix unrelated cards. Suppressing previously seen DOM nodes breaks quick returns. Waiting a fixed number of milliseconds cannot prove that the panel has finished updating. A provider lookup adds network dependency and belongs to V2.

**Consequences and checks.** Conservative matching favors fewer incorrect actions at the cost of missed titles. Aliases, extra query words, unfamiliar genres and deeper nesting may suppress Add. Two different titles with identical subtitle text in one tab may need a full refresh. Explicit hidden attributes are recognized, CSS-only visibility is not inferred. A matching layout is evidence, never proof of identity. NAV-01 passed in simulation and the developer reported a successful V1.4 live checklist. The developer also confirmed the full V1.5 checklist on 27 December 2026.

**Revisit when** — If fixtures or field reports show false matches, narrow selectors and add explicit disambiguation. Manual entry is the V1 fallback. Provider matching belongs to V2.

**Primary requirements** — FR-01.1, FR-01.2, FR-01.3, FR-01.4, FR-01.5, FR-01.6, FR-01.7, FR-02.1, FR-02.7, FR-03.1, NFR-02, NFR-15, ADD-01, ADD-02

## ADR-04 · Separate business rules from persistence

**V1.2 domain rules and V1.3 repository implemented · V1.3 live checklist confirmed by developer**

**Context** — Current storage helpers mix identity, validation and I/O. Tests and future cloud migration need a stable boundary.

**Decision or proposed direction** — Keep current keys during V1.1. In V1.2 define identity and transitions. In V1.3 pass a repository with get, list, save and remove operations into a watchlist service. Test using a fake repository before moving callers.

**Alternatives** — Continuing direct storage calls is simpler initially. A full Clean Architecture implementation adds many types before their need is clear.

**Consequences and checks** — A contract needs consistent missing-record, conflict and error semantics. A repository swap alone cannot deliver offline cloud synchronization. Validate migration twice against a legacy fixture.

**Revisit when** — Revisit identity at V2.3 and ownership at V3.3. Do not introduce a new ID scheme without a collision and rollback plan.

**Primary requirements** — FR-02.2, FR-02.4, FR-04.2, FR-04.3, FR-04.4, FR-04.5, FR-04.10, FR-05.3, NFR-11, NFR-14

## ADR-05 · Event-driven local synchronization

**Accepted for reads and serialized worker operations · V1.3 live checklist confirmed by developer**

**Context** — Multiple interfaces can be open at once. An older asynchronous read can finish last.

**Decision or proposed direction** — Subscribe once per active script context and react to relevant local media changes. Use render versions and connected-element checks. Maintain a single active button reference per page.

**V1.5 application.** Each action checks just its movie or TV key. The embedded list refreshes for any local media change. A read gets a sequence number, and only the most recent reply for a connected view may update it. Starting a save invalidates earlier reads. A change event can arrive during the write, so remember it and recheck once the command completes. The worker serializes storage commands. The view still needs this separate guard for reply delivery and navigation. Tests deliberately deliver an old negative saved check and an old empty list after newer results.

**Alternatives** — Polling all records adds repeated reads. A message hub would add routing and lifecycle concerns now.

**Consequences and checks** — A stale-render check cannot prevent two writers from overwriting changes. Exercise two-tab edits, duplicate adds and delete-versus-update. Proposed invariant is that a stale status update must never resurrect a removed title.

**Revisit when** — If V1.9 measurements show contention in the V1.3 shared queue, consider per-key commands. See the V1.3 decision addendum for restart behavior and guarantees.

**Primary requirements** — FR-02.5, FR-02.6, FR-03.5, NFR-03

## ADR-06 · Limit permissions and private data exposure

**Accepted · V1.8 implementation and source audit on 28 December 2026. The developer subsequently reported the base build working.**

**Context** — The content script runs on search results that may reveal sensitive interests.

**Decision or proposed direction** — Retain only storage and the existing Google search match for V1. Process the current query transiently. Persist explicitly saved media only. Render text safely and remove watchlist dumps from production logs.

**Alternatives** — Broad site access or storing all queries would simplify diagnostics while exposing unrelated data.

**Consequences and checks** — The embedded list is part of a shared page DOM. An open shadow root isolates styling but does not hide titles from page scripts. Explain this exposure and offer the extension dashboard as a separate viewing surface. Review whether an opt-out or isolated embed is needed before publication.

**Revisit when** — Reassess permissions, consent and disclosures before new hosts, telemetry, remote providers or AI. Test with synthetic input and inspect extension-originated data flows.

**Primary requirements** — FR-05.5, NFR-05, NFR-06, NFR-07

## ADR-07 · Three interfaces for one list

**Accepted · V1.5–V1.7, revised in amendment B**

**Context** — The original pain point was losing direct search access. A dedicated management surface is also useful.

**Decision or proposed direction** — Keep exact my watchlist routing, a compact three-title popup and a local dashboard covering the full collection. Let the popup open the dashboard. Keep counts collection-wide.

**V1.5 Google interface.** Use a native button and a polite status region. Begin with a disabled saved-state check. Allow one click when ready and disable the action while saving. Both a successful creation and an already-existing record end in Added. A failed check retries the read, while a failed save retries a fresh validated command. This keeps users on the search page without dismissing an alert.

Place the embedded list immediately before the native results when possible. If results arrive late, move the same host into place. Restore a missing panel, keep the last list on a refresh failure, and offer a retry. Confirmation is local to the selected row. Text is written with textContent inside an open shadow root to limit CSS interference. As ADR-06 explains, the page can still read that content. The isolated dashboard remains available. This work leaves popup and dashboard source unchanged for V1.6.

### V1.6 · One collection, two extension pages

**Accepted on 27 December 2026.** Keep separate HTML entry points with one script and stylesheet. Both pages read through the existing worker. Count every valid record, order by date added descending with ID as the tie-breaker, then limit the popup to the newest entries. Amendment B reduces the original limit from five to three. This is a display limit. Updating an old title changes its status without changing its position. A separate persisted recent list would create another source of truth.

**Rendering and focus.** Use a Map from media ID to row and native controls. Preserve control identity for unchanged rows. Rebuild the ordered container only when membership or order changes. Restore focus by ID when possible, then by the nearest remaining position or the page heading. A list index alone is unstable after a removal or a new save. Native selects provide one keyboard-operable status control per row. The dashboard retains confirmed removal. The popup remains compact.

**Synchronization.** A pending edit locks only its row. Send UPDATE_STATUS through storage.js and let the service validate it. Use the storage event to reread the collection. A failed write restores the last confirmed selection. A read counter prevents earlier replies from replacing a newer view. Use separate error messages for failed reads and failed commands. A failed refresh keeps the last snapshot visible with a warning. A failed initial read has no snapshot and must never claim that the list is empty.

**Opening the dashboard.** Keep Open Dashboard outside the scrollable preview. Disable repeated activation while the tab request is pending. Close the popup after successful creation and allow retry on failure. This guards a single activation. Reopening the popup later is a separate request and may create a new dashboard tab.

**Trade-offs.** Keeping one renderer avoids duplicated validation and separate interfaces for status updates. It still reads and sorts all entries before taking the three newest. Measure this cost at V1.9. A separate page-specific query or index is justified only if needed. Page styles use local assets and system theme colors. The Google UI retains its own shadow root. T-050 and T-056 require real display and keyboard checks in addition to scripted tests.

**Alternatives** — A popup alone sacrifices the search workflow. A full dashboard embedded in every result increases distraction and page exposure.

**Consequences and checks** — Three views can disagree. Share storage and status semantics. Exercise counts, focus, light/dark layouts, popup closure and cross-view actions. Quick edits are implemented in V1.6. Check focus, popup sizing and theme behavior on the installed build.

**Revisit when** — Review shared UI components when duplicated rendering causes inconsistent behavior. Standalone web dashboard remains V3.8.

**Primary requirements** — FR-02.3, FR-03.2, FR-03.3, FR-03.4, FR-03.6, FR-04.1, FR-04.6, FR-04.7, FR-04.8, FR-04.9, NFR-08, NFR-13, ADD-03, ADD-04, ADD-05, ADD-06, ADD-07

## ADR-08 · External metadata through a provider adapter

**Deferred · V2**

**Context** — Rich posters, availability and ratings require reliable catalogue identity and provider terms.

**Decision or proposed direction** — Evaluate TMDB and alternatives. Normalize provider data and keep provider type and ID distinct from the local key. Store provenance and freshness. Keep the saved record usable during outages.

**Alternatives** — Direct provider responses in every view bind rendering to vendor fields. Matching solely by title can confuse remakes.

**Consequences and checks** — Before integration, review credentials, licensing, caching, attribution and permitted data. Never distribute a private developer secret in client code. A small credential-protecting backend may move forward only through a recorded decision.

**Revisit when** — V2.1 is the selection gate. Test no match, ambiguity, unavailable India data and timeouts. V2.10 may end with a documented no-go.

**Primary requirements** — FR-05.6

## ADR-09 · Cloud and full-stack boundary

**Deferred · V3**

**Context** — Accounts and multi-device synchronization require ownership and a policy for conflicting changes.

**Decision or proposed direction** — Evaluate a modular backend with FastAPI and PostgreSQL. Preserve local records and opt-in migration. Specify authorization, retries, operation IDs, versions and deletion propagation before enabling sync.

**Alternatives** — Local-only remains suitable for V1. Independent microservices need a demonstrated deployment or scaling reason.

**Consequences and checks** — Requires operational ownership and privacy review. Test two accounts, interrupted migration and offline edits. Redis is conditional on measured need.

**Revisit when** — Choose sync policy before V3.6–V3.7. Document recovery, backup restore and limits against measured load.

**Primary requirements** — FR-05.7

## ADR-10 · Measure performance before optimization

**Accepted goal · V1.9–V1.10**

**Context** — The list may grow to 1,000 items. The PoC rereads local storage and rebuilds visible rows.

**Decision or proposed direction** — Capture local render timings, Google overhead and stress results separately. Compare optimizations on the same fixtures. See the RTM protocols.

**Alternatives** — Immediate virtualization or server caching would add complexity without measured benefit.

**Consequences and checks** — The original 500 ms target applies to normal conditions. The proposed 100-record fixture and p95 convention need review. The 1,000-title capacity goal has a separate test.

**Revisit when** — Use measurements to choose incremental rendering, pagination or virtualization. Re-test keyboard and filter behavior after changes.

**Primary requirements** — NFR-01, NFR-12

## ADR-11 · Release in four versions with evidence

**Accepted · ongoing**

**Context** — Earlier stage numbering drifted and provider work moved into MVP planning.

**Decision or proposed direction** — Keep the four-version SRS authoritative. Publish the local product when V1 gates pass. Document significant changes by recording a decision and updating traceability.

**Alternatives** — Waiting for AI delays feedback. Moving features silently invalidates tests and creates confusing interview claims.

**Consequences and checks** — The team maintains three linked documents. A checked-off PoC, store submission and published release are separate evidence states.

**Revisit when** — Revisit scope with recorded user feedback, technical blockers or changes to distribution requirements. Track alternatives and affected tests.

**Primary requirements** — See the stage gates in the RTM.

## ADR-12 · Consent and evaluation for AI

**Deferred · V4**

**Context** — Recommendations may use viewing history. Models can produce irrelevant results or unsupported availability claims.

**Decision or proposed direction** — Start with consent and a reproducible content baseline. Ground answers in authorized data. Validate filters and tool inputs. Require confirmation for destructive actions.

**Alternatives** — Simple filters and ranking may already satisfy some use cases. Introduce embedding search or generative features only where evaluation shows value.

**Consequences and checks** — Track retrieval relevance, unsupported claims, privacy, latency and cost. Include new users, withdrawal and malicious metadata. Keep ordinary CRUD independent.

**Revisit when** — Set acceptance thresholds before experiments. Do not ship a model that fails the approved privacy or quality checks.

**Primary requirements** — See the stage gates in the RTM.

## How to make a new decision

Use the next unused ID. Keep earlier rationale intact. Mark a replaced record as superseded and link its replacement in both directions. If a stage moves, update the SRS and RTM in the same change. No proposal silently changes the V1.1 task list.

### ADR template

- ID, short title, date, owner and status
- Requirement IDs and affected stages
- Problem, constraints and evidence
- Alternatives compared against the same criteria
- Decision, rationale and explicitly excluded work
- Costs, risks, failure behavior and rollback
- Test IDs, evidence and review trigger
- Approval or superseding record

**Interview reminder.** Describe the constraint, the alternative you considered, the choice and its cost, then show evidence. Use the RTM for observed results. Never quote a target as measured performance.

## V1.3 decision addendum · ADR-04 and ADR-05

The application service takes a repository, domain module and clock. ChromeWatchlistRepository implements get, list, save and remove; an in-memory implementation passes the same service tests. The existing storage.js becomes a message facade. No client-side write path remains in normal UI use. The manifest adds a local worker without new permissions. The worker constructs the service and registers an internal message listener synchronously. A single FIFO promise queue serializes entire operations, including reads, across extension contexts in the same worker instance. Storage events and render counters remain unchanged.

Alternatives: tab-local queues cannot coordinate different tabs; per-key queues offer concurrency but complicate list and future multi-key operations; IndexedDB transactions would require changing persistence. For V1 choose the small global queue and measure contention at V1.9. A failed command is reported to the caller without stopping the next command. Storage is authoritative on worker restart, not the in-memory queue. If the worker terminates mid-command, the result may be unknown; reload/re-read before retrying. No durable queue, cross-device synchronization, database transaction guarantee or protection against direct out-of-band writes. Status commands affect the record present at execution time; a remove followed by a deliberate re-add starts a new entry under the same ID. Strong generation-based conflict detection remains future work. The developer reported a successful V1.3 live checklist on 25 December 2026. This is a group confirmation. See USER3 in the RTM.

Legacy normalization is performed on read without writes; successful status changes upgrade the individual record. Unreadable records remain untouched and are excluded with a console count warning. The V1.8 addendum below supersedes the console warning with user-facing counts. Full schema-rewrite migration is deliberately unnecessary for these additive fields.

## V1.7 amendment A · 28 December 2026

**Decision status.** The owner selected the combined interface. The implementation below extends ADR-04, ADR-05 and ADR-07 in their existing scope. The V1.6 live checks were confirmed as a group. See the RTM for the separate V1.7 test evidence.

### ADR-04 and ADR-05 · Restore a snapshot through the worker

A user can mark a title watched in one tab while another tab still shows its previous state. On confirmation, REMOVE reads and validates the current record inside the serialized operation. It returns the original record only after the repository removes it. Missing records return null. The view keeps one snapshot in a closure. The worker can sleep between removal and Undo.

RESTORE validates the returned record and looks up its ID before writing. Only an absent key can be restored. The read and write occupy the same FIFO queue slot. Even an unreadable value at that key blocks restoration. Saving the untouched record preserves original timestamps, status, extra fields and legacy shape. The service still uses the injected repository. Opening or filtering a list never writes a record.

**Alternatives and cost.** Reusing ADD would create a new To watch entry and lose the watched date. Caching the displayed row could restore stale data. A persistent trash list would retain deleted titles and need expiration, privacy and migration rules. With one ephemeral slot, closing a page loses its undo history. No timer is needed. A later save at the same key wins while present. This protects against overwrites, with no guarantee of detecting a re-add that has itself been removed. The existing limits on worker lifetime and direct out-of-band storage writes still apply. Revisit generation checks in V3.7.

**Evidence.** FR-04.5, FR-04.10, T-025 and T-030. See the restart, failed write, duplicate restore, unversioned record, concurrent change and cross-view cases in tests/storage.test.cjs and tests/management.test.cjs.

### ADR-07 · Separate the saved collection from its current view

The user wants the entire list available in Search and a compact preview elsewhere. Each view reads the same collection and derives local results. The shared pure functions in domain/collection.js build a filtered array before sorting and operate without Chrome APIs. Totals always use the original collection. The dashboard owns its filter values and selected ID. A dedicated presentation component renders the board. The V1.7 popup filtered by status before taking five. Amendment B replaces that rule with the three latest saves across all statuses. Google takes three by default and expands the same snapshot on request. The new OPEN_DASHBOARD message accepts no destination from the page. The worker opens the fixed packaged dashboard.

**Alternatives and cost.** A persisted selection or separate preview list would require reconciliation across tabs and extra writes. These views reset on reopening. Filtering and sorting the full input each time is straightforward to test. Measure large lists and expanded Google rendering under V1.9 before introducing an index or virtualization. Native selects allow direct status selection with a keyboard. The shared controls module keeps page and shadow-root behavior aligned. Google styles remain inside its shadow root and must be checked alongside the page stylesheet.

**Sampling boundary.** Manual selection can inspect any visible title. The random chooser considers only visible unwatched entries and accepts a replaceable random-number function for deterministic tests. It does not learn preferences. A future V4 ranking strategy needs its own consent, evaluation and failure behavior under ADR-12. Actual poster retrieval goes through the future ADR-08 provider adapter at V2.4.

**Privacy.** The open Google shadow root isolates styles. Page scripts may read rendered titles, counts, status and removal messages. Expanding exposes additional title text in that page. The extension pages remain available for private list management away from Google. The local assets require no remote font or image requests. Review this boundary again at V1.8.

**Evidence.** FR-04.6 to FR-04.9, ADD-01 and ADD-05 to ADD-07. T-026 to T-029, T-053 and T-057 to T-059 cover the new behavior. T-050 and T-056 still need a visual and keyboard pass on the updated build.

## V1.8 decision addendum · ADR-06

**Context.** The earlier design let the UI receive only valid rows. An empty array meant either a genuinely empty collection or a collection whose rows all failed validation. The same user could also see browser exception details in a development console. The goal is clear recovery with minimal disclosure.

### Read and write outcomes

The repository remains an adapter for Chrome storage. The service checks row identity and the domain contract. On a list read it returns valid entries and a count of invalid rows. An unavailable repository fails the entire read. Expected row validation failures are counted separately. A whole-store fallback to an empty array would hide an outage. A destructive repair could erase data written by a newer version.

The worker keeps a single serialized queue and an internal request policy. The client verifies the result shape, including a boolean for Add and an explicit null acknowledgment for status changes. The view keeps its last acknowledged state. The worker maps failures to a short code, and the UI chooses a message. A quota label is based on the browser error name or known wording. Unrecognized failures use a generic message. A lost reply is distinct from a rejected write. A repeated Google activation first rechecks the stored result when the outcome is uncertain.

### Permissions and message audit

| Capability or boundary | Decision and reason |
|---|---|
| storage | Keep it for local records and change events. No sync, history, tabs, scripting, unlimited storage or optional permissions. Opening the packaged dashboard needs no access to tab history. |
| Google Search | Retain the declared HTTPS www.google.com/search* match in the top frame. The path wildcard can match other prefixes. The runtime requires the exact /search path before activating a view. |
| Extension pages and worker | The manifest restricts executable resources to local files. Object embedding, connection APIs, base URL changes and form destinations are disallowed. The form submits through its existing JS handler. Google owns its own page and network traffic. |
| Internal requests | Use Chrome's sender identity, sender URL, frame and supplied origin. Allow known commands for that view. Reject unknown top-level fields and arbitrary destinations. Validate the media through the service and domain. There is no external message handler. |
| Logs and results | No dumps of records, private search terms, storage keys or raw exceptions. A generic subscription failure warning contains no variable data. Normal LIST replies omit extra legacy fields. The service preserves the underlying original. REMOVE returns the deleted snapshot to the initiating view for exact Undo. |
| Shared page | The Google panel uses textContent and an open shadow root. Page scripts may inspect displayed titles. The footer warns the viewer. The popup and dashboard are separate viewing options. Evaluate an opt-out or a more isolated panel before public release. |

| Request source | Worker commands allowed |
|---|---|
| Popup | LIST, UPDATE_STATUS |
| Dashboard | LIST, ADD, UPDATE_STATUS, REMOVE, RESTORE |
| Google search with a nonempty query other than the watchlist phrase | IS_SAVED, ADD. The content script also requires a recognized media panel. |
| Google search for my watchlist | LIST, UPDATE_STATUS, REMOVE, RESTORE, OPEN_DASHBOARD |

**Limits of this decision.** These checks protect the worker message path. The content script still has Chrome's default local storage access in its isolated world. The application uses it for change events while a Google view is mounted. This does not give ordinary page scripts direct Chrome extension API access. A compromised content script would be a stronger threat. Restricting the storage area to trusted contexts and replacing the content-script subscription with a worker notification channel merits a separate review before publication. That change would need restart and missed-event tests. This stage preserves ADR-05 and existing live sync. The design also cannot prevent Google from receiving searches a user submits to Google.

**Verification.** See T-035, T-042, T-043 and T-044. The fixture suite covers simulated rejection, retry, inconsistent keys, partial reads, safe text, permission boundaries and unrelated searches. Browser behavior, tab identity after navigation and network attribution still require installed verification.

**Platform references checked on 28 December 2026**

- [Chrome extension security guidance](https://developer.chrome.com/docs/extensions/develop/security-privacy/stay-secure)
- [Chrome runtime sender metadata](https://developer.chrome.com/docs/extensions/reference/api/runtime#type-MessageSender)
- [Content security policy](https://developer.chrome.com/docs/extensions/reference/manifest/content-security-policy)
- [Storage areas and access levels](https://developer.chrome.com/docs/extensions/reference/api/storage)
- [Tabs API permissions](https://developer.chrome.com/docs/extensions/reference/api/tabs)

## Amendment B · 28 December 2026

### ADR-07 · A short preview of the same saved collection

**Included in this package.** The toolbar answers “What did I just save?” The Google panel lets the user see the full list in place. The dashboard supports managing the collection and choosing what to watch. All three read the same saved entries.

The owner suggested the three most recent saves. Removing popup filter tabs is a design choice in this build. A status filter could hide the latest save or promote an older title into Recently added. Each visible row keeps its status control. Search and status filters remain available on the dashboard.

The controller counts the complete readable snapshot, obtains a copy ordered by date added with a stable ID tie-breaker, and limits only the popup rows. Updating a status affects the global counts while preserving the addition date. Removing a title brings the next one into view. Undo restores the original position. No new key, worker operation, network permission or persisted list is needed. Reading and sorting the collection still incurs the original cost, which V1.9 will measure.

### ADR-07 and ADR-08 · Hybrid details in V2.7

**Design selected, implementation deferred.** Use an in-dashboard side panel for quick comparisons. Its **View Full Details** action opens a dedicated local page for the selected movie or show. The panel saves a navigation step for short lookups. The page provides space for synopsis, cast, ratings with attribution and streaming information. The trade-off is keeping the selected title, status and return position consistent across both views.

In V2.7 we propose to pass a saved ID to the page, reload the current record, and obtain optional details through the same provider adapter used by the panel. Validate that an asynchronous response still belongs to the active selection. Handle stale or removed records explicitly. Preserve the current flipboard title action in V1. Resolve the placement of the Details action with keyboard tests in V2.7. Use existing provider evaluation gates before choosing any content source. No side panel, new page or external request ships in this popup change.


## V1.9 · Measured performance changes · 28 December 2026

**ADR-10 · Accepted for this implementation.** [Five paired benchmark batches](performance/RESULTS.md) showed repeat work on a status change. First load still creates 13,074 elements in the simulated 1,000-title dashboard. The 500-title edit timing increased in this sample. Recheck it alongside paint, scrolling and typing in Chrome. A new storage index, pagination and virtualization would add migration or keyboard and focus behavior to test. Reconsider those options if the browser evidence points to first-load rendering or sorting as a bottleneck.

**ADR-05 · Coordinate pending reads.** Authorize each caller first. Consecutive LIST messages may share the promise for the pending read. Clear the pending reference when a different command arrives, a storage change is observed, or the promise succeeds or fails. A settled read releases its own listener and can clear only its own reference. Keep the existing serial queue for writes and the existing version checks in each view. For LIST, UPDATE_STATUS, LIST the last read waits behind the update. A persistent cache would require invalidation across edits and worker restarts. This decision introduces no durable cache.

**ADR-07 · Reuse by media identity.** Both list renderers reuse controls keyed by the existing media ID. Refresh data captured by event handlers even when the row stays in place. Update changed fields and rebuild the order only when needed. Keep focus behavior when a selection or title disappears. The flipboard remembers the previous selected row and changes the two relevant selection states. A refresh still validates the complete snapshot, and rendering still examines the visible rows. The three newest popup entries continue to use the same full collection as their counts.

**ADR-03 · Ignore unrelated text-only mutations.** While the route is unchanged, ignore a batch only when every record is a text change outside the title and subtitle. Retain mixed batches, structural changes, watched attributes, route checks and existing timers. The full detector and pre-save recheck still apply, including DET-02. A blanket observer shutdown would miss Google updates.

**Verification boundary.** The separate test build operates on extension pages with its own synthetic data, a fixture restricted to LIST and no site access. Its probe and fixture policy are absent from the production execution path. The product manifest, permissions, sender policy, storage adapter, schema, messaging contract and user-facing design remain unchanged. See [E-V1.9](RTM.md#e-v19-verification).


## V1.10 · Regression checks for the unchanged candidate

**ADR-01, ADR-02, ADR-04 and ADR-10 · Accepted test design.** Keep the extension runtime, manifest, data model and service contracts identical to the measured V1.9 build. Use the Node test runner with local fixtures. A single command records failures and maps passing test names to the RTM. A requirement may have multiple tests and one test may exercise multiple requirements. Missing evidence, skipped checks and failing commands cause the automated run to fail.

**Why several levels.** Pure detector tests identify a broken rule directly. Integrated simulations run actual application scripts through a mock browser. The repository also runs against a temporary file in a child process to reveal hidden dependence on a warm worker. A manual Chrome profile comparison covers profile isolation and browser restart behavior that the mocks cannot establish. Live Google panels are variable, so their absence is reported separately from a detector failing against a valid panel.

**Isolation.** Original PoC assets are inert text fixtures inside the project. A separate generator builds two test installations outside the project. The first exposes the old persistence and pages without any Google content script. The second keeps the candidate application scripts and adds a guided options page and two local page probes. The guide writes only after an explicit click in an empty test store. It checks the original snapshot before running the upgrade flow. A session marker can reject an immediate repeat, but a reviewer must confirm a full browser exit. Neither the new tools nor their sample data load through the product manifest.

**Alternatives.** A single end-to-end test would give poor diagnostic detail for a parser or storage failure. A mock-only suite would miss browser boundaries such as profile separation. The two-profile check adds setup effort, but avoids changing a personal collection. Revisit full browser automation when a reproducible Chrome test environment is available. See [the runbook](history/V1.10-README.md) and [test evidence](regression/RESULTS.md).

## V1.11 · ADR-11 documentation review · 29 December 2026

**Decision.** Keep the current user guide at the repository root. Link it to the implementation and the original three records. Preserve prior decision history and evidence IDs. Use one worked example across the low-level walkthrough, the record format and [a runnable check](../tests/check-docs.cjs).

**Reason.** A historical file tree can send a reader to the wrong place to look for a write. A static example can also drift from the schema. The check recreates a title through the real service and repository with a fixed clock, runs the worker's documented commands against simulated senders and checks a duplicate save after a status edit.

**Trade-off.** The checks depend on the sample JSON, the message table layout and the V1.10 application fingerprints. Review them when changing that content. A command table can agree with a test harness while real Chrome behaves differently. Track those checks separately in LIVE10. See the [review record](REVIEW.md) before V1.12. No new application permission or release exception is introduced.

## V1.12 · ADR-11 release packaging · 29 December 2026

**Decision.** The owner chose Stubby as the extension name. Keep the existing "my watchlist" query, 35mm Cinema interface and three view roles. Chrome tracks the beta as 0.3.0, above the 0.2.0 development build. Use a runtime-only ZIP, a separate source archive and a generator for separate diagnostic copies. The same domain, worker, repository, manifest permissions and Google scripts continue to run. The visible disclosure and static policy use local resources.

**Reason.** Copying the repository into a release would ship test fixtures, internal notes and developer material. An explicit file list makes release contents reviewable. The [builder](../tools/release.py) fixes ZIP ordering, metadata and timestamps, reopens the archive and checks the files against the source and [record](../release/evidence/before-vault.json). The documentation checker now compares against the V1.12 record. The beta test checks the original V1.12 record against the archived V1.10 baseline carried through V1.11, limits the PR #1 changes to the three reviewed UI scripts and checks every current runtime file against its recorded fingerprint.

**Trade-off.** Every new resource needs an explicit packaging review. A fingerprint establishes byte equality against a trusted record. It cannot validate actual Chrome behavior. The clean build still requires a separate trial because the guided kit contains an options page and instrumentation. Keep old records unchanged and capture a new receipt whenever the build changes.

**ADR-06 and ADR-07 follow-up.** The Google view is page-visible. The popup and dashboard disclose that boundary. The product currently inspects matching queries before a user necessarily opens either page. Local records contain readable metadata. Review consent and storage protection against current rules before any store submission. No permission expansion, storage migration, policy waiver or public release has been approved. Keep the [release record](../release/SIGNOFF.md) open.

### PR #1 · Status and Undo under ADR-04 and ADR-07

A status command can succeed with no write when storage already holds the requested value. If the initiating view still has a different status, it requests a fresh snapshot. Existing read counters discard superseded responses. The worker still serializes commands and avoids redundant writes.

A delayed Undo moves keyboard focus to Dismiss only if Undo retains focus or disabling it sent focus to the document body and focus stayed there. Check the control's own root so the same behavior applies inside the Google shadow tree. See the [retest procedure](../release/SIGNOFF.md#pr-1-retest).

### V1.12 · Recovering from missed updates under ADR-04, ADR-05 and ADR-07

**Problem.** A successful write, its change notification and the next list read can finish independently. The last displayed record may predate a successful write. A comparison with that record can discard a deliberate reversal.

**Decision.** Send each accepted status change through the existing worker. The service reads the current record and skips a redundant write. A fresh LIST creates new row data. If the view still holds the same object or the returned status differs from the selection, read again. When a later write fails after a failed refresh, try to recover the saved value before reporting the failure. The Google view continues to reject untrusted changes.

Check the full collection after Remove. The shared Undo control receives callbacks for reading the current snapshot and refreshing that view. It reconciles an acknowledged restore even after dismissal. On a re-add conflict, read the retained copy from storage. A failed list read leaves Retry available.

**Trade-off.** A command may need another read when a notification is missing or still in flight. A completed matching refresh can be reused. The worker still combines overlapping list reads and the views still reject outdated replies. There is no polling for storage changes, permission expansion or change to the data model. The initiating view can recover independently. A different tab that misses a notification still needs a later refresh.

See the [recovery tests](../tests/sync-recovery.test.cjs) and [release record](../release/SIGNOFF.md).

### ADR-03 · Year choice during same-title navigation · 30 December 2026

**Problem.** After a change from Dune 2021 to Dune, the 2021 panel still matches the new search. A second DOM read, a new copy of the same nodes or a fixed wait can all return that old edition.

**Decision.** The detector distinguishes an explicit year qualifier from a number in the title. The page controller retains only the preceding accepted panel text and its qualified key as navigation evidence. Keep that key while the same edition matches a broader query. Invalid intermediate panels cannot reset it. Reconciliation owns this snapshot. Clicks read it without changing it. Only the active control holds a pending year choice.

For an unsaved match in that state, ask whether to use the displayed year. Choosing it only reveals the year-specific Add action. On the next activation recheck the submitted query, key, live fields and attachment. A matching different edition gets its own control. A mismatched explicit year still suppresses the action. The choice and qualifier stay out of messages and storage.

**Trade-off.** An unchanged result can require one extra action. People can still save that edition without reloading. A fresh document has no preceding panel to compare. No additional timer, permission or network request is needed. See [navigation tests](../tests/edition-navigation.test.cjs) and [installed checks](../release/SIGNOFF.md).

### ADR-05 and ADR-07 · Rapid status changes and keyboard control · 30 December 2026

A disabled Google selector can lose keyboard focus after the first arrow press. The embedded list now keeps the selector enabled and marks it busy. Only Remove waits for that row to settle. The existing worker still serializes commands. Each request has its own identity, so an early reply cannot replace a newer pending choice. A failed final change triggers a read to recover any earlier successful write. A failed read leaves the existing retry notice. The popup and dashboard retain their existing write locks.

This keeps each trusted selection in order at the cost of possible intermediate writes. A debounce could lose the last change when a tab closes. Reusing the existing queue avoids a second ordering mechanism. No schema, permission or server change is needed.

The two Google views use static shadow styles and a light or dark attribute. At mount, a simple brightness estimate uses the opaque background of the body or root. Unknown and transparent backgrounds follow the OS. An in-place theme change on an opaque page may need a refresh. Static styles preserve the offline lab’s stylesheet check. See the [UI tests](../tests/ui-polish.test.cjs).

### ADR-03 · Numbered films and missing release years · 30 December 2026

**Evidence.** A search for dune 3 produced a heading ending in Part Three. A separate matching movie heading had only the word Movie below it. Full-title comparison rejected the first case, and automatic parsing correctly lacked an identity for the second.

**Decision.** Generate comparison variants only for a terminal numbered Part on a complete movie panel. Require the correct installment and allow the base name by itself only for the first part. Use the original panel heading for storage. This avoids general prefix matching and movie-specific exceptions.

For an exact title with only a Movie or Film label, offer an empty year input. A user-supplied year completes the existing manual movie command. Never extract the year from a generated summary, trailer, query or current date. Read the live panel again on activation and reject a changed panel. Keep the draft in the active control only.

**Trade-off.** The user must check the year before saving. Repeating a valid save with the same title, type and year preserves the record and its status. Older records under different title text keep their existing IDs. See the [panel tests](../tests/panel-variants.test.cjs).

## ADR-13 · Local access and persistent Google consent

**30 December 2026 · Candidate 0.4.2.** Preserve one readable record per title. An obligatory unlock interrupted the quick-save flow and introduced a lost-passphrase recovery problem. Users of the experimental vault must authorize a one-time conversion to readable storage. V1 offers no protection against someone with access to the Chrome profile.

Enable Google Search only on explicit opt-in and remember the choice locally. A new grant identifier rejects stale actions after revocation and re-enabling. The worker separately checks the sender and allowed operation. This preference does not remove Chrome site permissions. Revisit account authentication in V3.4. See [risks and tests](V1.13.md).
