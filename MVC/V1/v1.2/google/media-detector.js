// ============================================
// Extract Google search query
// ============================================

function getSearchQuery() {

    const params = new URLSearchParams(
        window.location.search
    );

    return params.get("q") || "";
}


// ============================================
// Detect watchlist query
// ============================================

function isWatchlistQuery(query) {

    return query.trim().toLowerCase() === "my watchlist";
}


// ============================================
// Detect movie or TV show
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
// Read current Google information panel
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
// Compare information panels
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