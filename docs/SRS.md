# Watchlist · Software Requirements Specification

**V1.13 update.** The [consent and storage design](V1.13.md) and the amendment below supersede earlier automatic Google activation and readable persistence descriptions. The domain model stays unchanged.

**Baseline 1.0 · 21 December 2026 · Current work V1.13 · Amendment C · 30 December 2026 · Owner Abhishek Sohal**

[Requirements](SRS.md) · [Traceability and tests](RTM.md) · [Architecture decisions](ADR.md) · [Current build](../README.md) · [Documentation review](REVIEW.md) · [Beta release](../release/SIGNOFF.md)

## 1. Product and scope

A desktop Chrome user should be able to save a movie or TV show while searching Google, type `my watchlist` to see saved titles and manage them without finding a separate collection. The extension also provides a toolbar popup and a local dashboard. The owner intends to publish it and learn from real users.

**Current boundary.** V1.1 refactor complete. V1.2 confirmed by the developer. The developer confirmed the V1.3 live checklist on 25 December 2026. The developer confirmed the installed V1.4 checklist after the DET-01 fix. The developer confirmed the V1.5 Google interface checklist on 27 December 2026. The developer confirmed the V1.6 live checklist. The developer reported that V1.7 worked and shared installed views. V1.8 addresses privacy, security and failures. The developer reported V1.8 working. The developer reported the amendment B popup working. The developer reported the DET-02 correction working. V1.9 has Chrome lab measurements and the developer reports completing the live checklist. V1.10 passed its automated regression checks. The installed reports remain unverified here. V1.11 documents the same application, its boundaries and the evidence still needed for release. V1.12 prepares the Stubby 0.3.0 candidate. Public release remains on hold. V1 needs no account, developer backend, external catalogue or AI. It must still provide useful access to a saved list when detection fails. Chrome desktop is the supported target. The reference Google integration is the existing `https://www.google.com/search*` match and English metadata. Additional hosts, languages and browsers require separate tests and a scope decision.

**How to read this baseline.** The original decisions, later four-version master roadmap and working PoC define scope. The 37 FR entries below reconstruct the five original groups. Their individual wording and sequence are normalized for this baseline, not a verbatim transcript. The 15 NFRs retain the agreed quality goals. ADD items make later MVP commitments explicit. Acceptance tests and operational details labeled proposed are project recommendations. These documents do not certify implementation.

## 2. Milestones and boundaries

Idea discussion, requirement analysis and technical feasibility preceded the four releases. The eight PoCs covered injection, query extraction, movie/TV detection, local CRUD, embedded list, popup/dashboard, local updates and dynamic DOM recovery. The developer reported the PoC working. See the RTM for V1.1 evidence and NAV-01.

| Release | Outcome | Explicit boundary |
|---|---|---|
| V1 | A useful, reliable, public local watchlist | Basic search and filters, local dashboard and manual fallback. No provider dependency. |
| V2 | Richer entertainment information | Catalogue metadata, advanced filters, file portability. Google collection import is a feasibility study. |
| V3 | Multi-device full-stack product | Accounts, server persistence and standalone web dashboard. Existing local users need a migration path. |
| V4 | Evaluated, consent-based AI features | Recommendations and assistant functions. Keep basic list operations usable if AI is unavailable. |

The earlier label “MVP Stage 2.1” maps to **V1.1** only. Under this numbering **V2.1** always means provider evaluation. PoC manifest version 0.2.0 and these roadmap IDs serve different purposes. Previous six-phase sketches and time estimates do not override this release order.

## 3. Actors and user flows

- **Local viewer** owns the current Chrome profile's list. No sign-in for V1. The same user may have several Google tabs and dashboard windows open.
- **Future account holder** may opt into cloud synchronization in V3 and separately authorize personalized processing in V4.
- **External dependencies** include the Google result layout and Chrome storage in V1, then a catalogue provider in V2. The extension has no control over Google layout changes.

| Use case | Trigger and successful outcome | Exception or recovery |
|---|---|---|
| UC-01 Save | Open a supported result, activate Add once, persist the detected title, then show confirmation. | Missing or ambiguous metadata offers manual entry. A duplicate preserves existing progress. A failed write remains retryable. |
| UC-02 Retrieve | Search the exact phrase, open the popup or follow Open Dashboard. Counts agree for the full collection. | A read error must look different from an empty list. Offline users can open extension pages. |
| UC-03 Manage | Change status, search and combine filters, then sort without modifying records. | Invalid updates are rejected and previous values retained. An empty filtered result offers reset. |
| UC-04 Remove | Cancel or confirm removal. Confirmed removal updates counts. Undo restores the original when safe. | If a newer record exists, preserve it and report the conflict. |
| UC-05 Recover | Navigate to a different search or wait for delayed results. Only the current result receives an action. | A broken selector must leave native results and extension management usable. |

## 4. Requirements catalogue

Delivery stage is the primary implementation checkpoint. Cross-cutting tests continue through V1.10 and release review. V2/V3 rows in the FR-05 group are deferred and do not gate V1.

### Google detection

| ID | Required outcome | Stage |
|---|---|---|
| FR-01.1 | Recognize a movie result with usable metadata | V1.4 |
| FR-01.2 | Recognize a TV result with season information | V1.4 |
| FR-01.3 | Use the displayed title instead of the raw search query | V1.4 |
| FR-01.4 | Extract a valid release year without a certification prefix | V1.4 |
| FR-01.5 | Distinguish film duration from TV season count | V1.4 |
| FR-01.6 | Ignore unrelated searches and missing panels | V1.4 |
| FR-01.7 | Handle ambiguous or incomplete matches conservatively | V1.4 |

### Saving and feedback

| ID | Required outcome | Stage |
|---|---|---|
| FR-02.1 | Show one action beside a recognized title | V1.5 |
| FR-02.2 | Persist the selected title on explicit activation | V1.3 |
| FR-02.3 | Confirm a successful save without blocking the page | V1.5 |
| FR-02.4 | Prevent duplicate titles under the agreed identity rule | V1.2 |
| FR-02.5 | Display the existing saved state on a repeat search | V1.5 |
| FR-02.6 | Reflect removal in the matching search action | V1.5 |
| FR-02.7 | Restore the correct action after reload or navigation | V1.5 |

### Access and synchronization

| ID | Required outcome | Stage |
|---|---|---|
| FR-03.1 | Recognize the exact my watchlist query ignoring case and outer spaces | V1.4 |
| FR-03.2 | Show saved titles within Google results without replacing native results | V1.5 |
| FR-03.3 | Show up to three newest saves and the full readable count in the toolbar popup | V1.6 |
| FR-03.4 | Open a dedicated local dashboard from the popup | V1.6 |
| FR-03.5 | Synchronize open interfaces after local writes | V1.3 |
| FR-03.6 | Show a useful empty state in every view | V1.6 |

### Managing the list

| ID | Required outcome | Stage |
|---|---|---|
| FR-04.1 | Display title, year, type, available details and status | V1.6 |
| FR-04.2 | Allow a title to return to Plan to Watch | V1.7 |
| FR-04.3 | Allow a title to be marked Watching | V1.7 |
| FR-04.4 | Allow a title to be marked Watched | V1.7 |
| FR-04.5 | Support deliberate removal and cancellation | V1.7 |
| FR-04.6 | Search saved titles locally | V1.7 |
| FR-04.7 | Filter by watch status | V1.7 |
| FR-04.8 | Filter by movie or TV type | V1.7 |
| FR-04.9 | Sort by date added, title and release year | V1.7 |
| FR-04.10 | Undo an accidental removal | V1.7 |

### Persistence and portability

| ID | Required outcome | Stage |
|---|---|---|
| FR-05.1 | Keep records local to the Chrome profile | V1.3 |
| FR-05.2 | Retain data through ordinary browser restarts | V1.3 |
| FR-05.3 | Preserve valid records across updates and schema changes | V1.3 |
| FR-05.4 | Permit offline access to locally saved titles | V1.3 |
| FR-05.5 | Handle storage read and write failures explicitly | V1.8 |
| FR-05.6 | Support explicit export and validated file import | V2.9 |
| FR-05.7 | Support optional account-based multi-device synchronization | V3.6 |

### Quality requirements

| ID | Required outcome | Stage |
|---|---|---|
| NFR-01 | Render the local list within 500 ms under defined normal conditions | V1.9 |
| NFR-02 | Avoid perceptible slowdown of Google Search | V1.9 |
| NFR-03 | Repeated clicks must not create duplicate records | V1.3 |
| NFR-04 | Preserve saved data after a restart | V1.3 |
| NFR-05 | Never execute untrusted input as code | V1.8 |
| NFR-06 | Do not collect unrelated search history | V1.8 |
| NFR-07 | Request only capabilities needed for the feature | V1.8 |
| NFR-08 | Allow one-click saving of a detected title | V1.5 |
| NFR-09 | Separate detection, persistence and rendering | V1.1 |
| NFR-10 | Support current stable desktop Chrome | V1.10 |
| NFR-11 | Allow future replacement of local persistence | V1.3 |
| NFR-12 | Handle at least 1,000 local titles | V1.9 |
| NFR-13 | Support keyboard navigation and readable contrast | V1.6 |
| NFR-14 | Make business rules independently testable | V1.2 |
| NFR-15 | Contain failures when Google changes its layout | V1.4 |

### MVP additions

| ID | Required outcome | Stage |
|---|---|---|
| ADD-01 | Offer manual entry when automatic detection fails | V1.7 |
| ADD-02 | Restore injected UI after delayed rendering or removal | V1.5 |
| ADD-03 | Offer quick status updates from the popup | V1.6 |
| ADD-04 | Support light and dark layouts plus loading and recovery states | V1.6 |
| ADD-05 | Show a collapsible dashboard flipboard with manual selection and local random picks | V1.7 |
| ADD-06 | Show the three newest saved titles on Google and let the viewer expand all of them in place | V1.7 |
| ADD-07 | Apply the agreed 35mm Cinema design across the three views, with local assets and readable light and dark themes | V1.7 |

## 5. Data and business rules

V1.2 contract implemented with existing keys. Year validation is four-digit integer format only. Timestamps must round-trip through JavaScript toISOString().

| Field | Semantics and validation |
|---|---|
| id | Stable local identifier. Existing rule is type, year and normalized title joined with colons. Storage key adds the `media:` prefix. |
| title | Nonempty display text. For identity, trim, lowercase and collapse whitespace. Preserve original display casing. |
| type, year | `movie` or `tv` and a valid numeric release year. Require both in the initial manual form. Never silently invent a year. |
| duration, seasons | Optional runtime display text for movies or positive season count for TV. Missing values must not prevent manual save. |
| status | Exactly `plan_to_watch`, `watching` or `watched`. Default to `plan_to_watch`. |
| dateAdded, updatedAt | ISO timestamps. Keep original addition time. Change updatedAt on successful edits. |
| watchedAt | Nullable ISO timestamp. Set on entering watched and clear on leaving. Preserve unknown legacy completion dates as null. |
| schemaVersion | Integer 1. Read unversioned PoC records as legacy. Reject destructive downgrades. |

**Example legacy key** `media:movie:2014:interstellar`. A movie and a TV show with the same title and year have different keys. Two distinct movies with identical normalized title and year can collide. Tell the user when the local identity is already present and avoid overwriting it. Resolve identity limits in V2.3.

All three statuses can transition to either other status. Repeating the current status should leave timestamps alone. A repeated add preserves dates and status. Updating a missing record must not recreate it. Totals must equal the sum of the three statuses for all valid items. Popup previews and filters change visible rows only. Default order is newest first, breaking ties by ID.

**Migration safety.** Test on disposable data. Keep valid fields and unrelated keys. Isolate malformed rows and report them. A failed migration must leave a recoverable original. Running migration twice must produce the same logical records. Offline access covers installed extension pages and their local data, not fetching new Google results. Local storage is not a backup. Do not promise recovery after uninstall, profile deletion or device loss.

## 6. Delivery sequence

The following is the complete working roadmap. The exit checks specify what to demonstrate, not completed work. A provider or framework choice remains provisional wherever the ADR register says proposed or deferred.

### V1 · Core Watchlist MVP

| Stage | Work | Exit check |
|---|---|---|
| V1.1 | Architecture and restructuring | Split the Google scripts, update manifest order and run the unchanged PoC flows. |
| V1.2 | Data model and business rules | Specify identity, validation, allowed transitions and legacy defaults. Test rules independently. |
| V1.3 | Storage and repository | Separate service from persistence, test migration, restarts, concurrent writes and failures. |
| V1.4 | Reliable detection | Exercise movies, TV, unrelated searches, ambiguity and missing layouts with fixtures. |
| V1.5 | Google interface | Position the action near the title. Verify feedback, restoration, embedded list and navigation. |
| V1.6 | Popup and dashboard | Test both themes, keyboard access, quick actions, states and dashboard navigation. |
| V1.7 | Management | Demonstrate manual entry, combined search and filters, three sorts, removal, undo, dashboard flipboard and inline expansion in both themes. |
| V1.8 | Privacy, security and failures | Audit permissions, logging, safe rendering, corrupt data and failed writes. |
| V1.9 | Performance | Record local timing, page overhead and the 1,000-title stress run. |
| V1.10 | Tests and regression | Run unit, integration and browser tests against a release candidate. Store reports and failures. |
| V1.11 | Documentation | Review README, installation, HLD, LLD, data model, decisions, limitations and RTM evidence. |
| V1.12 | Beta and release | Review branding, icons, screenshots, privacy disclosures and current store rules. Test clean install, triage feedback, tag and submit. Track publication separately. |

### V2 · Entertainment Information

| Stage | Work | Exit check |
|---|---|---|
| V2.1 | Provider evaluation | Compare TMDB and alternatives on coverage, use terms, attribution, cost and credential handling. Record selection. |
| V2.2 | TMDB integration | If selected, map movie and TV responses to a common schema and test unavailable-provider fallback. |
| V2.3 | Stable matching | Match type, title and year. Resolve ambiguity with the user. Preserve legacy saves during ID linking. |
| V2.4 | Posters and backdrops | Check image fallback, attribution and offline presentation. |
| V2.5 | Details and ratings | Show sourced ratings, genres, runtime, synopsis and cast where available. Distinguish missing values from zero. |
| V2.6 | India streaming availability | Show India-specific results, source and freshness. Distinguish no data from no known providers. |
| V2.7 | Hybrid title details | Preview a selected movie or TV show in a dashboard side panel. View Full Details opens a dedicated page for that same title. Verify status consistency and return navigation. |
| V2.8 | Advanced filtering | Verify rating, genre and streaming filters on mixed and incomplete records. |
| V2.9 | File import and export | Test versioned round-trip, validation, preview, deduplication and cancellation. |
| V2.10 | Google import feasibility | Document permitted access or export options. A justified no-go satisfies the investigation. |
| V2.11 | API resilience | Test cache freshness, explicit refresh, timeouts, limited retries and provider outages. |
| V2.12 | Release | Verify provider obligations, migration and V1 regressions. Record release outcome. |

### V3 · Full-Stack Application

| Stage | Work | Exit check |
|---|---|---|
| V3.1 | Backend and API design | Agree resource ownership, error contracts, write idempotency and API versioning. |
| V3.2 | Backend setup | Run a local API and a health check. FastAPI is the proposed starting point. |
| V3.3 | Database modelling | Test migrations, uniqueness per owner, constraints and query plans. PostgreSQL is proposed. |
| V3.4 | Authentication and authorization | Verify sign-in, sign-out and denied cross-account access using two users. |
| V3.5 | Watchlist APIs | Verify authorized CRUD with validation, retries and stable responses. |
| V3.6 | Cloud synchronization | Opt in and reconcile a local list with a second device without duplicating entries. |
| V3.7 | Offline conflict handling | Specify and test concurrent edits, deletions, retry and reconnect ordering. |
| V3.8 | Standalone web dashboard | Manage a signed-in list from a browser without the extension installed. |
| V3.9 | Season and episode progress | Persist episode progress across sessions and devices. |
| V3.10 | Notifications | Verify reminders respect user opt-in and disable controls. |
| V3.11 | Personal analytics | Check aggregates against fixtures and explain data use. |
| V3.12 | Rate limiting and caching | Measure traffic, set limits, test throttling and cache isolation. Justify any Redis dependency. |
| V3.13 | Docker and CI/CD | Build reproducibly and demonstrate automated tests and rollback. |
| V3.14 | Deployment and monitoring | Exercise health checks, alerts, log redaction and backup restore. |
| V3.15 | Load testing and release | Publish measured results with workload, failure rates and bottlenecks. |

### V4 · AI Integration

| Stage | Work | Exit check |
|---|---|---|
| V4.1 | Consent and data strategy | Define opt-in, minimization, retention, withdrawal and deletion before using viewing history. |
| V4.2 | Preference model | Define signals and handle new users with no history. |
| V4.3 | Content-based baseline | Measure recommendations on a fixed evaluation set before adding models. |
| V4.4 | Embeddings | Check retrieval quality, index refresh and user data isolation. |
| V4.5 | Semantic search | Evaluate relevant results for paraphrased requests against lexical search. |
| V4.6 | Personalization | Compare ranked results with baseline and exclude ineligible titles. |
| V4.7 | Natural-language filters | Validate structured filters against the schema and compare returned IDs with known answers. |
| V4.8 | Mood recommendations | Test optional mood input and explanations with no invented availability. |
| V4.9 | Assistant | Ground responses in authorized watchlist data and handle missing data explicitly. |
| V4.10 | Tool calling | Validate arguments, authorize every action and confirm destructive changes. |
| V4.11 | Evaluation | Record ranking quality, filter accuracy, unsupported claims, failures and comparison with baseline. |
| V4.12 | Guardrails and release readiness | Test malicious metadata, privacy, latency, cost and fallback. Ship only with a reviewed evaluation report. |

## 7. Change control and release policy

The SRS owns product scope, the RTM owns implementation and evidence, and the ADR log owns architectural rationale. To change scope, record the old and proposed stage, reason, impacted IDs, trade-offs, approval and date. Preserve existing IDs. Append new ones and mark retired IDs as superseded. Update all three documents together where affected. Move a feature across versions only after an explicit product decision.

**V1 release readiness** requires the V1 rows and release checks in the RTM to pass or carry an explicitly approved exception with impact and follow-up. No unresolved data loss, privacy leak or blocking save/retrieve failure is acceptable. Submission and actual store publication are separate milestones. Call a later feature shipped only after its own exit check and regression run.

**Open choices** include supported metadata languages beyond English, additional Google domains and formal benchmarking thresholds beyond the original targets. The owner selected **Stubby** as the product name. Resolve before the affected stage closes. Provider choice, cloud conflict policy and AI success thresholds belong to later versions.

## Revision history

| Baseline | Date | Change |
|---|---|---|
| 1.0 | 2026-12-21 | Consolidated four versions, current V1.1 scope and traceable requirements. |
| 1.0 | 2026-12-25 | V1.3 live confirmation and V1.4 detection checkpoint. No planned stage or requirement moved. |
| 1.0 | 2026-12-25 | Recorded V1.4 live confirmation and clarified V1.5 acceptance. The stage plan and requirement IDs are unchanged. |
| 1.0 | 2026-12-27 | Recorded V1.5 live confirmation and V1.6 page acceptance examples. No roadmap changes. |
| 1.0 + amendment A | 2026-12-28 | V1.6 confirmed. Add ADD-05 through ADD-07 to V1.7 and clarify FR-04.10. Existing roadmap stages keep their order. |
| 1.0 + amendment A | 2026-12-28 | Clarified the four existing V1.8 requirements under ADR-06. No requirement, stage or release moved. |
| 1.0 + amendment B | 2026-12-28 | Revise the popup preview in FR-03.3 and the example in ADD-06. Clarify the V2.7 design. Keep the release order and IDs. |
| 1.0 + amendment B | 2026-12-28 | DET-02 clarifies qualified Google searches under the existing detection requirements. No new stage or schema change. |
| 1.0 + amendment B | 2026-12-28 | V1.9 applies the existing performance protocols and records the verification boundary. No change to product scope. |
| 1.0 + amendment B | 2026-12-28 | V1.9 lab evidence recorded. V1.10 links regression tests and installed checks without moving any requirement. |
| 1.0 + amendment B | 2026-12-29 | V1.11 adds current guides and checks their examples. Existing IDs and release boundaries remain unchanged. |
| 1.0 + amendment B | 2026-12-29 | V1.12 uses the chosen Stubby name, keeps the search phrase and separates candidate evidence from public release. |

## V1.3 implementation checkpoint

Existing keys and schema are retained. All normal CRUD flows now use worker messaging and a FIFO queue; the repository exclusively handles persistent I/O. A legacy read projects the model without a bulk migration. Actual status edits persist the normalized entry. No account or network backend. See ADR-04 and ADR-05 for operational limitations.

## V1.4 implementation checkpoint · 25 December 2026

**DET-01 acceptance example.** With one matching Google result, the observed nested header and U+2027 separators must yield one candidate for both Interstellar and Breaking Bad. A conflicting result must still yield no save action. This clarifies the existing FR-01.1, FR-01.2 and NFR-15 checks without changing the roadmap.

**DET-02 acceptance example · FR-01.2, FR-01.3, FR-01.6, FR-01.7.** With a single valid TV header for The Bear (2022), both `the bear` and `bear series` must identify the same saved title. A query may omit a leading English “The” only if the rest of the title matches in full and the search includes a compatible type, the correct year, or both. Reject mismatched qualifiers, partial titles and ambiguous panels. The bare word `bear` alone does not identify The Bear.

**FR-01.1–FR-01.7, FR-03.1 and NFR-15.** The submitted query selects the embedded watchlist only for the exact phrase after trimming outer whitespace and folding case. Otherwise detection requires a single coherent title and subtitle pair, a year, a media signal and agreement with the search. When the result is uncertain, omit the Add action. Existing saved titles remain accessible. An explicit click must recheck the live result before issuing a save.

The implementation targets the reference English metadata formats. A film has a whole runtime plus a recognized genre, film label or certificate. A series has a positive season count. A present category must agree with the detected type. Declining unsupported variants is a deliberate trade-off. The implementation details and limitations are in ADR-03. These detection rules do not narrow the domain model for future manual entry.

The V1.3 worker, storage schema and permissions are unchanged. V1.5 owns presentation, V1.7 owns manual entry and V2 owns provider-backed identity. See [the stage guide](history/V1.4-README.md) for live checks.


## V1.5 implementation checkpoint · 25 December 2026

The developer confirmed the V1.4 correction and requested the existing Google interface milestone. Use [the V1.5 guide](history/V1.5-README.md) for the current checklist.

| Requirement | Acceptance example |
|---|---|
| FR-02.1, ADD-02 | A recognized panel receives one action near its title. If the row would clip the title or action, place it beneath the metadata. Resizing, late metadata and a rebuilt header must leave a single working action. The search box and native controls remain usable. |
| FR-02.3, NFR-08 | One activation saves. Pending work prevents repeat clicks. Show success only after a confirmed save or verified existing record. Failures offer a retry without blocking Google or claiming success. |
| FR-02.5, FR-02.6 | A returning viewer sees the saved state without being invited to add a duplicate. Removing that title in the dashboard restores Add in matching open tabs. |
| FR-02.7 | Switching results, using Back or Forward, or restoring a cached page cannot save an obsolete result or let its late reply overwrite the current action. |
| FR-03.2 | An exact watchlist search renders one list alongside usable native results. Two valid records appear once each. Keep totals, watched toggles and confirmation before removal. Distinguish a failed read from a genuinely empty collection. |

The V1.4 matching rules, local records, worker and existing permissions are unchanged. Popup and dashboard work remains in V1.6. Search, filters, sorting controls, manual entry and undo remain in V1.7. No external requests are added.

## V1.6 implementation checkpoint · 27 December 2026

The developer reported all requested V1.5 checks passed. V1.6 uses the same Google integration and local data model. The seven existing acceptance items are listed below.

| Requirement | V1.6 acceptance example |
|---|---|
| FR-03.3 | The original five-title limit was superseded by amendment B. With six titles the preview now shows 3 of 6 and a full total. Changing a status preserves the addition date and position. |
| FR-03.4 | Activating Open Dashboard opens the full collection. A second activation during the pending request must not create an extra tab. If opening fails, keep the popup usable. |
| FR-03.6 | An empty list and a last-item removal show zero counts and guidance to save a movie or series from Google. Existing Google guidance stays available. |
| FR-04.1 | Each title displays its year, type, status and available runtime or season count. Missing optional data leaves no placeholder text. |
| NFR-13 | Provide labelled native controls, visible focus and readable text. Keep focus on the same title during a refresh or a nearby row after removal. On last removal move focus to the page heading. |
| ADD-03 | All three statuses are available in the popup. An edit updates the same saved record. The dashboard, Google list and a reopened popup agree. Keep removal on the dashboard and Google. |
| ADD-04 | Follow the light or dark preference. Loading and unavailable states must remain distinct from an empty list. Failed refreshes keep the previous list with a warning. Retry reads the current collection. |

See [the V1.6 guide](history/V1.6-README.md) for setup and verification. Management filters, search, selectable sort orders, manual entry and undo remain V1.7. No storage migration or additional permissions are part of this milestone.

## V1.7 implementation checkpoint · 28 December 2026

**Change A.** The owner chose the combined 35mm Cinema and Showtime direction and asked to proceed. ADD-05 through ADD-07 are new V1.7 criteria. They refine discovery and the look of the existing interfaces. The extra controls increase the work needed to test narrow displays, long titles and keyboard navigation. Real catalogue posters stay in V2.4. V1 uses text rows and does not generate artwork. No account, server, new data field or additional permission is required. Ratings, cloud features and personalized AI keep their original stages.

| Scope | Acceptance example |
|---|---|
| ADD-01 | Open the dashboard form directly or from the popup + button. Require title, four-digit release year and movie or TV type. A Google-saved duplicate keeps its original status, dates and metadata. Existing identity rules apply. After a new save, show all titles newest first and select the new title. |
| FR-04.2 to FR-04.4 | Choose any of the three statuses in any view. To watch means plan_to_watch. A real change updates the status and timestamps. A filtered-out row disappears from the view. Global counts stay accurate. |
| FR-04.5 and FR-04.10 | Both the dashboard and Google offer Cancel and Remove now. Only a successful removal creates an Undo opportunity. Preserve the latest record as it existed when removed. Refuse to overwrite a re-add, retain the option on a failed restore, and keep unrelated storage untouched. |
| FR-04.6 to FR-04.9 | Match a case-insensitive title substring with normalized spaces. Apply text, status and type together. Sort by added date descending, title A–Z, or release year descending. Break ties by ID. Clearing filters restores matching scope. Never save a search, selection or display order to storage. |
| ADD-05 | A title click or the arrows selects a visible entry, including a watched one. Pick for me randomly selects a visible To watch or Watching entry. Skip the current selection when another eligible title exists. Disable picking when all matches are watched. Hide the board with zero results. Keep full titles accessible and respect reduced motion. |
| ADD-06 | Under amendment B, the popup and Google initially show the same three newest saves. The unfiltered dashboard shows all six. Expansion reveals all six on Google and survives a status refresh. With three or fewer titles the expansion control is unnecessary. Keep normal search results. |
| ADD-07, NFR-13 | Use a warm neutral background, serif headings, vermilion actions, text labels on compact status controls and a clear keyboard focus indicator. Keep the dark mechanical board on the dashboard in either theme. Test both themes, zoom and keyboard use on installed Chrome. |

**Undo lifetime chosen for this build.** One in-memory opportunity per dashboard or embedded Google view. It lasts until used, dismissed, replaced by another successful removal in that view, or the view is destroyed. Reloading, leaving or rebuilding the injected panel can end the opportunity. A worker restart alone does not discard a snapshot held by an open page. This avoids a persistent history of deleted items. Verify the behavior against the [V1.7 guide](history/V1.7-README.md) before closing the stage.

## V1.8 implementation checkpoint · 28 December 2026

The four existing requirements govern this stage. The 35mm Cinema design, local keys, schema version, detector rules for title metadata and later release plan remain in place.

| ID | Acceptance behavior |
|---|---|
| FR-05.5 | Treat zero saved records, an incomplete collection and a failed read separately. Show readable records and the number skipped. If every record is unreadable, show a warning and a way to check again. Preserve the last successful list on a refresh failure. Never clear the store to recover. Keep failed edits retryable. Never show confirmed success solely from a click. |
| NFR-05 | Treat titles, metadata and manual input as text across the popup, dashboard, board, confirmation and Google panel. Validate internal messages before dispatch. Restrict extension pages and the worker to bundled code. |
| NFR-06 | Use the submitted query in memory to route the current search. No search history, request logging, telemetry or external watchlist service. Ignore unrelated searches and stop listening for storage changes when no Google view is active. Explain that the host page can inspect titles rendered in search results. |
| NFR-07 | Retain the storage permission and the single HTTPS Google Search content-script match. Restrict the active view to the exact /search path. Use a fixed local dashboard URL and allow only required worker actions per source. |

**Recovery choices.** An unreadable record could be a future format. Leave it at its original key, exclude it from valid totals and give a count without printing record data. A quota rejection preserves the user's form or last confirmed status. An unavailable reply means the outcome may be uncertain. Recheck the Google save state or reload the affected view before retrying. No persistent recovery log or automatic migration was added.

See the [V1.8 walkthrough and live checks](history/V1.8-README.md). The RTM distinguishes the simulated evidence from the installed Chrome checks.

## Amendment B · Popup and dashboard roles · 28 December 2026

The owner proposed three recent saves in the popup and selected the hybrid detail view. These decisions affect two different delivery dates. The requirements and roadmap stages retain their original IDs.

### Included in this V1.8 package

- **FR-03.3 and ADD-03.** Show zero to three movies and TV shows combined. Use descending date added, then ID. Count every readable title. With four valid entries, display four in the total and three rows with a 3 of 4 caption. Keep the quick status controls, + shortcut and Open Dashboard. This build removes the popup filter tabs so Recently added has one meaning.
- **ADD-06.** Searching for `my watchlist` still offers inline expansion when there are more than three entries. Status, removal and Undo work there. The unfiltered dashboard still shows all entries with search, filters, sorting, manual add and the mechanical flipboard.
- **FR-05.5.** Count only readable entries when some are unavailable. Show a separate warning with the skipped count. If none are readable, show an unavailable count and a recovery action. Preserve the established empty state when no entries exist.

### Planned for V2.7

Open a quick preview alongside the dashboard list. A user can compare titles without losing their position. **View Full Details** opens a dedicated extension page for the same movie or TV show. Both views use one saved status. Returning to the list should restore the active search, filters, sort, scroll position and keyboard focus where the entry is still present.

Use the real poster, synopsis, sourced ratings, cast and India availability where provided by V2.4 through V2.6. The exact provider and rights remain open. IMDb data and review text require separate confirmation before inclusion. Keep the saved title usable if catalogue data is missing. The independent web dashboard stays in V3.8.


## V1.9 verification boundary · 28 December 2026

Apply the [RTM protocols](RTM.md#performance-and-resilience-protocol) separately. A normal dashboard load uses 100 mixed local titles and uses the proposed p95 of 20 repeat measurements with a separate first run. NFR-01 requires evidence of a usable paint in Chrome. For NFR-02 compare the same searches with the extension enabled and disabled and check whether typing or idle work changes. NFR-12 covers correct handling and usability at 1,000 titles, with checks at 100 and 500 as well.

The three-title popup, expandable Google list, dashboard, manual entry, existing identity rules and storage format continue unchanged. Only disposable test fixtures may populate the offline test build. The regular extension adds no test data or telemetry. See [recorded results](performance/RESULTS.md).


## V1.10 · Candidate acceptance

V1.10 preserves V1.9 behavior. Every one of the 57 V1 requirements needs a test association on the candidate. T-036 and T-037 stay in V2.9 and V3.6. [The automated matrix](regression/run/matrix.md) documents the scope of repeatable checks. Each linked check may cover only part of a requirement. The [RTM](RTM.md) governs overall acceptance.

For T-031, T-032, T-041 and T-047, record the desktop OS and stable Chrome build, an empty installation in a second profile, an upgrade at the same unpacked path and a full browser restart. Compare a mixed collection of 20 records by exact key and value. Check progress and retrieval through the interfaces. Keep real Google search, OS themes, keyboard and visual review separate from fixture-based tests. A test involving a browser substitute never certifies actual Chrome behavior. Record failures with reproducible steps, impact and retest evidence.

## V1.11 · Documentation acceptance

A new reader can [install the development build](INSTALL.md), choose the appropriate surface and recover from an unsupported Google result. An engineer can trace [component ownership](HLD.md), [the save path and worker contract](LLD.md) and [the stored record](DATA-MODEL.md). [The review](REVIEW.md) lists remaining evidence, limitations, an owner and a follow-up for each open area. ADR-11 governs this milestone.

The current build still uses the existing local schema and permissions. The review command checks documentation against a disposable implementation of browser storage. It does not alter user records. The following stage is V1.12. Beta approval, store submission and publication each require their own evidence.

## V1.12 · Beta and release acceptance

The owner selected **Stubby**. In Chrome, the product name, toolbar tooltip, packaged icons and privacy links must identify the candidate. The in-page trigger stays **my watchlist**. The toolbar shows the three most recently added titles. Expanding the embedded list provides access to all entries. The dashboard retains the flipboard, manual entry and management tools. This stage adds no new catalogue, external calls, account or AI feature.

Test the clean ZIP and the same-path upgrade independently, including a full restart and a separate empty profile. Verify visible disclosures, keyboard access and both themes on the actual candidate. Record pilot feedback and retest failures. Resolve the privacy and store questions, prepare screenshots from the installed build and apply the release policy in section 7. Tag the reviewed commit only when approved. Preserve version, artifact fingerprint, submission receipt, store decision and live listing as separate facts in the [release record](../release/SIGNOFF.md).

### V1.12 recovery checks · 30 December 2026

FR-03.5, FR-04.2–04.5, FR-04.10 and ADD-04 apply even if a write succeeds and the next list read fails. Keep the last readable list and a visible Retry action. After recovery, an explicit status reversal must reach the worker even when it matches that older list. Check the saved status, visible selection, counts and reopened view together.

A confirmed Remove or Undo must update the initiating view even if the change notification never arrives. If a follow-up read fails, Retry must read the current list without repeating the write. Keep a newer re-add and honor the user's current keyboard focus. These examples clarify the existing requirements.

### V1.12 · Same-title navigation · 30 December 2026

FR-02.7 and FR-01.7 apply when the query changes before the result does. In a single document, if the user drops a matching year and Google still displays the previously qualified edition, the first activation may only choose the visible year. Saving requires a separate explicit Add for that year and a fresh check of the query and panel. If the result changes before Add, the old control must do nothing.

A matching new edition, an explicit matching year and a fresh ordinary title search keep one-click Add. A conflicting year gives no action. Check both orders of arrival, unchanged results, Back and the existing TV aliases. See [T-014](RTM.md) for evidence and outstanding live checks.

### V1.12 · UI acceptance clarifications · 30 December 2026

The existing requirements and four-version plan remain in effect.

- On an eligible search result, leave space beside the title and put Add below a crowded heading. Both Google controls follow a readable opaque page background when mounted, with the system preference as fallback. Verify narrow widths and mixed themes in Chrome.
- An empty collection offers Google and manual entry and explains the **my watchlist** shortcut. The popup identifies Stubby and keeps the three newest entries. A collapsed Google preview states how many readable entries are visible whenever more are available.
- Manual entry trims surrounding spaces before checking the existing four-digit year format (1000–9999). Editing clears the previous error. Escape on either removal confirmation button cancels without writing and returns focus to Remove.
- When Google receives two quick status selections, keep the selector usable while saving. Verify the last successful status after reopening the dashboard. A failed final write must show an error and recover the persisted value when the list is readable.
- The dashboard distinguishes an automatic display (**From your list**), a deliberate choice or manual addition (**Your selection**) and an eligible random choice (**Tonight’s pick**). Picking a title does not update progress.

See [UI verification](RTM.md#e-v112-verification) and the [installed checklist](../release/SIGNOFF.md#ui-retest).

### V1.12 · Google panel variants · 30 December 2026

- **FR-01.3, FR-01.7 and FR-02.7.** When a complete movie heading ends in Part and a positive number, allow the same number in digits with or without Part. Support the English forms one through ten. Only Part One allows the base title alone. Keep the full panel title for display and identity. Apply the existing checks for qualifiers, mismatched parts and delayed panel updates.
- **ADD-01 and FR-01.7.** A single matching title and a subtitle consisting only of Movie or Film can open manual year entry below the panel. Match the full normalized title with an optional movie or film qualifier. Start with a blank year. Validate the year as in the dashboard, recheck the live panel and require explicit activation before saving. Do not infer a year from other page text. Complete panels keep the standard flow. Hidden, conflicting or incomplete fields without this explicit label offer no action.

### V1.13 · Local privacy amendment · 30 December 2026

- **CONSENT-13** · Before setup or unlock, offer Cancel and an explicit local agreement. Require an independent opt-in per session before inspecting Google queries or panels. Keep local use available without Google. Lock hides open views and ends access.
- **STORE-13** · Encrypt local media identifiers and records. Require the correct passphrase after a full restart. Reject stale or unauthorized commands even if a prior control survives.
- **MIGRATE-13** · Confirm and verify the encrypted copy before removing readable media records. Preserve unrelated data. Stop on conflict or authentication failure. Explain loss of recovery and one-way conversion before use.

These supplement the existing V1 catalogue. The original 57 automated V1 mappings do not count these additional acceptance checks.
