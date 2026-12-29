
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

    // Return null if required information is missing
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

    // Neither movie nor TV show detected
    return null;
}


// ============================================
// 4. Create and inject watchlist button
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

    // Style button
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
    watchlistButton.addEventListener("click", () => {
        window.alert(
            `${media.title} (${media.year}) added to watchlist!`
        );
    });

    // Insert button into Google Search page
    document.body.append(watchlistButton);
}


// ============================================
// 5. Main execution logic
// ============================================

const query = getSearchQuery();

console.log("Current search query:", query);

if (isWatchlistQuery(query)) {

    console.log("Opening your watchlist...");

} else if (query.trim() !== "") {

    const media = detectMedia();

    if (media !== null) {

        console.log("Media detected:", media);

        injectWatchlistButton(media);

    } else {

        console.log("No media detected");
    }
}
