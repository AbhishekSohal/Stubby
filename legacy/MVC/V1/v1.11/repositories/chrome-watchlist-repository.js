// Storage adapter. No media validation or decisions about watch status.
class ChromeWatchlistRepository {
    constructor(area) {
        this.area = area;
    }

    key(id) {
        if (typeof id !== "string" || !id.trim()) throw new TypeError("Invalid media ID");
        return "media:" + id;
    }

    async get(id) {
        const key = this.key(id);
        const data = await this.area.get(key);
        return Object.hasOwn(data, key) ? data[key] : undefined;
    }

    async list() {
        const data = await this.area.get(null);
        return Object.entries(data)
            .filter(([key]) => key.startsWith("media:"))
            .map(([key, record]) => ({ id: key.slice(6), record }));
    }

    async save(entry) {
        await this.area.set({ [this.key(entry.id)]: entry });
    }

    async remove(id) {
        await this.area.remove(this.key(id));
    }
}

if (typeof module !== "undefined") module.exports = ChromeWatchlistRepository;
