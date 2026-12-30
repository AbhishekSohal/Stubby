# Low-level design · Follow a save

**V1.13 · 0.4.2.** See the [consent and upgrade guide](V1.13.md). Google integration starts off. Readable local records remain the default. This supersedes the experimental 0.4.0 design.

[Component map](HLD.md) · [Record format](DATA-MODEL.md) · [Checks and limitations](REVIEW.md)

Start with the question **Where is The Bear actually saved?** The button calls a client function. The line that persists the record lives in [ChromeWatchlistRepository.save](../repositories/chrome-watchlist-repository.js).

```js
await this.area.set({ [this.key(entry.id)]: entry });
```

The [service worker](../background/service-worker.js) supplies the actual storage area and the service dependencies when it starts.

```js
const repository = new ChromeWatchlistRepository(chrome.storage.local);
const watchlistService = new WatchlistService(repository, WatchlistMedia);
const queue = new SerialQueue();
```

That is **dependency injection**. The service calls `repository.get`, `list`, `save` and `remove`. It can use the same interface with a test implementation. **Abstraction** is the small set of operations it depends on. **Injection** is how it receives the object that provides them. The optional clock makes exact timestamp tests repeatable.

## A save from Google

```mermaid
sequenceDiagram
    participant V as Google action
    participant W as Worker
    participant S as WatchlistService
    participant R as Repository
    participant D as Open dashboard
    V->>V: Recheck panel on click
    V->>W: ADD with detected media
    W->>W: Validate sender and queue action
    W->>S: add(input)
    S->>R: get(id)
    alt Existing valid record
        R-->>S: Stored value
        S-->>W: false
        W-->>V: Already saved
    else Missing record
        R-->>S: undefined
        S->>R: save(entry)
        par Storage notification
            R-->>D: Chrome reports changed key
            D->>W: LIST
        and Write completion
            R-->>S: Write resolved
            S-->>W: true
            W-->>V: Saved
        end
    end
```

The notification originates from Chrome storage behind the repository. Its delivery can precede the save reply. A queued LIST waits for the earlier operation to settle. A failed read or write returns a failure code.

1. [media-detector.js](../google/media-detector.js) reads the submitted `q` and one nearby pair of title and subtitle fields. `detectMediaMatch` checks the English metadata and query and records whether the suffix supplied the year. The `detectMedia` helper returns the candidate alone. `bear series` can identify The Bear (2022). A bare `bear` or contradictory `bear movie` fails for that TV panel.
2. [content.js](../content.js) manages one result action or one embedded list. Its mutation handler batches relevant changes for 150 ms. A 500 ms query comparison also catches navigation without a matching DOM change. The [button](../google/watchlist-button.js) rechecks the live match before saving.
3. [storage.js](../storage.js) turns `saveMedia(media)` into an `ADD` message. The [worker policy](../background/message-policy.js) uses Chrome's sender information and checks the action and payload shape. The domain validates the media itself.
4. [WatchlistService.add](../services/watchlist-service.js) builds the record, reads the same identity and writes only when absent. An unreadable record blocks replacement. A duplicate returns false and retains status and dates.
5. [pages.js](../pages.js) listens for changes to local media keys and requests a new snapshot. The [embedded list](../google/watchlist-view.js) refreshes too when mounted. A title action refreshes for its own key. Each subscription belongs to that view.

**Why the Dune check takes two actions.** During a same-document change from `Dune 2021` to `Dune`, the new query can match the old 2021 panel. If it does, `currentPageMatch` flags the same key for confirmation. **Use 2021 edition?** changes only the button. **Add 2021 to Watchlist** repeats the live checks before step 3. If Google switches to 1984, the old button cannot save either edition. The new button is independent. Run `node --test tests/edition-navigation.test.cjs` to replay the timing cases.

The manual form uses `WatchlistCollection.manualInput` and then the same `saveMedia` call. It bypasses Google detection. A successful manual save clears the dashboard filters, restores newest-first order and selects the new entry.

## Worker message contract

Popup and dashboard send `{channel:"watchlist", action:"LIST"}` without a ticket. Google content scripts first send `{channel:"access", action:"CHECK"}` and receive the current grant in `result` only if enabled. Every Google watchlist command includes the top-level `ticket`, for example `{channel:"watchlist", action:"LIST", ticket:sessionTicket}` on the embedded list. Missing or stale grants return `FORBIDDEN`. The worker also checks sender and action. Only extension views can send access actions `STATE`, `GOOGLE` with a boolean `enabled` (initial welcome decisions include `initial: true` and cannot override an existing choice), or `CONVERT` with the old phrase and explicit acceptance.

Every watchlist request has `channel: "watchlist"` and an `action`. The table lists the additional top-level fields. The reply is `{ ok: true, result }` or `{ ok: false, code }` for a recognized channel from this extension. A dash means no additional fields. The **Title page** column describes a single Google title result. **Embedded** is the saved-list query.

| Action | Extra fields | Title page | Embedded | Popup | Dashboard | Success value |
|---|---|---|---|---|---|---|
| IS_SAVED | media | yes | no | no | no | Boolean |
| ADD | media | yes | no | no | yes | True for a new save, false for a duplicate |
| LIST | — | no | yes | yes | yes | Valid entries and a skipped count |
| UPDATE_STATUS | id, status | no | yes | yes | yes | null |
| REMOVE | id | no | yes | no | yes | Prior raw record or null if already absent |
| RESTORE | record | no | yes | no | yes | False when the key is occupied, otherwise true |
| OPEN_DASHBOARD | — | no | yes | no | no | null after opening the fixed local page |

The popup opens a tab itself. It never needs OPEN_DASHBOARD from the worker. An ordinary Google result cannot request the entire collection through the worker. This matrix describes the command path. The [privacy notes](REVIEW.md) explain its limits.

## What if two tabs save the same title?

Both tabs might see **Add** at the same time. The earlier `IS_SAVED` check controls the label. The decisive check is inside the queued `ADD`.

| Arrival | Inside [SerialQueue](../background/serial-queue.js) | Stored outcome |
|---|---|---|
| First ADD | Read the key, find it missing and await save. | One new record |
| UPDATE_STATUS | Read the saved row and apply Watching. | Same key, progress updated |
| Second ADD | Read the key again, validate the existing row and return false. | One record still Watching |

If the first write fails, the caller receives the failure. The queue catches rejection on its internal tail so that later operations can proceed. A failed operation does not automatically roll back other work. All of this applies to commands sent through the active worker.

## Two ways a save can fail

- **Known rejection.** An invalid field can cause INVALID. If storage reports a quota failure, the worker returns QUOTA. The view can show a useful message without exposing the raw exception.
- **Unknown outcome.** A lost worker reply becomes UNAVAILABLE in the client. The write may have succeeded. The result action rechecks status before it allows another save.

## When a write succeeds but the next read fails

Take Interstellar from To watch to Watching. The repository saves Watching, then the next LIST fails. The dropdown may display Watching while its last confirmed row still says To watch. If the user chooses To watch again, comparing only against that row would discard the choice.

Both the [extension pages](../pages.js) and [embedded list](../google/watchlist-view.js) now forward the choice to the worker. The service decides whether storage needs a write. On success, the view checks for a refreshed row with the requested status. If it still needs a read, it requests LIST. A failed read preserves the warning and Retry only reads. The same principle lets [Undo](../ui/controls.js) recover after a missed notification.

Run `node --test tests/sync-recovery.test.cjs` to exercise these cases with disposable data.

## Other code worth tracing

| Scenario | Where to look | Rule |
|---|---|---|
| Two overlapping reads | `enqueue` in [service-worker.js](../background/service-worker.js) | Only adjacent authorized LIST calls share a pending promise. Completion, error, another command or a storage notification releases it. |
| Old reply arrives late | `refreshWatchlist` in [pages.js](../pages.js) | Only the current read version may replace a snapshot. A failed refresh leaves the previous list visible with a warning. |
| Pick for me | [collection.js](../domain/collection.js) and [flipboard.js](../ui/flipboard.js) | Filter to visible non-watched entries, exclude the current title when alternatives exist and choose randomly. Selection never saves progress. |
| Remove and Undo | [controls.js](../ui/controls.js) and [watchlist-service.js](../services/watchlist-service.js) | The view retains one raw snapshot. Restore validates it and refuses to replace a newly saved copy. |
| Bad storage data | [media.js](../domain/media.js) and `listWithDiagnostics` | The caller receives readable entries and the skipped count. A failed storage read is a different error from an empty list. |

Run `node tests/check-docs.cjs` to see the three queued actions, the stored key and the permission checks using disposable data.

## Why a quick second selection matters

In [the Google list](../google/watchlist-view.js), press Down twice on **To watch**. The first change requests **Watching** and the second requests **Watched**. The worker processes requests in order. A storage notification can still arrive while another choice is pending.

The row tracks two values. The saved entry comes from the latest successful list read. The pending choice drives the selector while a save is in flight. Only the latest request can release the busy state. If the second save fails, a fresh read can recover **Watching**. Restoring the original **To watch** unconditionally would lose the first successful change on screen.

Run `node --test tests/ui-polish.test.cjs` to see successful writes, failures at each position, a delayed response and a rejected synthetic change.
