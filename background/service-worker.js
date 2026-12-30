importScripts("../domain/media.js", "../repositories/chrome-watchlist-repository.js",
    "../services/watchlist-service.js", "serial-queue.js", "message-policy.js", "commands.js", "vault.js");

const queue = new SerialQueue();
const vault = makeVault(chrome.storage);
const denied = {ok:false, code:"FORBIDDEN"};
const success = result => ({ok:true, result});

// Classify without parsing a Google query. Only the two extension-owned
// top-level pages may create, unlock or lock a vault.
function trustedPage(sender) {
    const base = "chrome-extension://" + chrome.runtime.id;
    return (!sender.origin || sender.origin === base) &&
        [base + "/popup.html", base + "/dashboard.html"].includes(sender.url?.split("#")[0]);
}

async function handle(message, sender) {
    const page = trustedPage(sender);
    const google = sender.origin === "https://www.google.com" && sender.frameId === 0;
    if (message.channel === "access") {
        if (google && message.action === "CHECK") {
            const state = await vault.current();
            return success(state?.google ? state.ticket : null);
        }
        if (!page) return denied;
        if (message.action === "STATE") return success(await vault.status());
        if (message.action === "UNLOCK") return success(await vault.unlock(message));
        if (message.action === "LOCK") return success(await vault.lock());
        return denied;
    }
    const state = await vault.current();
    if (!state || state.ticket !== message.ticket || !(page || (google && state.google))) return denied;
    const {ticket, ...command} = message;
    const code = WatchlistPolicy.rejection(command, sender);
    if (code) return {ok:false, code};
    return success(await vault.withRecords(state, area => dispatch(command, area)));
}

// Share adjacent identical LIST reads only across equivalent authorized senders.
// No completed result survives a command, lock or change of consent.
let pending = null;
chrome.runtime.onMessage.addListener((message, sender, reply) => {
    if (sender?.id !== chrome.runtime.id || (sender.frameId !== undefined && sender.frameId !== 0) ||
        !["watchlist","access"].includes(message?.channel)) return;
    const list = message.channel === "watchlist" && message.action === "LIST" &&
        Object.keys(message).length === 3 && typeof message.ticket === "string";
    let task;
    if (list && pending && pending.ticket === message.ticket && pending.url === sender.url &&
        pending.origin === sender.origin && pending.frame === sender.frameId) {
        task = pending.task;
    } else {
        task = queue.run(() => handle(message, sender));
        pending = list ? {task, ticket:message.ticket, url:sender.url, origin:sender.origin, frame:sender.frameId} : null;
    }
    function finish(response) {
        if (pending?.task === task) pending = null;
        reply(response);
    }
    task.then(finish, error => {
        const code = WatchlistPolicy.failureCode(error, message.action);
        finish({ok:false, code:message.channel === "access" && code !== "QUOTA" ? "ACCESS_FAILED" : code});
    });
    return true;
});
