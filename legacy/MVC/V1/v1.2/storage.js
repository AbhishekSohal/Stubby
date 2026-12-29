// Keep the public helper names used by the Google scripts and extension pages.
function generateMediaId(media) {
    return WatchlistMedia.identity(media);
}

function readStoredEntry(key, record) {
    const entry = WatchlistMedia.read(record);
    if (key !== "media:" + entry.id) throw new Error("Watchlist key mismatch");
    return entry;
}

async function isMediaSaved(media) {
    const key = "media:" + generateMediaId(media);
    const result = await chrome.storage.local.get(key);
    if (!Object.hasOwn(result, key)) return false;
    readStoredEntry(key, result[key]);
    return true;
}

async function saveMedia(media) {
    const entry = WatchlistMedia.create(media);
    if (await isMediaSaved(entry)) return false;
    await chrome.storage.local.set({ ["media:" + entry.id]: entry });
    return true;
}

async function getWatchlist() {
    const data = await chrome.storage.local.get(null);
    const entries = [];
    let skipped = 0;
    for (const [key, value] of Object.entries(data)) {
        if (!key.startsWith("media:")) continue;
        try {
            entries.push(readStoredEntry(key, value));
        } catch {
            // Do not overwrite an unrecognized version or discard other valid titles.
            skipped++;
        }
    }
    if (skipped) console.warn("Unreadable watchlist records left unchanged:", skipped);
    return entries;
}

async function removeMedia(id) {
    const key = "media:" + id;
    const data = await chrome.storage.local.get(key);
    if (!Object.hasOwn(data, key)) return;
    readStoredEntry(key, data[key]);
    await chrome.storage.local.remove(key);
}

async function updateMediaStatus(id, status) {
    const key = "media:" + id;
    const data = await chrome.storage.local.get(key);
    if (!Object.hasOwn(data, key)) throw new Error("Media not found");
    const current = readStoredEntry(key, data[key]);
    const updated = WatchlistMedia.changeStatus(current, status);
    if (updated.status === current.status) return;
    await chrome.storage.local.set({ [key]: updated });
}

// Subscribe to watchlist changes
// ============================================

function subscribeWatchlistChanges(callback) {

    function listener(changes, areaName) {

        // Ignore other storage areas
        if (areaName !== "local") {
            return;
        }

        // Check whether any watchlist record changed
        const watchlistChanged = Object.keys(changes)
            .some(key => key.startsWith("media:"));

        // Ignore unrelated storage changes
        if (!watchlistChanged) {
            return;
        }

        // Notify subscriber
        Promise.resolve()
            .then(() => callback(changes))
            .catch(error => {
                console.error("Watchlist sync failed:", error);
            });
    }

    chrome.storage.onChanged.addListener(listener);

    // Return a function that can remove the listener
    return function unsubscribe() {
        chrome.storage.onChanged.removeListener(listener);
    };
}