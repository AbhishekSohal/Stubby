// In-memory and offline lab fixtures only. Never include this entry point in a release.
importScripts("../domain/media.js",
    "../repositories/chrome-watchlist-repository.js",
    "../services/watchlist-service.js",
    "serial-queue.js",
    "message-policy.js", "commands.js");

const queue = new SerialQueue();
// Adjacent authorized LIST requests can wait on the same in-flight read.
// Never keep a completed snapshot, and never join a read across a write.
let pendingList = null;
function enqueue(message) {
    if (message.action !== "LIST") {
        pendingList = null;
        return queue.run(() => dispatch(message, chrome.storage.local));
    }
    if (pendingList) return pendingList;

    const read = queue.run(() => dispatch(message, chrome.storage.local));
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
