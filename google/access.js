// No URL or panel inspection until the trusted worker confirms Google consent.
// A listener receives only extension storage events, never page messages.
(() => {
    let revision = 0;
    function stop() {
        revision++;
        sessionTicket = null;
        stopGoogle();
    }
    async function check() {
        stop();
        const stamp = revision;
        try {
            const reply = await chrome.runtime.sendMessage({channel:"access",action:"CHECK"});
            if (stamp !== revision || !reply?.ok || !reply.result) return;
            sessionTicket = reply.result;
            startGoogle();
        } catch {
            if (stamp === revision) stop();
        }
    }
    chrome.storage.onChanged.addListener((changes, area) => {
        if (area === "local" && Object.hasOwn(changes, "stubbyAccess")) check();
    });
    window.addEventListener("pagehide", stop);
    window.addEventListener("pageshow", e => { if (e.persisted) check(); });
    check();
})();
