// Own the current route and exactly one Google view. The worker owns storage.
let activeQuery = null;
let lastAcceptedPanel = null;
let action = null;
let listView = null;
let reconcileTimer = null;
let unsubscribe = null;

// Google can override the OS theme. Sample the page once when mounting each
// control. Transparent or unfamiliar surfaces fall back to the OS preference.
function bindGoogleTheme(host) {
    for (const surface of [document.body, document.documentElement]) {
        if (!surface) continue;
        const color = getComputedStyle(surface).backgroundColor;
        const rgb = color?.match(/^rgb\(\s*(\d+),\s*(\d+),\s*(\d+)\s*\)$/);
        if (rgb) {
            const [, r, g, b] = rgb;
            host.dataset.theme = 299 * r + 587 * g + 114 * b < 128000 ? "dark" : "light";
            return;
        }
    }
    const preference = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => { host.dataset.theme = preference.matches ? "dark" : "light"; };
    apply();
    preference.addEventListener?.("change", apply);
    return () => preference.removeEventListener?.("change", apply);
}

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
// Only reconciliation commits the snapshot. A stale click cannot change it.
function currentPageMatch() {
    const query = getSearchQuery();
    if (query !== activeQuery || !query.trim() || isWatchlistQuery(query)) return null;
    const fields = readPanelElements();
    const panel = readPanel(document, fields);
    const match = detectMediaMatch(query, panel, lastAcceptedPanel);
    if (!match) {
        // A draft has no storage key and must not replace the last complete
        // panel used to guard against a delayed edition change.
        const manualTitle = manualMovieTitle(query, panel);
        return manualTitle ? { manualTitle, fields, snapshot: lastAcceptedPanel } : null;
    }
    const { media, yearQualified } = match;
    const key = "media:" + generateMediaId(media);

    // A broader query can still match the previous edition. Keep asking about
    // that key across mutations, even if Google clones the old panel.
    const confirmYear = !yearQualified && lastAcceptedPanel?.qualifiedKey === key;
    const snapshot = { ...panel, qualifiedKey: yearQualified || confirmYear ? key : null };
    return { media, fields, key, confirmYear, snapshot };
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
    if (match) {
        lastAcceptedPanel = match.snapshot;
        if (action?.matches(match)) return;
    }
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
