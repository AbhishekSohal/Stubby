// Routing uses the submitted query. The saved title always comes from the panel.
function getSearchQuery() {
    // The manifest match ends in a wildcard. Only the exact results path
    // can activate a view, even after a same-document navigation.
    if (window.location.pathname !== "/search") return "";
    return new URLSearchParams(window.location.search).get("q") || "";
}

function isWatchlistQuery(query) {
    return query.trim().toLowerCase() === "my watchlist";
}

function cleanPanelText(text) {
    return text.replace(/[\u200b\u200e\u200f]/g, "").replace(/\s+/g, " ").trim();
}

// Google can wrap the title and subtitle separately. On both observed
// headers their first common container was three parent links up each side.
function sharedMediaHeader(title, subtitle) {
    function nearbyContainers(field) {
        const containers = [];
        let parent = field.parentElement;
        while (parent && containers.length < 3) {
            // Never pair fields just because they belong to the same results page.
            if (parent.matches('html, body, main, [role="main"], #search, #rso, #center_col')) break;
            containers.push(parent);
            // Both fields may share a section, but cannot cross into another one.
            if (parent.matches('article, section, [role="region"]')) break;
            parent = parent.parentElement;
        }
        return containers;
    }

    const titleContainers = nearbyContainers(title);
    return nearbyContainers(subtitle).find(container => titleContainers.includes(container));
}

// Only the page controller needs the element references for placement.
function readPanelElements(root = document) {
    function uniqueField(selector) {
        const fields = Array.from(root.querySelectorAll(selector))
            .filter(node => !node.closest('[hidden], [aria-hidden="true"]'));
        return fields.length === 1 ? fields[0] : null;
    }

    const title = uniqueField('[data-attrid="title"]');
    const subtitle = uniqueField('[data-attrid="subtitle"]');
    if (!title || !subtitle) return null;
    const header = sharedMediaHeader(title, subtitle);
    return header ? { title, subtitle, header } : null;
}

function readPanel(root = document, elements = readPanelElements(root)) {
    if (!elements) return null;
    const { title, subtitle } = elements;
    // Keep text only. Google is free to replace or reuse the underlying nodes.
    return {
        title: cleanPanelText(title.textContent),
        subtitle: cleanPanelText(subtitle.textContent)
    };
}

// Match a complete field. "2h 49m" and "3 hours" are valid, "2h ago" is not.
function isMovieRuntime(text) {
    if (/^[1-9]\d{0,2}\s*(?:m|mins?|minutes?)$/i.test(text)) return true;
    return /^[1-9]\d?\s*(?:h|hrs?|hours?)(?:\s*[0-5]?\d\s*(?:m|mins?|minutes?))?$/i.test(text);
}

// A duration can also describe a workshop or an album. Require film evidence
// before accepting a runtime. A season count is itself a strong TV signal.
const mediaGenres = new Set([
    "documentary", "fantasy", "science fiction", "mystery",
    "action", "adventure", "animation", "anime", "biography", "biopic",
    "comedy", "crime", "drama", "family", "history", "historical",
    "horror", "musical", "romance", "romantic comedy", "rom-com",
    "sci-fi", "sci fi", "sport", "sports", "superhero",
    "thriller", "war", "western", "period drama", "psychological thriller"
]);
const movieLabels = new Set(["movie", "film", "feature film", "short", "short film"]);
const tvLabels = new Set([
    "tv", "tv series", "tv show", "show", "series", "web series", "miniseries",
    "limited series", "reality", "reality tv", "talk show", "game show", "soap opera", "sitcom"
]);

function matchesCategory(label, types) {
    if (!label) return true;
    return label.toLowerCase().replace(/[\u2010\u2011]/g, "-").split("/").every(part =>
        mediaGenres.has(part.trim()) || types.has(part.trim())
    );
}

// Pure function. One supported English metadata row produces one candidate
// or null. Do not guess a missing field from the search or descriptive text.
function parseMediaPanel(panel) {
    if (!panel?.title || !panel.subtitle) return null;
    // Middle dot, bullet and Google's visually similar hyphenation point.
    const fields = panel.subtitle.split(/[\u00B7\u2022\u2027]/).map(part => part.trim());
    if (fields.length < 2 || fields.length > 3 || fields.includes("")) return null;

    // textContent can join the certificate badge and year without a space.
    const certificate = /^(?:CBFC:?\s*)?(?:U\/?A(?:\s*(?:7|13|16)\+)?|U|A|S|PG-13|PG|G|R|NC-17)\s*/i;
    const header = fields[0].replace(certificate, "");
    if (!/^(?:19|20)\d{2}$/.test(header)) return null;
    const year = Number(header);
    const label = fields.length === 3 ? fields[1] : "";
    const detail = fields.at(-1);

    const count = detail.match(/^([1-9]\d*)\s+seasons?$/i);
    if (count) {
        const seasons = Number(count[1]);
        if (!Number.isSafeInteger(seasons) || !matchesCategory(label, tvLabels)) return null;
        return { title: panel.title, year, type: "tv", seasons };
    }

    if (!label && header === fields[0]) return null;
    if (!isMovieRuntime(detail) || !matchesCategory(label, movieLabels)) return null;
    return { title: panel.title, year, type: "movie", duration: detail };
}

function mediaWords(text) {
    return text.normalize("NFKC").toLowerCase()
        .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim();
}

// Only a terminal "Part N" on a movie permits shorthand. Never drop a
// later installment number or remove other words from the displayed title.
function moviePartAliases(title) {
    const part = title.match(/^(.+) part ([a-z]+|[1-9]\d?)$/);
    if (!part) return [];
    const [, base, suffix] = part;
    const names = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
    const number = Number(suffix) || names.indexOf(suffix);
    if (number < 1) return [];
    const aliases = [base + " " + number, base + " part " + number];
    if (names[number]) aliases.push(base + " part " + names[number]);
    if (number === 1) aliases.push(base);
    return aliases;
}

// A missing year cannot identify a saved record. Offer manual completion
// only for one explicit movie label with a matching full title.
function manualMovieTitle(query, panel) {
    if (!panel?.title || !/^(?:movie|film)$/i.test(panel.subtitle)) return null;
    const title = mediaWords(panel.title);
    const search = mediaWords(query);
    if (!title || isWatchlistQuery(query)) return null;
    return [title, title + " movie", title + " film"].includes(search) ? panel.title : null;
}

// Match whole normalized titles, including title numbers such as "1917".
// A matching year or type can qualify the title, but cannot replace it.
function matchMediaQuery(query, media) {
    const search = mediaWords(query);
    const title = mediaWords(media.title);
    if (!title) return null;
    if (search === title) return { media, yearQualified: false };

    function matchQualifiedTitle(candidate) {
        if (!search.startsWith(candidate + " ")) return null;
        const suffix = search.slice(candidate.length + 1);
        const year = String(media.year);
        const types = media.type === "movie"
            ? ["movie", "film"]
            : ["tv", "show", "series", "tv show", "tv series", "web series"];
        if (types.includes(suffix)) return { media, yearQualified: false };
        if (suffix === year || types.some(type =>
            suffix === type + " " + year || suffix === year + " " + type
        )) return { media, yearQualified: true };
        return null;
    }

    // "bear series" can match "The Bear" with a TV panel. A bare "bear"
    // is ambiguous. Only shorten the comparison, never the saved title.
    const qualified = matchQualifiedTitle(title) ||
        (title.startsWith("the ") ? matchQualifiedTitle(title.slice(4)) : null);
    if (qualified || media.type !== "movie") return qualified;
    for (const alias of moviePartAliases(title)) {
        if (search === alias) return { media, yearQualified: false };
        const match = matchQualifiedTitle(alias);
        if (match) return match;
    }
    return null;
}

function queryMatchesMedia(query, media) {
    return matchMediaQuery(query, media) !== null;
}

// Keep query evidence outside the media object sent to the worker.
function detectMediaMatch(query, panel, previousPanel = null) {
    if (!query.trim() || isWatchlistQuery(query)) return null;
    const media = parseMediaPanel(panel);
    if (!media) return null;

    // During navigation the title may change a frame before the old metadata.
    // Keep the last good snapshot until a complete new pair can be accepted.
    if (previousPanel && panel.title.toLowerCase() !== previousPanel.title.toLowerCase() &&
        panel.subtitle === previousPanel.subtitle) return null;
    return matchMediaQuery(query, media);
}

function detectMedia(query, panel, previousPanel = null) {
    return detectMediaMatch(query, panel, previousPanel)?.media ?? null;
}

if (typeof module !== "undefined") {
    module.exports = { readPanel, isWatchlistQuery, parseMediaPanel, queryMatchesMedia, detectMedia };
}
