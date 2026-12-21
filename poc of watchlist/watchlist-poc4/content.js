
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

    // Extract title and subtitle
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

    // Detect TV show using season count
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

    // Detect movie using duration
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

    // No supported media detected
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
// 5. Save media to Chrome Storage
// ============================================

async function saveMedia(media) {

    const id = generateMediaId(media);

    const key = `media:${id}`;

    // Check if media already exists
    const existing = await chrome.storage.local.get(key);

    if (existing[key]) {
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

    // Save entry to Chrome Storage
    await chrome.storage.local.set({
        [key]: entry
    });

    return true;
}


// ============================================
// 6. Retrieve complete watchlist
// ============================================

async function getWatchlist() {

    // Retrieve all locally stored extension data
    const data = await chrome.storage.local.get(null);

    // Extract only watchlist records
    const watchlist = Object.entries(data)
        .filter(([key]) => key.startsWith("media:"))
        .map(([key, value]) => value);

    return watchlist;
}


// ============================================
// 7. Display watchlist in console
// ============================================

async function showWatchlist() {

    try {

        const watchlist = await getWatchlist();

        console.log("Your watchlist:", watchlist);

        console.table(watchlist);

    } catch (error) {

        console.error("Unable to retrieve watchlist:", error);
    }
}


// ============================================
// 8. Create and inject watchlist button
// ============================================

function injectWatchlistButton(media) {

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
        top: "12px",
        right: "12px",
        zIndex: "2147483647",
        padding: "8px 12px",
        border: "1px solid #1a73e8",
        borderRadius: "4px",
        backgroundColor: "#1a73e8",
        color: "#fff",
        cursor: "pointer",
    });

    // Handle button click
    watchlistButton.addEventListener("click", async () => {

        // Prevent repeated clicks while saving
        watchlistButton.disabled = true;

        try {

            const saved = await saveMedia(media);

            if (saved) {

                watchlistButton.textContent = "Added to Watchlist";

                window.alert(
                    `${media.title} (${media.year}) added to watchlist!`
                );

            } else {

                watchlistButton.textContent = "Added to Watchlist";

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

    // Insert button into Google Search
    document.body.append(watchlistButton);
}


// ============================================
// 9. Main execution logic
// ============================================

const query = getSearchQuery();

console.log("Current search query:", query);

if (isWatchlistQuery(query)) {

    console.log("Opening your watchlist...");

    showWatchlist();

} else if (query.trim() !== "") {

    const media = detectMedia();

    if (media !== null) {

        console.log("Media detected:", media);

        injectWatchlistButton(media);

    } else {

        console.log("No media detected");
    }
}
