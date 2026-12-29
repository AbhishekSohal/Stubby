// Only the worker receives Chrome's sender metadata. Never trust a source,
// tab, origin or destination asserted in the message payload.
const WatchlistPolicy = (() => {
    const actions = {
        fixture:["LIST"],
        popup: ["LIST", "UPDATE_STATUS"],
        dashboard: ["LIST", "ADD", "UPDATE_STATUS", "REMOVE", "RESTORE"],
        result: ["IS_SAVED", "ADD"],
        embedded: ["LIST", "UPDATE_STATUS", "REMOVE", "RESTORE", "OPEN_DASHBOARD"]
    };
    const fields = {
        LIST: [], IS_SAVED: ["media"], ADD: ["media"], UPDATE_STATUS: ["id", "status"],
        REMOVE: ["id"], RESTORE: ["record"], OPEN_DASHBOARD: []
    };

    function scope(sender) {
        if (sender?.id !== chrome.runtime.id || typeof sender.url !== "string") return null;
        if (sender.frameId !== undefined && sender.frameId !== 0) return null;
        let url;
        try { url = new URL(sender.url); } catch { return null; }
        if (url.username || url.password) return null;
        if (url.protocol === "chrome-extension:" && url.host === chrome.runtime.id) {
            if (sender.origin && sender.origin !== "chrome-extension://" + chrome.runtime.id) return null;
            if (url.pathname === "/fixture.html") return "fixture";
            if (url.pathname === "/dashboard.html") return "dashboard";
            if (url.pathname === "/popup.html") return "popup";
            return null;
        }
        if (url.protocol !== "https:" || url.origin !== "https://www.google.com" || url.pathname !== "/search" ||
            sender.frameId !== 0 || (sender.origin && sender.origin !== url.origin)) return null;
        const query = url.searchParams.get("q")?.trim().toLowerCase();
        if (!query) return null;
        return query === "my watchlist" ? "embedded" : "result";
    }

    function rejection(message, sender) {
        const source = scope(sender);
        const action = message.action;
        if (!source) return "FORBIDDEN";
        if (typeof action !== "string" || !Object.hasOwn(fields, action)) return "UNKNOWN";
        if (!actions[source].includes(action)) return "FORBIDDEN";
        const payload = fields[action];
        if (Object.keys(message).length !== payload.length + 2 ||
            !payload.every(name => Object.hasOwn(message, name))) return "INVALID";
        if (payload.includes("id") && (typeof message.id !== "string" ||
            !/^(movie|tv):[1-9]\d{3}:[\s\S]+$/.test(message.id))) return "INVALID";
        if (payload.includes("media") && (!message.media || typeof message.media !== "object" ||
            Array.isArray(message.media))) return "INVALID";
        if (action === "RESTORE" && (!message.record || typeof message.record !== "object" ||
            Array.isArray(message.record))) return "INVALID";
        // Identity, timestamps, media fields and transitions belong to the domain.
        return null;
    }

    function failureCode(error, action) {
        if (error?.code === "UNREADABLE" || error?.code === "MISSING") return error.code;
        if (error?.name === "QuotaExceededError" || /quota|no space|storage is full/i.test(error?.message || "")) {
            return "QUOTA";
        }
        if (action === "LIST" || action === "IS_SAVED") return "READ_FAILED";
        if (action === "OPEN_DASHBOARD") return "OPEN_FAILED";
        if (error instanceof TypeError) return "INVALID";
        return "WRITE_FAILED";
    }

    return { rejection, failureCode };
})();
