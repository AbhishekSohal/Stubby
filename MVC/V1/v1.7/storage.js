// UI compatibility facade. Every normal read and write goes through the worker.
function generateMediaId(media) {
    return WatchlistMedia.identity(media);
}

async function requestWatchlist(action, payload = {}) {
    const response = await chrome.runtime.sendMessage({
        ...payload, channel: "watchlist", action
    });
    if (!response || response.ok !== true) {
        throw new Error(response?.error || "Watchlist worker did not respond");
    }
    return response.result;
}

function isMediaSaved(media) {
    return requestWatchlist("IS_SAVED", { media });
}

function saveMedia(media) {
    return requestWatchlist("ADD", { media });
}

function getWatchlist() {
    return requestWatchlist("LIST");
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
