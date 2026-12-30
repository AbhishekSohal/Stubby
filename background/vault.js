// One authenticated snapshot hides both record values and title-based identifiers.
// Only the worker handles the passphrase. The derived key lives in trusted session
// storage so worker suspension and a full browser restart have different effects.
function makeVault({ local, session }) {
    const field = "stubbyVault";
    const signal = "stubbyAccess";
    const encoder = new TextEncoder();
    const random = n => crypto.getRandomValues(new Uint8Array(n));
    function encode(bytes) {
        let binary = "";
        for (let i = 0; i < bytes.length; i += 8192) {
            binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
        }
        return btoa(binary);
    }
    const decode = text => Uint8Array.from(atob(text), c => c.charCodeAt(0));
    const header = "Stubby/v1/PBKDF2-SHA256/600000/AES-256-GCM/";
    async function derive(phrase, salt) {
        const material = await crypto.subtle.importKey("raw", encoder.encode(phrase),
            "PBKDF2", false, ["deriveBits"]);
        const bits = await crypto.subtle.deriveBits({
            name: "PBKDF2", hash: "SHA-256", iterations: 600000, salt: decode(salt)
        }, material, 256);
        return encode(new Uint8Array(bits));
    }
    const key = secret => crypto.subtle.importKey("raw", decode(secret), "AES-GCM", false,
        ["encrypt", "decrypt"]);
    const params = (salt, iv) => ({
        name: "AES-GCM", iv, additionalData: encoder.encode(header + salt), tagLength: 128
    });
    async function seal(records, credentials) {
        const {salt, secret} = credentials;
        const iv = random(12);
        const bytes = encoder.encode(JSON.stringify(records));
        const data = await crypto.subtle.encrypt(params(salt, iv), await key(secret), bytes);
        return {version: 1, salt, iv: encode(iv), data: encode(new Uint8Array(data))};
    }
    async function open(box, {salt, secret}) {
        if (box?.version !== 1 || box.salt !== salt || decode(box.iv).length !== 12) {
            throw new Error("Unsupported vault");
        }
        const data = await crypto.subtle.decrypt(params(salt, decode(box.iv)),
            await key(secret), decode(box.data));
        const records = JSON.parse(new TextDecoder("utf-8", {fatal:true}).decode(data));
        if (!records || typeof records !== "object" || Array.isArray(records) ||
            !Object.keys(records).every(k => k.startsWith("media:"))) throw new Error("Invalid records");
        return records;
    }
    const legacy = data => Object.fromEntries(Object.entries(data).filter(([k]) => k.startsWith("media:")));
    const same = (a,b) => JSON.stringify(a) === JSON.stringify(b);
    const readBox = async () => (await local.get(field))[field];
    async function current() {
        const state = (await session.get(signal))[signal];
        if (!state?.ticket || (await local.get(signal))[signal] !== state.ticket) return null;
        return state;
    }
    async function status() {
        const state = await current();
        if (state) return {mode:"open", ticket:state.ticket, google:state.google};
        return {mode:await local.getBytesInUse(field) ? "locked" : "setup"};
    }
    async function lock() {
        // The local marker carries no key. Its removal immediately invalidates
        // the session and tells existing tabs to clear any displayed records.
        try { await local.remove(signal); }
        finally { await session.remove(signal); }
        return {mode:"locked"};
    }
    async function unlock({phrase, google, setup, accepted}) {
        if (accepted !== true || typeof google !== "boolean" || typeof phrase !== "string" ||
            phrase.trim().length < 12 || phrase.length > 512 || await current()) throw new Error("Invalid choice");
        const exists = (await local.getBytesInUse(field)) > 0;
        if (setup !== !exists) throw new Error("Stale setup");
        const box = await readBox();
        const salt = exists ? box?.salt : encode(random(16));
        if (typeof salt !== "string" || decode(salt).length !== 16) throw new Error("Invalid salt");
        const credentials = {salt, secret:await derive(phrase, salt)};
        let original;
        if (!exists) {
            original = legacy(await local.get(null));
            const next = await seal(original, credentials);
            if (!same(await open(next, credentials), original)) throw new Error("Round trip failed");
            await local.set({[field]:next});
        }
        // Read back and decrypt before retiring even one plaintext key. An
        // interrupted migration resumes with the same phrase; never overwrite
        // a differing legacy record or replace a damaged vault with an empty one.
        const records = await open(await readBox(), credentials);
        if (original && !same(records, original)) throw new Error("Saved records differ");
        const old = legacy(await local.get(null));
        if (Object.entries(old).some(([k,v]) => !Object.hasOwn(records,k) || !same(records[k],v))) {
            throw new Error("Conflicting legacy records");
        }
        if (Object.keys(old).length) {
            await local.remove(Object.keys(old));
            if (Object.keys(legacy(await local.get(null))).length) throw new Error("Migration incomplete");
        }
        const ticket = encode(random(24));
        await session.set({[signal]:{...credentials,ticket,google}});
        try { await local.set({[signal]:ticket}); }
        catch (error) { await session.remove(signal); throw error; }
        return {mode:"open",ticket,google};
    }

    async function withRecords(state, operation) {
        const records = await open(await readBox(), state);
        let dirty = false;
        // Adapt the existing repository to this command's decrypted snapshot.
        const result = await operation({
            async get(k) {
                if (k === null) return records;
                return Object.hasOwn(records,k) ? {[k]:records[k]} : {};
            },
            async set(values) { Object.assign(records, values); dirty = true; },
            async remove(k) { delete records[k]; dirty = true; }
        });
        if (dirty) {
            const next = await seal(records, state);
            if ((await current())?.ticket !== state.ticket) throw new Error("Locked");
            await local.set({[field]:next});
        }
        return result;
    }
    return {current, status, unlock, lock, withRecords};
}
