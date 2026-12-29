// Application service. Depends on a repository contract, not Chrome APIs.
// get(id) -> raw record or undefined; list() -> [{id, record}];
// save(entry) and remove(id) resolve after persistence succeeds.
class WatchlistService {
    constructor(repository, media, { now = () => new Date().toISOString() } = {}) {
        this.repository = repository;
        this.media = media;
        this.now = now;
    }

    readEntry(id, raw) {
        try {
            const entry = this.media.read(raw);
            if (id === entry.id) return entry;
        } catch (error) {
            // Only validation failures are bad records. An unexpected program
            // error must fail the read rather than silently hiding every row.
            if (!(error instanceof TypeError)) throw error;
        }
        throw Object.assign(new Error("Unreadable saved entry"), { code: "UNREADABLE" });
    }

    async isSaved(input) {
        const id = this.media.identity(input);
        const raw = await this.repository.get(id);
        if (raw === undefined) return false;
        this.readEntry(id, raw);
        return true;
    }

    async add(input) {
        const entry = this.media.create(input, this.now());
        if (await this.isSaved(entry)) return false;
        await this.repository.save(entry);
        return true;
    }

    async list() {
        return (await this.listWithDiagnostics()).entries;
    }

    async listWithDiagnostics() {
        // A rejected read must propagate. Only an individual invalid record
        // can be skipped, and callers must know the snapshot is incomplete.
        const rows = await this.repository.list();
        const entries = [];
        let skipped = 0;
        for (const { id, record } of rows) {
            try {
                entries.push(this.readEntry(id, record));
            } catch (error) {
                if (error.code !== "UNREADABLE") throw error;
                skipped++;
            }
        }
        return { entries, skipped };
    }

    async updateStatus(id, status) {
        const raw = await this.repository.get(id);
        if (raw === undefined) throw Object.assign(new Error("Media not found"), { code: "MISSING" });
        const current = this.readEntry(id, raw);
        const updated = this.media.changeStatus(current, status, this.now());
        if (updated.status !== current.status) await this.repository.save(updated);
    }

    async remove(id) {
        const raw = await this.repository.get(id);
        if (raw === undefined) return null;
        this.readEntry(id, raw);
        await this.repository.remove(id);
        // Return the actual pre-delete record, even if the caller had a stale view.
        return raw;
    }

    async restore(raw) {
        // The worker runs this entire check and write in one queue slot. Never
        // overwrite a re-add, even when that newer value cannot be decoded.
        const { id } = this.media.read(raw);
        if (await this.repository.get(id) !== undefined) return false;
        await this.repository.save(raw);
        return true;
    }
}

if (typeof module !== "undefined") module.exports = WatchlistService;
