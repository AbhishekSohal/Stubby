importScripts("../domain/media.js",
    "../repositories/chrome-watchlist-repository.js",
    "../services/watchlist-service.js",
    "serial-queue.js");

// Composition root: wire the actual implementations together once per activation.
const repository = new ChromeWatchlistRepository(chrome.storage.local);
const watchlistService = new WatchlistService(repository, WatchlistMedia);
const queue = new SerialQueue();

async function dispatch(message) {
    switch (message.action) {
        case "IS_SAVED": return watchlistService.isSaved(message.media);
        case "ADD": return watchlistService.add(message.media);
        case "LIST": return watchlistService.list();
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
    if (sender.id !== chrome.runtime.id || message?.channel !== "watchlist") return;
    queue.run(() => dispatch(message)).then(
        result => sendResponse({ ok: true, result }),
        error => sendResponse({ ok: false, error: String(error?.message || error) })
    );
    return true;
});
