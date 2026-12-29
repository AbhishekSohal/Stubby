console.log("Watchlist extension is running!");


// ============================================
// Page state management
// ============================================

let activeQuery = null;

let lastPanel = null;

let stalePanel = null;

let reconcileTimer = null;


// ============================================
// Clear previously injected interface
// ============================================

function clearInjectedUI() {

    clearMediaButton();

    const container = document.getElementById(
        "watchlist-container"
    );

    container?.remove();

    watchlistRenderVersion++;

    watchlistRenderPending = false;
}


// ============================================
// Page reconciliation logic
// ============================================

function reconcilePage() {

    const query = getSearchQuery();

    const panel = readPanel();


    // Detect search query change

    if (query !== activeQuery) {

        stalePanel = lastPanel;

        clearInjectedUI();

        activeQuery = query;
    }


    // Handle watchlist query

    if (isWatchlistQuery(query)) {

        lastPanel = panel;

        const container = document.getElementById(
            "watchlist-container"
        );

        if (!container && !watchlistRenderPending) {

            showWatchlist();
        }

        return;
    }


    // Ignore outdated panel

    if (samePanel(panel, stalePanel)) {

        return;
    }

    stalePanel = null;

    lastPanel = panel;


    // Detect media

    const media = query.trim()
        ? detectMedia()
        : null;


    const key = media
        ? `media:${generateMediaId(media)}`
        : null;


    // Prevent unnecessary button recreation

    if (

        key &&

        key === activeButtonKey &&

        document.getElementById("watchlist-add-button")

    ) {

        return;
    }


    // Remove previous button

    clearMediaButton();


    // Inject button for current media

    if (media) {

        console.log(
            "Media detected:",
            media
        );

        injectWatchlistButton(media).catch(error => {

            console.error(
                "Button injection failed:",
                error
            );
        });
    }
}


// ============================================
// Coalesce DOM changes
// ============================================

function scheduleReconcile() {

    if (reconcileTimer !== null) {

        return;
    }

    reconcileTimer = setTimeout(() => {

        reconcileTimer = null;

        reconcilePage();

    }, 150);
}


// ============================================
// Subscribe to watchlist changes
// ============================================

subscribeWatchlistChanges(changes => {

    if (getSearchQuery() !== activeQuery) {

        scheduleReconcile();

        return;
    }


    // Refresh watchlist

    if (isWatchlistQuery(activeQuery || "")) {

        console.log(
            "Synchronizing Google watchlist..."
        );

        return showWatchlist();
    }


    // Refresh active media button

    if (

        activeButtonKey &&

        activeButtonRefresh &&

        Object.prototype.hasOwnProperty.call(
            changes,
            activeButtonKey
        )

    ) {

        return activeButtonRefresh();
    }
});


// ============================================
// Observe dynamic DOM changes
// ============================================

const observer = new MutationObserver(
    scheduleReconcile
);


observer.observe(document.documentElement, {

    childList: true,

    subtree: true,

    characterData: true,

    attributes: true,

    attributeFilter: ["data-attrid"]
});


// ============================================
// Handle browser back and forward navigation
// ============================================

window.addEventListener(
    "popstate",
    scheduleReconcile
);


// ============================================
// Detect URL query changes
// ============================================

setInterval(() => {

    if (getSearchQuery() !== activeQuery) {

        scheduleReconcile();
    }

}, 500);


// ============================================
// Initial execution
// ============================================

reconcilePage();