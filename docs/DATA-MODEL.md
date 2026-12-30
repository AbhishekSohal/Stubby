# Data model · What survives a restart?

**V1.13 · 0.4.2.** See the [consent and upgrade guide](V1.13.md). Google integration starts off. Readable local records remain the default. This supersedes the experimental 0.4.0 design.

[Overview](../README.md) · [Save walkthrough](LLD.md) · [Media rules](../domain/media.js) · [Repository](../repositories/chrome-watchlist-repository.js)

## One record per title

Say the user submits `bear series` and Google displays The Bear with `2022 · Drama · 5 seasons`. The detector reads the heading. The stored title keeps **The**. The values below are a reproducible fixture with a fixed clock.

```json
{
  "media:tv:2022:the bear": {
    "id": "tv:2022:the bear",
    "title": "The Bear",
    "type": "tv",
    "year": 2022,
    "duration": null,
    "seasons": 5,
    "status": "plan_to_watch",
    "dateAdded": "2026-12-29T10:00:00.000Z",
    "updatedAt": "2026-12-29T10:00:00.000Z",
    "watchedAt": null,
    "schemaVersion": 1
  }
}
```

The outer object illustrates a single key and value in `chrome.storage.local`. Each additional title adds a separate key. The ID belongs to the domain. The `media:` prefix belongs to the repository so it can ignore unrelated keys. The command `node tests/check-docs.cjs` recreates this exact example from the detector, service and repository.

## Identity

[WatchlistMedia.identity](../domain/media.js) trims the title, converts it to lowercase and collapses internal whitespace. It joins type, year and normalized title with a colon. Treat the resulting ID as a whole. A title can itself contain a colon.

| Example input | ID | Outcome |
|---|---|---|
| TV, 2022, The Bear | `tv:2022:the bear` | Initial save |
| TV, 2022, THE   BEAR | `tv:2022:the bear` | Same ID and unchanged progress |
| Movie, 2022, The Bear | `movie:2022:the bear` | Distinct type |
| TV, 2023, The Bear | `tv:2023:the bear` | Distinct year |
| TV, 2022, Bear entered manually | `tv:2022:bear` | Distinct local title |

**Search matching and identity have different jobs.** The detector normalizes punctuation and allows a missing leading “The” with a valid qualifier. The storage identity keeps articles and punctuation. Enter the actual title manually to avoid an alias becoming a second item. Distinct titles with the same normalized title, type and year can also collide. Provider-backed identity is planned for V2.3.

## Fields and constraints

| Field | Stored value and rule |
|---|---|
| `id` | Generated string matching title, year and type. It must also agree with the storage key. |
| `title` | Nonempty text with surrounding whitespace removed. Preserve display capitalization. |
| `type` | `movie` or `tv`. |
| `year` | Integer from 1000 to 9999. The manual form accepts a four-digit year in that range. The Google parser recognizes 1900 through 2099. |
| `duration` | Nonblank runtime text for a movie or null. The detector validates the runtime pattern. |
| `seasons` | Positive integer for a TV show or null. A manual save can have no duration or season count. |
| `status` | `plan_to_watch`, `watching` or `watched`. |
| `dateAdded` | UTC ISO timestamp at creation. Retained across edits. |
| `updatedAt` | Initially the same time. A changed status updates it. The timestamp cannot precede the prior update. |
| `watchedAt` | Time of entering Watched. Cleared on leaving it. A legacy completion with an unknown date may remain null. A provided time must fall between addition and the last update. |
| `schemaVersion` | Integer 1 for current records. A missing version is interpreted as legacy. Unknown versions are left untouched. |

## Changes over time

| Operation on the same entry | Status afterward | Timestamp behavior |
|---|---|---|
| Add at 10:00 | To watch | Both initial dates 10:00. Completion unknown. |
| Set Watching at 10:05 | Watching | Updated 10:05. |
| Add again at 10:06 | Watching | No write. Added remains 10:00. |
| Set Watched at 10:30 | Watched | Updated and completed at 10:30. |
| Set Watched again at 10:35 | Watched | No write. Completion remains 10:30. |
| Set To watch at 10:40 | To watch | Updated 10:40. Completion cleared. |
| Remove, then Undo with an empty key | To watch | Original pre-delete value and dates restored. |

The status selector allows direct transitions between any two statuses. These times illustrate one path. The stored representation uses UTC with milliseconds.

## Resilience and migration

- **Reads.** The domain validates a copy. For a legacy row it supplies missing optional fields and a version in memory. A later real status change persists the normalized row. Reading alone never rewrites it.
- **Partial data.** A malformed value or key mismatch increases the skipped count. Valid records still appear. A rejected storage read is surfaced separately. A normal LIST reply includes only the documented fields, while unrelated legacy fields survive a valid status edit.
- **Removal.** A missing row returns null. A successful removal returns the actual pre-delete record. One pending Undo is held in that dashboard or embedded view. Dismissal, replacement, consumption or destruction of the view ends it. A newer entry under the same key wins.
- **Transient state.** Search terms, active filters, the flipboard selection, pending reads, view state and Undo do not become watchlist records. V1 has no cross-profile sync or export.

See [media tests](../tests/media.test.cjs), [storage tests](../tests/storage.test.cjs) and [release checks](../tests/release.test.cjs) for the executable behavior.
