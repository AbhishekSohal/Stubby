importScripts("../domain/media.js", "../repositories/chrome-watchlist-repository.js",
    "../services/watchlist-service.js", "serial-queue.js", "message-policy.js", "commands.js", "vault.js");

const queue = new SerialQueue();
const local = chrome.storage.local;
const denied = {ok:false, code:"FORBIDDEN"};
const success = result => ({ok:true, result});

// Classify without parsing a Google query. Only the two extension-owned
// top-level pages may change Google consent or convert a beta vault.
function trustedPage(sender) {
    const base = "chrome-extension://" + chrome.runtime.id;
    return (!sender.origin || sender.origin === base) &&
        [base + "/popup.html", base + "/dashboard.html"].includes(sender.url?.split("#")[0]);
}

async function handle(message, sender) {
    const page = trustedPage(sender);
    const google = sender.origin === "https://www.google.com" && sender.frameId === 0;
    const converting = (await local.getBytesInUse("stubbyVault")) > 0;
    if (converting) {
        if (!page || message.channel !== "access") return denied;
        if (message.action === "STATE") return success({mode:"convert"});
        if (message.action !== "CONVERT") return denied;
        await convertBetaList(chrome.storage, message);
        return success({mode:"local",google:false});
    }
    if (message.channel === "access") {
        if (google && message.action === "CHECK") return success(await consent());
        if (!page) return denied;
        if (message.action === "STATE") {
            const {stubbyGoogle} = await local.get("stubbyGoogle");
            return success({mode:"local", google:!!grant(stubbyGoogle),
                welcome:stubbyGoogle !== false && !grant(stubbyGoogle)});
        }
        if (message.action === "GOOGLE" && typeof message.enabled === "boolean") {
            // An older welcome screen must never overwrite a newer choice.
            if (message.initial === true) {
                const {stubbyGoogle} = await local.get("stubbyGoogle");
                if (stubbyGoogle === false || grant(stubbyGoogle)) return denied;
            }
            // Each new grant invalidates controls from earlier opt-ins.
            if (message.enabled) await local.set({stubbyGoogle:crypto.randomUUID()});
            else await local.set({stubbyGoogle:false});
            return success({mode:"local",google:message.enabled});
        }
        return denied;
    }
    if (!page && !(google && message.ticket && message.ticket === await consent())) return denied;
    const {ticket, ...command} = message;
    const code = WatchlistPolicy.rejection(command, sender);
    if (code) return {ok:false, code};
    return success(await dispatch(command, local));
}

async function consent() {
    const {stubbyGoogle} = await local.get("stubbyGoogle");
    return grant(stubbyGoogle);
}

function grant(stubbyGoogle) {
    return typeof stubbyGoogle === "string" && stubbyGoogle.length === 36 ? stubbyGoogle : null;
}

// Share adjacent identical LIST reads only across equivalent authorized senders.
// No completed result survives a command or change of consent.
let pending = null;
chrome.runtime.onMessage.addListener((message, sender, reply) => {
    if (sender?.id !== chrome.runtime.id || (sender.frameId !== undefined && sender.frameId !== 0) ||
        !["watchlist","access"].includes(message?.channel)) return;
    const list = message.channel === "watchlist" && message.action === "LIST" &&
        ((Object.keys(message).length === 3 && typeof message.ticket === "string") ||
         (Object.keys(message).length === 2 && trustedPage(sender)));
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
