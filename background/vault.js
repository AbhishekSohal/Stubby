// Compatibility only for 0.4.0. Never create a vault or persist a key.
async function convertBetaList({local, session}, {phrase, accepted}) {
    const field = "stubbyVault";
    const encoder = new TextEncoder();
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
        ["decrypt"]);
    const params = (salt, iv) => ({
        name: "AES-GCM", iv, additionalData: encoder.encode(header + salt), tagLength: 128
    });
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

    if (accepted !== true || typeof phrase !== "string" || phrase.length > 512 ||
        phrase.trim().length < 12) throw new Error("Consent required");
    const box = (await local.get(field))[field];
    const salt = box?.salt;
    if (typeof salt !== "string" || decode(salt).length !== 16) throw new Error("Invalid salt");
    const records = await open(box, {salt,secret:await derive(phrase,salt)});
    // Chrome storage can reorder JSON object keys at any depth.
    function same(a, b) {
        if (a === b) return true;
        if (a === null || b === null || typeof a !== "object" || typeof b !== "object") return false;
        if (Array.isArray(a) || Array.isArray(b)) {
            return Array.isArray(a) && Array.isArray(b) && a.length === b.length &&
                a.every((value, i) => same(value, b[i]));
        }
        const keys = Object.keys(a);
        return keys.length === Object.keys(b).length &&
            keys.every(k => Object.hasOwn(b, k) && same(a[k], b[k]));
    }
    const before = await local.get(null);
    if (!same(box,before[field])) throw new Error("Vault changed");
    const missing = {};
    for (const [k,v] of Object.entries(records)) {
        if (!Object.hasOwn(before,k)) missing[k] = v;
        else if (!same(v,before[k])) throw new Error("Record conflict");
    }
    // A retry can finish a partial write. Keep the vault on any failed check.
    await session.remove("stubbyAccess");
    await local.remove(["stubbyAccess","stubbyGoogle"]);
    if (Object.keys(missing).length) await local.set(missing);
    const after = await local.get(null);
    if (!same(box,after[field]) || Object.entries(records).some(([k,v])=>!same(v,after[k]))) {
        throw new Error("Copy not verified");
    }
    await local.remove(field);
    if (await local.getBytesInUse(field)) throw new Error("Cleanup incomplete");
}
