// Own the current route and exactly one Google view. The worker owns storage.
let activeQuery = null;
let lastAcceptedPanel = null;
let action = null;
let listView = null;
let reconcileTimer = null;
let unsubscribe = null;

// Unrelated searches need the detector for later navigation, but no storage
// subscription. Keep a single listener only while a watchlist view is active.
function syncSubscription() {
    if (!action && !listView) {
        unsubscribe?.();
        unsubscribe = null;
    } else if (!unsubscribe) {
        unsubscribe = subscribeWatchlistChanges(keys => {
            if (getSearchQuery() !== activeQuery) return scheduleReconcile();
            if (listView) return listView.refresh();
            if (action && keys.includes(action.key)) return action.refresh();
        });
    }
}

function clearInjectedUI() {
    action?.destroy();
    action = null;
    listView?.destroy();
    listView = null;
}

// The same check runs before rendering and immediately before a save.
// Retain only the last accepted text, never the previous result's DOM nodes.
function currentPageMatch() {
    const query = getSearchQuery();
    if (query !== activeQuery || !query.trim() || isWatchlistQuery(query)) return null;
    const fields = readPanelElements();
    const panel = readPanel(document, fields);
    const media = detectMedia(query, panel, lastAcceptedPanel);
    if (!media) return null;
    lastAcceptedPanel = panel;
    return { media, fields, key: "media:" + generateMediaId(media) };
}

function reconcilePage() {
    try { reconcileView(); }
    finally { syncSubscription(); }
}

function reconcileView() {
    const query = getSearchQuery();
    if (query !== activeQuery) {
        clearInjectedUI();
        activeQuery = query;
    }

    if (isWatchlistQuery(query)) {
        if (!listView?.connected()) {
            listView?.destroy();
            listView = createWatchlistView();
            listView.refresh();
        } else {
            listView.place();
        }
        return;
    }

    const match = currentPageMatch();
    if (match && action?.matches(match)) return;
    action?.destroy();
    action = null;
    if (match) {
        action = createWatchlistAction(match);
        action.refresh();
    }
}

// Coalesce mutations so a single results update does not create many buttons.
function scheduleReconcile() {
    if (reconcileTimer !== null) return;
    reconcileTimer = setTimeout(() => {
        reconcileTimer = null;
        reconcilePage();
    }, 150);
}

// A text node in a result snippet cannot create or detach a panel. Keep
// structural, visibility and routing changes conservative, including mixed batches.
function onPageMutations(records) {
    if (reconcileTimer !== null) return;
    if (records?.length && activeQuery === getSearchQuery() && records.every(record =>
        record.type === "characterData" &&
        !record.target.parentElement?.closest('[data-attrid="title"], [data-attrid="subtitle"]')
    )) return;
    scheduleReconcile();
}

const observer = new MutationObserver(onPageMutations);
observer.observe(document.documentElement, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: ["data-attrid", "hidden", "aria-hidden", "role"]
});

window.addEventListener("popstate", scheduleReconcile);
window.addEventListener("resize", () => action?.place());
window.addEventListener("pageshow", event => {
    if (!event.persisted) return;
    const previous = action || listView;
    reconcilePage();
    // A newly created view already requested its initial read.
    if (previous && previous === (action || listView)) previous.refresh();
});
setInterval(() => {
    if (getSearchQuery() !== activeQuery) scheduleReconcile();
}, 500);

reconcilePage();
