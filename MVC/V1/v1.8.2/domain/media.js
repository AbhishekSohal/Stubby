// V1.2 standalone domain rules. No DOM, storage access or writes.
const WatchlistMedia = (() => {
    const statuses = ["plan_to_watch", "watching", "watched"];

    function requireValue(condition, message) {
        if (!condition) throw new TypeError(message);
    }

    function identity({ title, type, year }) {
        requireValue(typeof title === "string" && title.trim(), "Missing title");
        requireValue(type === "movie" || type === "tv", "Invalid type");
        requireValue(Number.isInteger(year) && year >= 1000 && year <= 9999, "Expected four-digit year");
        const normalized = title.trim().toLowerCase().replace(/\s+/g, " ");
        return [type, year, normalized].join(":");
    }

    function details(input) {
        const id = identity(input);
        const { type, year, duration = null, seasons = null } = input;
        requireValue(duration === null || (type === "movie" &&
            typeof duration === "string" && duration.trim()), "Invalid duration");
        requireValue(seasons === null || (type === "tv" &&
            Number.isInteger(seasons) && seasons > 0), "Invalid seasons");
        return { id, title: input.title.trim(), type, year, duration, seasons };
    }

    function timestamp(value) {
        requireValue(typeof value === "string" && Number.isFinite(Date.parse(value)) &&
            new Date(value).toISOString() === value, "Expected ISO UTC timestamp with milliseconds");
        return value;
    }

    function create(input, now = new Date().toISOString()) {
        return { ...details(input), status: "plan_to_watch", dateAdded: timestamp(now),
            updatedAt: now, watchedAt: null, schemaVersion: 1 };
    }

    // Convert a copy in memory only. Never guess when a legacy title was watched.
    function read(record) {
        requireValue(record.schemaVersion === undefined || record.schemaVersion === 1, "Unsupported version");
        const media = details(record);
        requireValue(record.id === media.id, "Identity mismatch");
        requireValue(statuses.includes(record.status), "Invalid status");
        requireValue(timestamp(record.updatedAt) >= timestamp(record.dateAdded), "Invalid date order");
        const watchedAt = record.watchedAt ?? null;
        if (watchedAt !== null) {
            requireValue(record.status === "watched" && timestamp(watchedAt) >= record.dateAdded &&
                watchedAt <= record.updatedAt, "Invalid watchedAt");
        }
        return { ...record, ...media, watchedAt, schemaVersion: 1 };
    }

    function changeStatus(record, next, now = new Date().toISOString()) {
        const current = read(record);
        requireValue(statuses.includes(next), "Invalid status");
        if (current.status === next) return current;
        requireValue(timestamp(now) >= current.updatedAt, "Update predates record");
        return { ...current, status: next, updatedAt: now,
            watchedAt: next === "watched" ? now : null };
    }

    return Object.freeze({ identity, create, read, changeStatus });
})();

if (typeof module !== "undefined") module.exports = WatchlistMedia;
