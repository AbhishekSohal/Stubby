// The controller owns navigation state. The detector only reads and parses.
let activeQuery = null;
let lastAcceptedPanel = null;
let reconcileTimer = null;

function clearInjectedUI() {
    clearMediaButton();
    document.getElementById("watchlist-container")?.remove();
    watchlistRenderVersion++;
    watchlistRenderPending = false;
}

// Use the same check during rendering and on click. A click can happen
// before the next scheduled reconciliation, so never trust a captured title.
function currentPageMedia() {
    const query = getSearchQuery();
    if (query !== activeQuery || !query.trim() || isWatchlistQuery(query)) return null;
    const panel = readPanel();
    const media = detectMedia(query, panel, lastAcceptedPanel);
    if (media) lastAcceptedPanel = panel;
    return media;
}

function reconcilePage() {
    const query = getSearchQuery();
    if (query !== activeQuery) {
        clearInjectedUI();
        activeQuery = query;
    }

    if (isWatchlistQuery(query)) {
        if (!document.getElementById("watchlist-container") && !watchlistRenderPending) {
            showWatchlist();
        }
        return;
    }

    const media = currentPageMedia();
    const key = media ? "media:" + generateMediaId(media) : null;
    if (key && key === activeButtonKey && document.getElementById("watchlist-add-button")) {
        return;
    }

    clearMediaButton();
    if (media) {
        injectWatchlistButton(media).catch(error => console.error("Button injection failed:", error));
    }
}

// Collapse bursts of mutations into one check, even while the page keeps changing.
function scheduleReconcile() {
    if (reconcileTimer !== null) return;
    reconcileTimer = setTimeout(() => {
        reconcileTimer = null;
        reconcilePage();
    }, 150);
}

subscribeWatchlistChanges(changes => {
    if (getSearchQuery() !== activeQuery) {
        scheduleReconcile();
        return;
    }
    if (isWatchlistQuery(activeQuery || "")) return showWatchlist();
    if (activeButtonKey && activeButtonRefresh && Object.hasOwn(changes, activeButtonKey)) {
        return activeButtonRefresh();
    }
});

const observer = new MutationObserver(scheduleReconcile);
observer.observe(document.documentElement, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: ["data-attrid", "hidden", "aria-hidden", "role"]
});

window.addEventListener("popstate", scheduleReconcile);
setInterval(() => {
    if (getSearchQuery() !== activeQuery) scheduleReconcile();
}, 500);

reconcilePage();
