
// ============================================
// Generate media ID
// ============================================

function generateMediaId(media) {

    const normalizedTitle = media.title
        .trim()
        .toLowerCase()
        .replace(/\s+/g, " ");

    return `${media.type}:${media.year}:${normalizedTitle}`;
}


// ============================================
// Check whether media is already saved
// ============================================

async function isMediaSaved(media) {

    const id = generateMediaId(media);
    const key = `media:${id}`;

    const result = await chrome.storage.local.get(key);

    return Boolean(result[key]);
}


// ============================================
// Create — Save media
// ============================================

async function saveMedia(media) {

    const id = generateMediaId(media);
    const key = `media:${id}`;

    if (await isMediaSaved(media)) {
        return false;
    }

    const now = new Date().toISOString();

    const entry = {
        ...media,
        id: id,
        status: "plan_to_watch",
        dateAdded: now,
        updatedAt: now
    };

    await chrome.storage.local.set({
        [key]: entry
    });

    return true;
}


// ============================================
// Read — Retrieve watchlist
// ============================================

async function getWatchlist() {

    const data = await chrome.storage.local.get(null);

    return Object.entries(data)
        .filter(([key]) => key.startsWith("media:"))
        .map(([, value]) => value);
}


// ============================================
// Delete — Remove media
// ============================================

async function removeMedia(id) {

    const key = `media:${id}`;

    await chrome.storage.local.remove(key);
}


// ============================================
// Update — Change watch status
// ============================================

async function updateMediaStatus(id, status) {

    const key = `media:${id}`;

    const allowedStatuses = [
        "plan_to_watch",
        "watching",
        "watched"
    ];

    if (!allowedStatuses.includes(status)) {
        throw new Error("Invalid watch status");
    }

    const result = await chrome.storage.local.get(key);

    const entry = result[key];

    if (!entry) {
        throw new Error("Media not found");
    }

    const updatedEntry = {
        ...entry,
        status: status,
        updatedAt: new Date().toISOString()
    };

    await chrome.storage.local.set({
        [key]: updatedEntry
    });
}
// ============================================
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