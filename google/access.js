// No URL or panel inspection until the trusted worker confirms Google consent.
// A listener receives only extension storage events, never page messages.
(() => {
    let revision = 0;
    function stop() {
        revision++;
        sessionTicket = null;
        stopGoogle();
    }
    let suspended = false;
    let cached = null;
    async function check() {
        if (suspended) return;
        stop();
        const stamp = revision;
        try {
            const reply = await chrome.runtime.sendMessage({channel:"access",action:"CHECK"});
            if (stamp !== revision) return;
            const previous = cached;
            cached = null;
            if (!reply?.ok || !reply.result) return;
            if (previous?.ticket === reply.result) lastAcceptedPanel = previous.panel;
            sessionTicket = reply.result;
            startGoogle();
        } catch {
            if (stamp === revision) { cached = null; stop(); }
        }
    }
    chrome.storage.onChanged.addListener((changes, area) => {
        if (area !== "local" || !Object.hasOwn(changes, "stubbyGoogle")) return;
        cached = null;
        check();
    });
    window.addEventListener("pagehide", e => {
        suspended = true;
        // Retain only the detector snapshot, never a live control or pending click.
        cached = e.persisted && sessionTicket && lastAcceptedPanel
            ? {ticket:sessionTicket, panel:lastAcceptedPanel} : null;
        stop();
    });
    window.addEventListener("pageshow", e => {
        if (!e.persisted) return;
        suspended = false;
        check();
    });
    check();
})();
