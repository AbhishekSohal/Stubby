// Common command handling, independent of how records are protected.
async function dispatch(message, area) {
    const repository = new ChromeWatchlistRepository(area);
    const watchlistService = new WatchlistService(repository, WatchlistMedia);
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
