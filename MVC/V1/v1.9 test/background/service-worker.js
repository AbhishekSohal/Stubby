importScripts("../domain/media.js",
    "../repositories/chrome-watchlist-repository.js",
    "../services/watchlist-service.js",
    "serial-queue.js",
    "message-policy.js");

// Composition root: wire the actual implementations together once per activation.
const repository = new ChromeWatchlistRepository(chrome.storage.local);
const watchlistService = new WatchlistService(repository, WatchlistMedia);
const queue = new SerialQueue();

async function dispatch(message) {
    switch (message.action) {
        case "IS_SAVED": return watchlistService.isSaved(message.media);
        case "ADD": return watchlistService.add(message.media);
        case "LIST": {
            const { entries, skipped } = await watchlistService.listWithDiagnostics();
            // A legacy record can have other fields. Keep them in storage,
            // but never include them in the normal list delivered to a view.
            const visible = entries.map(({ id, title, type, year, duration, seasons,
                status, dateAdded, updatedAt, watchedAt, schemaVersion }) => ({
                id, title, type, year, duration, seasons, status, dateAdded, updatedAt, watchedAt, schemaVersion
            }));
            return { entries: visible, skipped };
        }
        case "UPDATE_STATUS": await watchlistService.updateStatus(message.id, message.status); return null;
        case "REMOVE": return watchlistService.remove(message.id);
        case "RESTORE": return watchlistService.restore(message.record);
        case "OPEN_DASHBOARD":
            // Content scripts cannot open an extension tab directly. The target is fixed.
            await chrome.tabs.create({ url: chrome.runtime.getURL("dashboard.html") });
            return null;
        default: throw new Error("Unknown watchlist action");
    }
}

// Adjacent authorized LIST requests can wait on the same in-flight read.
// Never keep a completed snapshot, and never join a read across a write.
let pendingList = null;
function enqueue(message) {
    if (message.action !== "LIST") {
        pendingList = null;
        return queue.run(() => dispatch(message));
    }
    if (pendingList) return pendingList;

    const read = queue.run(() => dispatch(message));
    pendingList = read;
    // Also handle storage events during the read (e.g. a change outside
    // this queue). This listener exists only for the lifetime of the read.
    function release() {
        if (pendingList === read) pendingList = null;
        chrome.storage.onChanged.removeListener(release);
    }
    chrome.storage.onChanged.addListener(release);
    read.then(release, release);
    return read;
}

// Register synchronously at the top level for worker wake-up.
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (sender?.id !== chrome.runtime.id || message?.channel !== "watchlist") return;
    const code = WatchlistPolicy.rejection(message, sender);
    if (code) {
        sendResponse({ ok: false, code });
        return true;
    }
    enqueue(message).then(
        result => sendResponse({ ok: true, result }),
        // Raw Chrome exceptions may contain keys, titles or URLs. Keep them
        // inside the worker. The UI maps a small set of codes to safe copy.
        error => sendResponse({ ok: false, code: WatchlistPolicy.failureCode(error, message.action) })
    );
    return true;
});

chrome.action.onClicked.addListener(() => chrome.tabs.create({url:chrome.runtime.getURL("lab.html")}));
