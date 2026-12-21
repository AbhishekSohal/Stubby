console.log("Watchlist extension is running!");


// ============================================
// 1. Extract Google search query
// ============================================

function getSearchQuery() {
    const params = new URLSearchParams(window.location.search);
    return params.get("q") || "";
}


// ============================================
// 2. Detect "my watchlist" search query
// ============================================

function isWatchlistQuery(query) {
    return query.trim().toLowerCase() === "my watchlist";
}


// ============================================
// 3. Detect movie or TV show
// ============================================

function detectMedia() {

    const title = document.querySelector('[data-attrid="title"]')
        ?.textContent.trim();

    const subtitle = document.querySelector('[data-attrid="subtitle"]')
        ?.textContent.trim();

    if (!title || !subtitle) {
        return null;
    }

    // Extract release year
    const yearMatch = subtitle.match(/\b(?:19|20)\d{2}\b/);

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
// 10. Create individual watchlist row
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

    status.textContent = media.status.replaceAll("_", " ");

    // Add information to container
    info.append(title, details, status);


    // ----------------------------------------
    // Mark watched / unwatched button
    // ----------------------------------------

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

            await updateMediaStatus(media.id, newStatus);



        } catch (error) {

            console.error("Status update failed:", error);

            window.alert("Unable to update watch status.");

        } finally {

            watchedButton.disabled = false;
            removeButton.disabled = false;
        }
    });


    // ----------------------------------------
    // Remove button
    // ----------------------------------------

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

        watchedButton.disabled = true;
        removeButton.disabled = true;

        try {

            await removeMedia(media.id);

  

        } catch (error) {

            console.error("Removal failed:", error);

            window.alert("Unable to remove title.");

        } finally {

            watchedButton.disabled = false;
            removeButton.disabled = false;
        }
    });


    // ----------------------------------------
    // Create action buttons container
    // ----------------------------------------

    const actions = document.createElement("div");

    actions.className = "actions";

    actions.append(watchedButton, removeButton);

    row.append(info, actions);

    return row;
}


let watchlistRenderVersion = 0;

async function showWatchlist() {
    const currentVersion = ++watchlistRenderVersion;

    try {
        const watchlist = await getWatchlist();

        // Ignore outdated renders
        if (currentVersion !== watchlistRenderVersion) {
            return;
        }

        console.log("Current watchlist:", watchlist);
        console.table(watchlist);

        let container = document.getElementById(
            "watchlist-container"
        );

        if (!container) {
            container = document.createElement("section");
            container.id = "watchlist-container";

            Object.assign(container.style, {
                display: "block",
                maxWidth: "900px",
                margin: "24px auto",
                padding: "0 12px"
            });

            container.attachShadow({ mode: "open" });

            const searchResults = document.getElementById("search");

            if (searchResults) {
                searchResults.before(container);
            } else {
                document.body.prepend(container);
            }
        }

        const shadow = container.shadowRoot;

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

        const panel = document.createElement("div");
        panel.className = "watchlist";

        const heading = document.createElement("h2");
        heading.textContent = "My Watchlist";

        const pending = watchlist.filter(
            media => media.status === "plan_to_watch"
        ).length;

        const watching = watchlist.filter(
            media => media.status === "watching"
        ).length;

        const watched = watchlist.filter(
            media => media.status === "watched"
        ).length;

        const summary = document.createElement("p");
        summary.className = "summary";

        summary.textContent =
            `${watchlist.length} titles · ` +
            `${pending} to watch · ` +
            `${watching} watching · ` +
            `${watched} watched`;

        panel.append(heading, summary);

        if (watchlist.length === 0) {
            const emptyMessage = document.createElement("p");

            emptyMessage.className = "empty-message";
            emptyMessage.textContent = "Your watchlist is empty.";

            panel.appendChild(emptyMessage);
        } else {
            watchlist.sort(
                (a, b) =>
                    new Date(b.dateAdded) - new Date(a.dateAdded)
            );

            watchlist.forEach(media => {
                const row = createMediaRow(media);
                panel.appendChild(row);
            });
        }

        shadow.replaceChildren(style, panel);

    } catch (error) {
        // Ignore errors from outdated requests
        if (currentVersion !== watchlistRenderVersion) {
            return;
        }

        console.error("Failed to display watchlist:", error);

        window.alert("Unable to load your watchlist.");
    }
}


// ============================================
// Create and synchronize watchlist button
// ============================================

async function injectWatchlistButton(media) {

    // Prevent duplicate button injection
    if (document.getElementById("watchlist-add-button")) {
        return;
    }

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

            // Ignore results from outdated requests
            if (currentVersion !== refreshVersion) {
                return;
            }

            if (!watchlistButton.isConnected) {
                return;
            }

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

            console.error("Failed to save media:", error);

            window.alert("Unable to save title.");

        } finally {

            watchlistButton.disabled = false;
        }
    });


    // ========================================
    // Insert button
    // ========================================

    document.body.append(watchlistButton);


    // ========================================
    // Subscribe to changes for this media
    // ========================================

    const mediaKey = `media:${generateMediaId(media)}`;

    subscribeWatchlistChanges((changes) => {

        // Refresh only if this specific title changed
        if (
            Object.prototype.hasOwnProperty.call(
                changes,
                mediaKey
            )
        ) {

            return refreshButtonState();
        }
    });


    // Initial button state
    await refreshButtonState();
}


// ============================================
// Main execution logic
// ============================================

async function main() {

    const query = getSearchQuery();

    // Handle watchlist search
    if (isWatchlistQuery(query)) {

        console.log("Opening your watchlist...");

        // Listen for changes from other interfaces
        subscribeWatchlistChanges(() => {

            console.log("Synchronizing Google watchlist...");

            return showWatchlist();
        });

        // Initial render
        await showWatchlist();

        return;
    }

    // Ignore empty queries
    if (query.trim() === "") {
        return;
    }

    // Detect media
    const media = detectMedia();

    if (media !== null) {

        console.log("Media detected:", media);

        await injectWatchlistButton(media);

    } else {

        console.log("No media detected");
    }
}


// ============================================
// 14. Start extension
// ============================================

main().catch(error => {

    console.error("Watchlist extension error:", error);
});