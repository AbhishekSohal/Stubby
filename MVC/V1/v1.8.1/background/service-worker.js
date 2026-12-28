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

// Register synchronously at the top level for worker wake-up.
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (sender?.id !== chrome.runtime.id || message?.channel !== "watchlist") return;
    const code = WatchlistPolicy.rejection(message, sender);
    if (code) {
        sendResponse({ ok: false, code });
        return true;
    }
    queue.run(() => dispatch(message)).then(
        result => sendResponse({ ok: true, result }),
        // Raw Chrome exceptions may contain keys, titles or URLs. Keep them
        // inside the worker. The UI maps a small set of codes to safe copy.
        error => sendResponse({ ok: false, code: WatchlistPolicy.failureCode(error, message.action) })
    );
    return true;
});
