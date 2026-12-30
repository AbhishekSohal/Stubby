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
            if (!running) return;
            if (getSearchQuery() !== activeQuery) return scheduleReconcile();
            if (listView) return listView.refresh();
            if (action && (keys.includes("*") || keys.includes(action.key))) return action.refresh();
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
    if (!running) return;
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
    if (!running) return;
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
    if (!running) return;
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

let running = false;
let observer;
let poll;
function resizeAction() { action?.place(); }
function resumeGoogle(event) {
    if (!running || !event.persisted) return;
    const previous = action || listView;
    reconcilePage();
    if (previous && previous === (action || listView)) previous.refresh();
}
function startGoogle() {
    if (running) return;
    running = true;
    observer = new MutationObserver(onPageMutations);
    observer.observe(document.documentElement, {
        childList: true, subtree: true, characterData: true, attributes: true,
        attributeFilter: ["data-attrid", "hidden", "aria-hidden", "role"]
    });
    window.addEventListener("popstate", scheduleReconcile);
    window.addEventListener("resize", resizeAction);
    window.addEventListener("pageshow", resumeGoogle);
    poll = setInterval(() => {
        if (running && getSearchQuery() !== activeQuery) scheduleReconcile();
    }, 500);
    reconcilePage();
}
function stopGoogle() {
    if (!running) return;
    running = false;
    observer.disconnect();
    clearInterval(poll);
    clearTimeout(reconcileTimer);
    reconcileTimer = null;
    window.removeEventListener("popstate", scheduleReconcile);
    window.removeEventListener("resize", resizeAction);
    window.removeEventListener("pageshow", resumeGoogle);
    clearInjectedUI();
    syncSubscription();
    activeQuery = lastAcceptedPanel = null;
}
