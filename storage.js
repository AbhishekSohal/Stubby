// Browser-facing client. Keep known failure codes distinct from arbitrary
// exception messages, which can contain private data.
let sessionTicket = null;
const watchlistFailures = Object.freeze({
    UNKNOWN: "Unknown watchlist command.",
    INVALID: "Invalid watchlist data.",
    FORBIDDEN: "Request unavailable in this view.",
    READ_FAILED: "Watchlist read failed.",
    WRITE_FAILED: "Watchlist write failed.",
    OPEN_FAILED: "Dashboard unavailable.",
    QUOTA: "Storage quota reached.",
    MISSING: "Title no longer available.",
    UNREADABLE: "Unreadable saved record.",
    UNAVAILABLE: "No valid worker reply."
});

function requestError(code) {
    const safe = typeof code === "string" && Object.hasOwn(watchlistFailures, code) ? code : "UNAVAILABLE";
    return Object.assign(new Error(watchlistFailures[safe]), { code: safe });
}

function generateMediaId(media) {
    return WatchlistMedia.identity(media);
}

async function requestWatchlist(action, payload = {}) {
    let reply;
    try {
        reply = await chrome.runtime.sendMessage({ ...payload, ...(sessionTicket ? {ticket:sessionTicket} : {}), channel: "watchlist", action });
    } catch {
        // This also covers a page left open across an extension reload.
        throw requestError("UNAVAILABLE");
    }
    if (reply?.ok !== true) throw requestError(reply?.code);
    const value = reply.result;
    if (["ADD", "IS_SAVED", "RESTORE"].includes(action) && typeof value !== "boolean") {
        throw requestError("UNAVAILABLE");
    }
    if (["UPDATE_STATUS", "OPEN_DASHBOARD"].includes(action) && value !== null) {
        throw requestError("UNAVAILABLE");
    }
    if (action === "REMOVE" && value !== null && value?.id !== payload.id) {
        throw requestError("UNAVAILABLE");
    }
    return value;
}

function isMediaSaved(media) {
    return requestWatchlist("IS_SAVED", { media });
}

function saveMedia(media) {
    return requestWatchlist("ADD", { media });
}

async function getWatchlistSnapshot() {
    const result = await requestWatchlist("LIST");
    if (!Array.isArray(result?.entries) || !Number.isSafeInteger(result.skipped) || result.skipped < 0) {
        throw requestError("UNAVAILABLE");
    }
    // Validate before swapping the view's last good snapshot.
    try {
        return { entries: result.entries.map(record => WatchlistMedia.read(record)), skipped: result.skipped };
    } catch {
        throw requestError("UNAVAILABLE");
    }
}

// Preserve the V1.3 array interface for callers that need only valid entries.
async function getWatchlist() {
    return (await getWatchlistSnapshot()).entries;
}

function removeMedia(id) {
    return requestWatchlist("REMOVE", { id });
}

function restoreMedia(record) {
    return requestWatchlist("RESTORE", { record });
}

function openDashboardFromGoogle() {
    return requestWatchlist("OPEN_DASHBOARD");
}

function updateMediaStatus(id, status) {
    return requestWatchlist("UPDATE_STATUS", { id, status });
}

function subscribeWatchlistChanges(callback) {
    function listener(changes, areaName) {
        if (areaName !== "local") return;
        // Only the changed media keys are needed to decide which view refreshes.
        const keys = Object.keys(changes).filter(key => key.startsWith("media:"));
        if (Object.hasOwn(changes, "stubbyVault")) keys.push("*");
        if (!keys.length) return;
        Promise.resolve().then(() => callback(keys)).catch(() => {
            // Each view handles its own read failures. Never log the event,
            // record keys, incoming query, or raw callback exceptions.
            console.warn("Watchlist refresh interrupted. Reload the view.");
        });
    }
    chrome.storage.onChanged.addListener(listener);
    return () => chrome.storage.onChanged.removeListener(listener);
}
