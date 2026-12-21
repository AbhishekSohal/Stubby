console.log("Watchlist extension is running!");


// ============================================
// 1. Page state management
// ============================================

let activeQuery = null;

let activeButtonKey = null;

let activeButtonRefresh = null;

let lastPanel = null;

let stalePanel = null;

let reconcileTimer = null;

let watchlistRenderVersion = 0;

let watchlistRenderPending = false;


// ============================================
// 2. Extract Google search query
// ============================================

function getSearchQuery() {

    const params = new URLSearchParams(
        window.location.search
    );

    return params.get("q") || "";
}


// ============================================
// 3. Detect "my watchlist" search query
// ============================================

function isWatchlistQuery(query) {

    return query.trim().toLowerCase() === "my watchlist";
}


// ============================================
// 4. Detect movie or TV show
// ============================================

function detectMedia() {

    const title = document.querySelector(
        '[data-attrid="title"]'
    )?.textContent.trim();

    const subtitle = document.querySelector(
        '[data-attrid="subtitle"]'
    )?.textContent.trim();

    if (!title || !subtitle) {
        return null;
    }

    // Extract release year

    const yearMatch = subtitle.match(
        /\b(?:19|20)\d{2}\b/
    );

    if (!yearMatch) {
        return null;
    }

    const year = Number(yearMatch[0]);


    // Detect TV show

    const seasonMatch = subtitle.match(
        /\b(\d+)\s*seasons?\b/i
    );

    if (seasonMatch) {

        return {
            title: title,
            year: year,
            type: "tv",
            seasons: Number(seasonMatch[1])
        };
    }


    // Detect movie

    const durationMatch = subtitle.match(
        /\b\d+\s*(?:hours?|hrs?|h)(?:\s*\d+\s*(?:minutes?|mins?|m))?\b|\b\d+\s*(?:minutes?|mins?|m)\b/i
    );

    if (durationMatch) {

        return {
            title: title,
            year: year,
            type: "movie",
            duration: durationMatch[0]
        };
    }

    return null;
}


// ============================================
// 5. Read current Google information panel
// ============================================

function readPanel() {

    const title = document.querySelector(
        '[data-attrid="title"]'
    );

    const subtitle = document.querySelector(
        '[data-attrid="subtitle"]'
    );

    if (!title || !subtitle) {
        return null;
    }

    return {

        title: title,

        subtitle: subtitle,

        text: JSON.stringify([
            title.textContent,
            subtitle.textContent
        ])
    };
}


// ============================================
// 6. Compare Google information panels
// ============================================

function samePanel(a, b) {

    return Boolean(

        a &&
        b &&

        a.title === b.title &&

        a.subtitle === b.subtitle &&

        a.text === b.text
    );
}


// ============================================
// 7. Create individual watchlist row
// ============================================

function createMediaRow(media) {

    // Create row container

    const row = document.createElement("div");

    row.className = "media-row";


    // Create information container

    const info = document.createElement("div");

    info.className = "media-info";


    // Create title

    const title = document.createElement("h3");

    title.textContent = media.title;


    // Create metadata

    const details = document.createElement("p");

    const type = media.type === "tv"
        ? "TV Show"
        : "Movie";

    const extra = media.type === "tv"
        ? `${media.seasons} ${media.seasons === 1 ? "season" : "seasons"}`
        : media.duration;

    details.textContent =
        `${media.year} · ${type} · ${extra}`;


    // Create status label

    const status = document.createElement("span");

    status.className = `status ${media.status}`;

    status.textContent =
        media.status.replaceAll("_", " ");


    // Add information to container

    info.append(title, details, status);


    // ========================================
    // Mark watched / unwatched button
    // ========================================

    const watchedButton = document.createElement("button");

    watchedButton.type = "button";

    watchedButton.textContent =
        media.status === "watched"
            ? "Mark Unwatched"
            : "Mark Watched";


    watchedButton.addEventListener("click", async () => {

        watchedButton.disabled = true;

        removeButton.disabled = true;

        try {

            const newStatus =
                media.status === "watched"
                    ? "plan_to_watch"
                    : "watched";

            await updateMediaStatus(
                media.id,
                newStatus
            );

        } catch (error) {

            console.error(
                "Status update failed:",
                error
            );

            window.alert(
                "Unable to update watch status."
            );

        } finally {

            watchedButton.disabled = false;

            removeButton.disabled = false;
        }
    });


    // ========================================
    // Remove button
    // ========================================

    const removeButton = document.createElement("button");

    removeButton.type = "button";

    removeButton.textContent = "Remove";

    removeButton.className = "remove-button";


    removeButton.addEventListener("click", async () => {

        const confirmed = window.confirm(
            `Remove ${media.title} from your watchlist?`
        );

        if (!confirmed) {
            return;
        }

        removeButton.disabled = true;

        watchedButton.disabled = true;

        try {

            await removeMedia(media.id);

        } catch (error) {

            console.error(
                "Removal failed:",
                error
            );

            window.alert(
                "Unable to remove title."
            );

        } finally {

            removeButton.disabled = false;

            watchedButton.disabled = false;
        }
    });


    // ========================================
    // Action buttons container
    // ========================================

    const actions = document.createElement("div");

    actions.className = "actions";

    actions.append(
        watchedButton,
        removeButton
    );

    row.append(info, actions);

    return row;
}


// ============================================
// 8. Display watchlist on Google
// ============================================

async function showWatchlist() {

    const currentVersion = ++watchlistRenderVersion;

    watchlistRenderPending = true;

    try {

        const watchlist = await getWatchlist();


        // Ignore outdated renders

        if (
            currentVersion !== watchlistRenderVersion ||
            !isWatchlistQuery(getSearchQuery())
        ) {
            return;
        }

        console.log(
            "Current watchlist:",
            watchlist
        );

        console.table(watchlist);


        // Find existing watchlist container

        let container = document.getElementById(
            "watchlist-container"
        );


        // Create container if missing

        if (!container) {

            container = document.createElement("section");

            container.id = "watchlist-container";

            Object.assign(container.style, {

                display: "block",

                maxWidth: "900px",

                margin: "24px auto",

                padding: "0 12px"
            });


            // Create Shadow DOM

            container.attachShadow({
                mode: "open"
            });


            // Find Google search results

            const searchResults =
                document.getElementById("search");

            if (searchResults) {

                searchResults.before(container);

            } else {

                document.body.prepend(container);
            }
        }


        const shadow = container.shadowRoot;


        // ====================================
        // Watchlist styling
        // ====================================

        const style = document.createElement("style");

        style.textContent = `

            .watchlist {

                background: #202833;

                color: white;

                padding: 24px;

                border-radius: 16px;

                font-family: Arial, sans-serif;

                border: 1px solid #3b4655;
            }

            h2 {

                font-size: 28px;

                margin: 0 0 12px;
            }

            .summary {

                color: #b8c5d6;

                font-size: 15px;

                margin-bottom: 24px;
            }

            .media-row {

                display: flex;

                justify-content: space-between;

                align-items: center;

                flex-wrap: wrap;

                gap: 12px;

                padding: 16px;

                margin-bottom: 12px;

                background: #2b3543;

                border-radius: 10px;
            }

            .media-info h3 {

                font-size: 19px;

                margin: 0 0 8px;

                color: white;
            }

            .media-info p {

                color: #b8c5d6;

                font-size: 14px;

                margin: 0 0 12px;
            }

            .status {

                display: inline-block;

                padding: 5px 9px;

                border-radius: 5px;

                font-size: 12px;

                text-transform: capitalize;
            }

            .plan_to_watch {

                background: #203d63;

                color: #9ec5ff;
            }

            .watching {

                background: #594521;

                color: #ffda86;
            }

            .watched {

                background: #174739;

                color: #79dfb9;
            }

            .actions {

                display: flex;

                align-items: center;

                gap: 8px;

                flex-wrap: wrap;
            }

            button {

                padding: 10px 12px;

                border: none;

                border-radius: 6px;

                background: #80d9b6;

                color: #14251f;

                font-size: 13px;

                font-weight: 600;

                cursor: pointer;
            }

            button:hover {

                opacity: 0.85;
            }

            button:focus-visible {

                outline: 2px solid white;

                outline-offset: 3px;
            }

            button:disabled {

                opacity: 0.5;

                cursor: not-allowed;
            }

            .remove-button {

                background: transparent;

                color: #ffb4b4;

                border: 1px solid #b87878;
            }

            .empty-message {

                text-align: center;

                color: #b8c5d6;

                padding: 24px;
            }
        `;


        // ====================================
        // Create watchlist panel
        // ====================================

        const panel = document.createElement("div");

        panel.className = "watchlist";


        // Heading

        const heading = document.createElement("h2");

        heading.textContent = "My Watchlist";


        // Calculate statistics

        const pending = watchlist.filter(
            media => media.status === "plan_to_watch"
        ).length;

        const watching = watchlist.filter(
            media => media.status === "watching"
        ).length;

        const watched = watchlist.filter(
            media => media.status === "watched"
        ).length;


        // Summary

        const summary = document.createElement("p");

        summary.className = "summary";

        summary.textContent =

            `${watchlist.length} titles · ` +

            `${pending} to watch · ` +

            `${watching} watching · ` +

            `${watched} watched`;


        panel.append(heading, summary);


        // ====================================
        // Empty watchlist handling
        // ====================================

        if (watchlist.length === 0) {

            const emptyMessage =
                document.createElement("p");

            emptyMessage.className = "empty-message";

            emptyMessage.textContent =
                "Your watchlist is empty.";

            panel.appendChild(emptyMessage);

        } else {


            // Sort by most recently added

            watchlist.sort(

                (a, b) =>

                    new Date(b.dateAdded) -
                    new Date(a.dateAdded)
            );


            // Create each media row

            watchlist.forEach(media => {

                const row = createMediaRow(media);

                panel.appendChild(row);
            });
        }


        // Replace previous watchlist content

        shadow.replaceChildren(style, panel);

    } catch (error) {


        // Ignore errors from outdated renders

        if (
            currentVersion !== watchlistRenderVersion ||
            !isWatchlistQuery(getSearchQuery())
        ) {
            return;
        }

        console.error(
            "Failed to display watchlist:",
            error
        );

        window.alert(
            "Unable to load your watchlist."
        );

    } finally {


        // Mark latest render as complete

        if (currentVersion === watchlistRenderVersion) {

            watchlistRenderPending = false;
        }
    }
}


// ============================================
// 9. Create and synchronize watchlist button
// ============================================

async function injectWatchlistButton(media) {


    // Prevent duplicate buttons

    if (
        document.getElementById("watchlist-add-button")
    ) {
        return;
    }


    // Remember the query that owns this button

    const buttonQuery = getSearchQuery();


    // Generate storage key

    const mediaKey = `media:${generateMediaId(media)}`;


    // Create button

    const watchlistButton = document.createElement("button");

    watchlistButton.id = "watchlist-add-button";

    watchlistButton.type = "button";

    watchlistButton.textContent = "Add to Watchlist";


    // Apply styling

    Object.assign(watchlistButton.style, {

        position: "fixed",

        top: "100px",

        right: "20px",

        zIndex: "2147483647",

        padding: "10px 16px",

        border: "none",

        borderRadius: "6px",

        backgroundColor: "#1a73e8",

        color: "#ffffff",

        fontSize: "14px",

        fontWeight: "500",

        cursor: "pointer"
    });


    // ========================================
    // Refresh button state from storage
    // ========================================

    let refreshVersion = 0;


    async function refreshButtonState() {

        const currentVersion = ++refreshVersion;

        try {

            const saved = await isMediaSaved(media);


            // Ignore outdated requests

            if (currentVersion !== refreshVersion) {
                return;
            }


            // Ignore removed buttons

            if (!watchlistButton.isConnected) {
                return;
            }


            // Update button appearance

            if (saved) {

                watchlistButton.textContent =
                    "Added to Watchlist";

                watchlistButton.style.backgroundColor =
                    "#188038";

            } else {

                watchlistButton.textContent =
                    "Add to Watchlist";

                watchlistButton.style.backgroundColor =
                    "#1a73e8";
            }

        } catch (error) {

            console.error(
                "Unable to synchronize button:",
                error
            );
        }
    }


    // ========================================
    // Handle button click
    // ========================================

    watchlistButton.addEventListener("click", async () => {


        // Ensure button still belongs to current media

        const currentMedia = detectMedia();

        if (

            getSearchQuery() !== buttonQuery ||

            !watchlistButton.isConnected ||

            activeButtonKey !== mediaKey ||

            !currentMedia ||

            generateMediaId(currentMedia) !==
                generateMediaId(media)

        ) {

            scheduleReconcile();

            return;
        }


        // Disable button during operation

        watchlistButton.disabled = true;

        try {

            const saved = await saveMedia(media);

            await refreshButtonState();

            if (saved) {

                window.alert(
                    `${media.title} added to watchlist!`
                );

            } else {

                window.alert(
                    `${media.title} is already in your watchlist!`
                );
            }

        } catch (error) {

            console.error(
                "Failed to save media:",
                error
            );

            window.alert(
                "Unable to save title."
            );

        } finally {

            watchlistButton.disabled = false;
        }
    });


    // ========================================
    // Insert button into Google page
    // ========================================

    document.body.append(watchlistButton);


    // ========================================
    // Register active button state
    // ========================================

    activeButtonKey = mediaKey;

    activeButtonRefresh = refreshButtonState;


    // Set initial button state

    await refreshButtonState();
}


// ============================================
// 10. Remove outdated media button
// ============================================

function clearMediaButton() {

    const button = document.getElementById(
        "watchlist-add-button"
    );

    button?.remove();

    activeButtonKey = null;

    activeButtonRefresh = null;
}


// ============================================
// 11. Clear previously injected interface
// ============================================

function clearInjectedUI() {


    // Remove Add to Watchlist button

    clearMediaButton();


    // Remove watchlist panel

    const container = document.getElementById(
        "watchlist-container"
    );

    container?.remove();


    // Invalidate pending watchlist renders

    watchlistRenderVersion++;

    watchlistRenderPending = false;
}


// ============================================
// 12. Page reconciliation logic
// ============================================

function reconcilePage() {


    // Read current search query

    const query = getSearchQuery();


    // Read current Google panel

    const panel = readPanel();


    // ========================================
    // Detect search query change
    // ========================================

    if (query !== activeQuery) {

        // Remember previous information panel

        stalePanel = lastPanel;


        // Remove previous interface

        clearInjectedUI();


        // Update active query

        activeQuery = query;
    }


    // ========================================
    // Handle "my watchlist" query
    // ========================================

    if (isWatchlistQuery(query)) {

        lastPanel = panel;

        const container = document.getElementById(
            "watchlist-container"
        );


        // Render only when container is absent
        // and another render is not in progress

        if (!container && !watchlistRenderPending) {

            showWatchlist();
        }

        return;
    }


    // ========================================
    // Ignore outdated Google information panel
    // ========================================

    if (samePanel(panel, stalePanel)) {

        return;
    }

    stalePanel = null;

    lastPanel = panel;


    // ========================================
    // Detect media
    // ========================================

    const media = query.trim()
        ? detectMedia()
        : null;


    // Generate identity of detected media

    const key = media
        ? `media:${generateMediaId(media)}`
        : null;


    // ========================================
    // Prevent unnecessary button recreation
    // ========================================

    if (

        key &&

        key === activeButtonKey &&

        document.getElementById("watchlist-add-button")

    ) {

        return;
    }


    // ========================================
    // Remove outdated button
    // ========================================

    clearMediaButton();


    // ========================================
    // Inject button for newly detected media
    // ========================================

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
// 13. Coalesce DOM changes
// ============================================

function scheduleReconcile() {


    // Ignore additional requests while
    // reconciliation is already scheduled

    if (reconcileTimer !== null) {

        return;
    }


    // Process changes after 150 milliseconds

    reconcileTimer = setTimeout(() => {

        reconcileTimer = null;

        reconcilePage();

    }, 150);
}


// ============================================
// 14. Subscribe to watchlist changes
// ============================================

subscribeWatchlistChanges(changes => {


    // Check whether search query has changed

    if (getSearchQuery() !== activeQuery) {

        scheduleReconcile();

        return;
    }


    // Refresh watchlist interface

    if (isWatchlistQuery(activeQuery || "")) {

        console.log(
            "Synchronizing Google watchlist..."
        );

        return showWatchlist();
    }


    // Refresh active movie or TV show button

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
// 15. Observe dynamic DOM changes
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
// 16. Handle browser back and forward navigation
// ============================================

window.addEventListener(
    "popstate",
    scheduleReconcile
);


// ============================================
// 17. Detect URL query changes
// ============================================

setInterval(() => {

    if (getSearchQuery() !== activeQuery) {

        scheduleReconcile();
    }

}, 500);


// ============================================
// 18. Initial extension execution
// ============================================

reconcilePage();