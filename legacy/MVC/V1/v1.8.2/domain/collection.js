// Pure read operations. Selecting a title never edits the underlying collection.
const WatchlistCollection = (() => {
    const normalize = value => value.trim().toLowerCase().replace(/\s+/g, " ");
    const alphabetical = new Intl.Collator("en", { sensitivity: "base", numeric: true });
    const orderings = {
        added: (a, b) => b.dateAdded.localeCompare(a.dateAdded),
        title: (a, b) => alphabetical.compare(a.title, b.title),
        year: (a, b) => b.year - a.year
    };

    function query(entries, { text = "", type = "all", status = "all", sort = "added" } = {}) {
        const needle = normalize(text);
        const compare = orderings[sort];
        const results = entries.filter(entry =>
            (type === "all" || entry.type === type) &&
            (status === "all" || entry.status === status) &&
            (!needle || normalize(entry.title).includes(needle)));
        return results.sort((a, b) => compare(a, b) || a.id.localeCompare(b.id) ||
            (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    }

    function totals(entries) {
        const count = { all: entries.length, plan_to_watch: 0, watching: 0, watched: 0 };
        for (const entry of entries) count[entry.status]++;
        return count;
    }

    function describe(entry) {
        const tv = entry.type === "tv";
        const extra = tv && entry.seasons != null
            ? entry.seasons + (entry.seasons === 1 ? " season" : " seasons")
            : entry.duration;
        return [entry.year, tv ? "TV Show" : "Movie", extra].filter(Boolean).join(" · ");
    }

    // V1 strategy. Inject a number source in tests. V4 can provide a different chooser.
    function pickUnwatched(entries, currentId, random = Math.random) {
        const eligible = entries.filter(entry => entry.status !== "watched");
        if (eligible.length < 2) return eligible[0] || null;
        const choices = eligible.filter(entry => entry.id !== currentId);
        return choices[Math.floor(random() * choices.length)];
    }

    function manualInput(title, year, type) {
        if (!title.trim()) throw new TypeError("Enter a movie or TV show title.");
        if (!/^[1-9]\d{3}$/.test(year.trim())) throw new TypeError("Enter a four-digit release year.");
        if (!["movie", "tv"].includes(type)) throw new TypeError("Choose Movie or TV Show.");
        return { title: title.trim().replace(/\s+/g, " "), year: Number(year), type };
    }

    return Object.freeze({ query, totals, describe, pickUnwatched, manualInput });
})();
if (typeof module !== "undefined") module.exports = WatchlistCollection;
