# High-level design · One profile, three views

**V1.13 · 0.4.2.** See the [consent and upgrade guide](V1.13.md). Google integration starts off. Readable local records remain the default. This supersedes the experimental 0.4.0 design.

[Overview](../README.md) · [Code walkthrough](LLD.md) · [Record format](DATA-MODEL.md) · [Decision register](ADR.md)

**Design question** — How can a title saved on Google appear in an open dashboard while the toolbar popup is closed?

The three views share one local collection. The popup can disappear at any time. A Chrome extension service worker coordinates requests from whichever views are open. Chrome storage holds the records across worker activations. A newly opened view asks for a fresh snapshot.

## Component map

```mermaid
flowchart TD
    subgraph Google["Google results tab"]
        Panel["Search heading and submitted query"] --> Route["Content script"]
        Route --> Save["Title action"]
        Route --> Embedded["Embedded list"]
    end
    subgraph Pages["Extension pages"]
        Popup["Popup preview"] --> Controller["Shared page controller"]
        Dashboard["Dashboard"] --> Controller
    end
    Save --> Client["Message client in each view"]
    Embedded --> Client
    Controller --> Client
    Client -->|"Request"| Worker["Service worker and policy"]
    Worker --> Queue["Serial queue"]
    Queue --> Service["Watchlist service"]
    Service --> Rules["Media rules"]
    Service --> Repo["Chrome repository"]
    Repo --> Store[("Local records")]
    Store -.->|"Change notification"| Client
```

The diagram follows data operations. The client code runs separately in each view. Arrows omit replies and tab opening for clarity. A change notification tells each subscribed view to check its data. It never transfers another view's filters or selection.

| Boundary | Responsible for | State and lifetime |
|---|---|---|
| [Google integration](../content.js) | Match the query to a supported heading or display the saved list. Recheck on navigation. | Current action or list, page observer, subscription and last accepted heading text. Destroyed with the tab or view. |
| [Extension pages](../pages.js) | Present a short preview or manage the list. | Last good snapshot, active filters, focus and dashboard selection. Local to one open view. |
| [Worker](../background/service-worker.js) | Identify the caller, check the command and schedule work. | Queue and any shared pending read live for one worker activation. |
| [Business rules](../services/watchlist-service.js) | Validate existing records, protect progress and coordinate changes. | A service instance uses the supplied repository, media rules and clock. |
| [Repository](../repositories/chrome-watchlist-repository.js) | Read, write or delete individual keys and enumerate records. | `chrome.storage.local` persists data for this extension in this Chrome profile. |

## Same collection, different tasks

- **Google** recognizes a single supported result or the exact `my watchlist` query. Only one of the two views is mounted. The list initially displays up to three entries. Expanding reveals the rest.
- **Popup** lists the newest three valid entries. Its status edits use the worker. **Open Dashboard** and **+** open local extension tabs directly. The latter uses `dashboard.html#add`.
- **Dashboard** provides manual entry, search, sorting, filtering, progress, undo and the flipboard. It keeps the saved list separate from what matches the current controls.

For example, one dashboard can filter to Watching while another shows everything. When the popup marks a title Watched, the row leaves the first dashboard. It remains saved and appears in the second. The filter changes visibility only.

## Why use a worker?

A direct write from each view looks simpler. Imagine two views reading the same old list, adding different films, then writing back entire arrays. The later write could lose the earlier film. One key per title avoids that whole-list overwrite. The worker also queues the check and write together so a second add of the *same* ID sees the first addition.

| Decision | Benefit | Cost or limit |
|---|---|---|
| Local storage, ADR-02 | Popup and dashboard work offline without sign-in. | Device loss or uninstall can lose the list. V1 has no remote recovery. |
| Conservative matching, ADR-03 | Ambiguous results receive no button. | Some valid searches require the manual form. |
| Service and repository, ADR-04 | Test the same business behavior with disposable storage. | More interfaces to follow when debugging. |
| Single worker queue, ADR-05 | A predictable order for commands during one activation. | A slow operation delays later work. The queue has no durable transaction log or cross-device lock. |
| Open shadow roots and scoped commands, ADR-06 | Reduce style conflicts and restrict what each sender can request. | Scripts in the page can inspect the embedded text. |
| View-specific behavior, ADR-07 | Each view supports a different task without duplicating a collection. | Each still receives and processes a full valid list when it asks for LIST. |

## Failure and scale boundaries

- A stopped worker loses its in-memory queue and pending promise. The next activation constructs new dependencies and reads stored data. If a write reply is lost, refresh before retrying.
- Overlapping authorized LIST calls can share one pending read. Any different command breaks the sharing window. A settled read is discarded. Each view guards against applying a stale reply.
- For a list read, the repository obtains all local keys and selects `media:` keys. Rendering filters the entries and sorts matches. The three-row limit reduces DOM work. It does not bound storage reads to three items. Large collections would motivate a measured indexing or paging change.
- The extension makes no catalogue or server requests. Google receives searches through the normal browser workflow. Page scripts can inspect the embedded list. The extension popup and dashboard are separate viewing surfaces.

See the [implementation and race example](LLD.md) and [release evidence](REVIEW.md) for the remaining checks. Chrome's [worker lifecycle](https://developer.chrome.com/docs/extensions/develop/concepts/service-workers/lifecycle) and [content script model](https://developer.chrome.com/docs/extensions/develop/concepts/content-scripts) explain the platform boundaries.
