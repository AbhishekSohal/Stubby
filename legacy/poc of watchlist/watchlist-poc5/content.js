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
// 4. Generate unique media ID
// ============================================

function generateMediaId(media) {

    const normalizedTitle = media.title
        .trim()
        .toLowerCase()
        .replace(/\s+/g, " ");

    return `${media.type}:${media.year}:${normalizedTitle}`;
}


// ============================================
// 5. Check whether media already exists
// ============================================

async function isMediaSaved(media) {

    const id = generateMediaId(media);

    const key = `media:${id}`;

    const result = await chrome.storage.local.get(key);

    return Boolean(result[key]);
}


// ============================================
// 6. Save media to Chrome Storage
// ============================================

async function saveMedia(media) {

    const id = generateMediaId(media);

    const key = `media:${id}`;

    // Prevent duplicate entries
    const exists = await isMediaSaved(media);

    if (exists) {
        return false;
    }

    // Generate timestamp
    const now = new Date().toISOString();

    // Create watchlist entry
    const entry = {
        ...media,
        id: id,
        status: "plan_to_watch",
        dateAdded: now,
        updatedAt: now
    };

    // Save individual entry
    await chrome.storage.local.set({
        [key]: entry
    });

    return true;
}


// ============================================
// 7. Retrieve complete watchlist
// ============================================

async function getWatchlist() {

    const data = await chrome.storage.local.get(null);

    const watchlist = Object.entries(data)
        .filter(([key]) => key.startsWith("media:"))
        .map(([, value]) => value);

    return watchlist;
}


// ============================================
// 8. Remove media from watchlist
// ============================================

async function removeMedia(id) {

    const key = `media:${id}`;

    await chrome.storage.local.remove(key);
}


// ============================================
// 9. Update media watch status
// ============================================

async function updateMediaStatus(id, status) {

    const key = `media:${id}`;

    const allowedStatuses = [
        "plan_to_watch",
        "watching",
        "watched"
    ];

    // Validate status
    if (!allowedStatuses.includes(status)) {
        throw new Error("Invalid watch status");
    }

    // Retrieve existing record
    const result = await chrome.storage.local.get(key);

    const entry = result[key];

    if (!entry) {
        throw new Error("Media not found");
    }

    // Update status and timestamp
    const updatedEntry = {
        ...entry,
        status: status,
        updatedAt: new Date().toISOString()
    };

    // Save updated record
    await chrome.storage.local.set({
        [key]: updatedEntry
    });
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

            // Refresh watchlist
            await showWatchlist();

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

            // Refresh watchlist
            await showWatchlist();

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


// ============================================
// 11. Render watchlist inside Google Search
// ============================================

async function showWatchlist() {

    try {

        // Retrieve all saved entries
        const watchlist = await getWatchlist();

        console.log("Your watchlist:", watchlist);

        console.table(watchlist);


        // ------------------------------------
        // Create watchlist host container
        // ------------------------------------

        let host = document.getElementById(
            "watchlist-container"
        );

        if (!host) {

            host = document.createElement("section");

            host.id = "watchlist-container";

            Object.assign(host.style, {
                display: "block",
                maxWidth: "900px",
                margin: "24px auto",
                padding: "0 12px"
            });

            // Create Shadow DOM
            host.attachShadow({
                mode: "open"
            });

            // Find Google Search results container
            const searchResults =
                document.querySelector("#search");

            if (searchResults) {

                searchResults.before(host);

            } else {

                document.body.prepend(host);
            }
        }

        const shadow = host.shadowRoot;


        // ------------------------------------
        // Isolated CSS styling
        // ------------------------------------

        const style = document.createElement("style");

        style.textContent = `

            * {
                box-sizing: border-box;
            }

            .watchlist {
                background: #202833;
                color: #ffffff;
                padding: 24px;
                border-radius: 16px;
                font-family: Arial, sans-serif;
                border: 1px solid #3b4655;
            }

            h2 {
                margin: 0 0 8px;
                font-size: 26px;
                font-weight: 600;
                color: #ffffff;
            }

            .summary {
                color: #b9c2cf;
                margin: 0 0 20px;
                font-size: 14px;
                line-height: 1.5;
            }

            .media-row {
                display: flex;
                align-items: center;
                justify-content: space-between;
                flex-wrap: wrap;
                gap: 16px;
                padding: 16px;
                margin-bottom: 12px;
                background: #2b3543;
                border-radius: 10px;
            }

            .media-row:last-child {
                margin-bottom: 0;
            }

            .media-row:hover {
                background: #344152;
            }

            .media-info {
                flex: 1;
                min-width: 160px;
                overflow-wrap: anywhere;
            }

            .media-info h3 {
                margin: 0 0 6px;
                font-size: 18px;
                font-weight: 500;
                color: #ffffff;
            }

            .media-info p {
                color: #c5ceda;
                margin: 0 0 10px;
                font-size: 13px;
            }

            .status {
                display: inline-block;
                padding: 4px 8px;
                border-radius: 5px;
                font-size: 12px;
                text-transform: capitalize;
            }

            .plan_to_watch {
                color: #9ec5ff;
                background: #203d63;
            }

            .watching {
                color: #ffda86;
                background: #594521;
            }

            .watched {
                color: #79dfb9;
                background: #174739;
            }

            .actions {
                display: flex;
                align-items: center;
                flex-wrap: wrap;
                gap: 8px;
            }

            button {
                padding: 8px 12px;
                background: #80d9b6;
                color: #15251f;
                border: none;
                border-radius: 6px;
                font-weight: 600;
                font-size: 13px;
                cursor: pointer;
            }

            button:hover {
                opacity: 0.85;
            }

            button:disabled {
                opacity: 0.5;
                cursor: not-allowed;
            }

            button:focus-visible {
                outline: 2px solid white;
                outline-offset: 3px;
            }

            .remove-button {
                background: transparent;
                color: #ffb4b4;
                border: 1px solid #a96767;
            }

            .remove-button:hover {
                background: #593337;
            }

            .empty {
                padding: 32px;
                text-align: center;
                color: #b9c2cf;
                font-size: 15px;
                line-height: 1.6;
            }

        `;


        // ------------------------------------
        // Create main watchlist panel
        // ------------------------------------

        const panel = document.createElement("div");

        panel.className = "watchlist";


        // Create heading
        const heading = document.createElement("h2");

        heading.textContent = "My Watchlist";


        // ------------------------------------
        // Calculate watchlist statistics
        // ------------------------------------

        const watched = watchlist.filter(
            media => media.status === "watched"
        ).length;

        const pending = watchlist.filter(
            media => media.status === "plan_to_watch"
        ).length;

        const watching = watchlist.filter(
            media => media.status === "watching"
        ).length;


        // Create summary
        const summary = document.createElement("p");

        summary.className = "summary";

        summary.textContent =
            `${watchlist.length} titles · ` +
            `${pending} to watch · ` +
            `${watching} watching · ` +
            `${watched} watched`;

        panel.append(heading, summary);


        // ------------------------------------
        // Handle empty watchlist
        // ------------------------------------

        if (watchlist.length === 0) {

            const empty = document.createElement("div");

            empty.className = "empty";

            empty.textContent =
                "Your watchlist is empty. " +
                "Search for a movie or TV show " +
                "to add your first title.";

            panel.append(empty);

        } else {

            // Sort by recently added
            watchlist.sort(
                (a, b) => b.dateAdded.localeCompare(a.dateAdded)
            );

            // Create row for every saved title
            watchlist.forEach(media => {

                const row = createMediaRow(media);

                panel.append(row);
            });
        }


        // Render or refresh watchlist
        shadow.replaceChildren(style, panel);

    } catch (error) {

        console.error("Unable to display watchlist:", error);

        window.alert("Unable to load your watchlist.");
    }
}


// ============================================
// 12. Create and inject Add to Watchlist button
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


    // ----------------------------------------
    // Restore saved button state on refresh
    // ----------------------------------------

    try {

        const alreadySaved = await isMediaSaved(media);

        if (alreadySaved) {

            watchlistButton.textContent = "Added to Watchlist";

            watchlistButton.style.backgroundColor = "#188038";
        }

    } catch (error) {

        console.error("Unable to check saved status:", error);
    }


    // ----------------------------------------
    // Handle button click
    // ----------------------------------------

    watchlistButton.addEventListener("click", async () => {

        watchlistButton.disabled = true;

        try {

            const saved = await saveMedia(media);

            watchlistButton.textContent = "Added to Watchlist";

            watchlistButton.style.backgroundColor = "#188038";

            if (saved) {

                window.alert(
                    `${media.title} (${media.year}) added to watchlist!`
                );

            } else {

                window.alert(
                    `${media.title} is already in your watchlist!`
                );
            }

        } catch (error) {

            console.error("Failed to save media:", error);

            window.alert(
                "Unable to save title. Please try again."
            );

        } finally {

            watchlistButton.disabled = false;
        }
    });


    // Insert button into Google Search page
    document.body.append(watchlistButton);
}


// ============================================
// 13. Main execution logic
// ============================================

async function main() {

    const query = getSearchQuery();

    // Handle watchlist search
    if (isWatchlistQuery(query)) {

        console.log("Opening your watchlist...");

        await showWatchlist();

        return;
    }

    // Ignore empty queries
    if (query.trim() === "") {
        return;
    }

    // Detect movie or TV show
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