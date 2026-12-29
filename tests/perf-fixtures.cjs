// Identical, disposable inputs for the two builds. Each pair of titles
// shares a name but has distinct release years. Insert in a scrambled order.
const media = require("../domain/media.js");
function fixture(size) {
    if (![100, 500, 1000].includes(size)) throw new RangeError("Unsupported fixture size");
    return Array.from({length:size}, (_, index) => {
        const n = index * 37 % size;
        const pair = Math.floor(n / 2);
        const type = pair % 2 ? "tv" : "movie";
        const title = "Sample " + String(pair).padStart(3, "0");
        const year = 1980 + pair % 20 + 20 * (n % 2);
        const optional = n % 5 === 0 ? {} : type === "tv" ? {seasons:1 + n % 7} : {duration:"1h 47m"};
        const date = new Date(Date.UTC(2020, 0, 1) + n * 60000).toISOString();
        const entry = media.create({title, year, type, ...optional}, date);
        return media.changeStatus(entry, ["plan_to_watch", "watching", "watched"][n%3], date);
    });
}
const toStore = entries => Object.fromEntries(entries.map(e => ["media:" + e.id, e]));
const newest = entries => [...entries].sort((a,b) => b.dateAdded.localeCompare(a.dateAdded));
function stats(samples) {
    const sorted = samples.slice().sort((a,b) => a - b);
    const n = sorted.length;
    const median = (sorted[Math.floor((n-1)/2)] + sorted[Math.floor(n/2)]) / 2;
    return { median, p95:sorted[Math.ceil(0.95*n)-1] };
}
module.exports = { fixture, toStore, newest, stats };
