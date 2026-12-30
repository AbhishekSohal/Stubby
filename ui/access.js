// Extension pages only. Leave the existing UI hidden until consent and unlock.
(() => {
    const el = id => document.getElementById(id);
    const shell = document.querySelector(".shell");
    const form = el("access-form");
    let generation = 0;
    let setup = false;
    let busy = false;
    async function send(action, data = {}) {
        const reply = await chrome.runtime.sendMessage({channel:"access", action, ...data});
        if (!reply?.ok) throw new Error(reply?.code);
        return reply.result;
    }
    function error(text) {
        el("access-error").textContent = text;
        el("access-error").hidden = !text;
    }
    function reset(text) {
        form.reset();
        form.hidden = true;
        el("access-title").textContent = text;
        el("retry-access").hidden = false;
    }
    function reveal(state) {
        if (sessionTicket) return;
        sessionTicket = state.ticket;
        form.reset();
        el("access").hidden = true;
        shell.hidden = false;
        el("access-state").textContent = state.google ? "Google on" : "Local only";
        startWatchlistPage();
    }
    async function check() {
        const stamp = ++generation;
        error("");
        try {
            const state = await send("STATE");
            if (stamp !== generation) return;
            if (state.mode === "open") return reveal(state);
            setup = state.mode === "setup";
            el("access-title").textContent = setup ? "Protect your list" : "Unlock your list";
            el("unlock").textContent = setup ? "Encrypt & open" : "Unlock";
            el("migration-note").hidden = el("repeat-label").hidden = el("setup-note").hidden = !setup;
            el("repeat").required = setup;
            el("retry-access").hidden = true;
            form.reset();
            form.hidden = false;
            el("phrase").focus();
        } catch {
            if (stamp === generation) reset("Could not open Stubby");
        }
    }
    form.addEventListener("submit", async event => {
        event.preventDefault();
        if (busy) return;
        const phrase = el("phrase").value;
        if (phrase.trim().length < 12) return error("Use at least 12 characters, excluding outer spaces.");
        if (setup && el("repeat").value !== phrase) return error("The passphrases do not match.");
        if (!el("accept-local").checked) return error("Choose whether to use local storage.");
        busy = true;
        const stamp = ++generation;
        for (const control of form.elements) control.disabled = true;
        const google = el("allow-google").checked;
        el("phrase").value = el("repeat").value = "";
        error("");
        try {
            const state = await send("UNLOCK", {phrase, setup, google, accepted:true});
            if (stamp === generation) reveal(state);
        } catch (failure) {
            if (stamp !== generation) return;
            await check();
            error(failure.message === "QUOTA" ? "Not enough storage. Keep this profile intact." :
                "Could not open the list. Check the passphrase or retry. Do not remove the extension.");
        } finally {
            busy = false;
            for (const control of form.elements) control.disabled = false;
        }
    });
    el("cancel-access").addEventListener("click", () => {
        ++generation;
        error("");
        reset("Stubby is locked");
    });
    el("retry-access").addEventListener("click", check);
    el("lock").addEventListener("click", async () => {
        el("lock").disabled = true;
        try {
            await send("LOCK");
            location.reload();
        } catch {
            el("lock").disabled = false;
            el("access-state").textContent = "Lock failed. Restart Chrome.";
        }
    });
    chrome.storage.onChanged.addListener((changes, area) => {
        if (area !== "local" || !Object.hasOwn(changes, "stubbyAccess")) return;
        if (sessionTicket && changes.stubbyAccess.newValue === sessionTicket) return;
        ++generation;
        if (sessionTicket) {
            shell.hidden = true;
            sessionTicket = null;
            location.reload();
        } else check();
    });
    window.addEventListener("pagehide", () => { shell.hidden = true; form.reset(); });
    window.addEventListener("pageshow", e => { if (e.persisted) location.reload(); });
    check();
})();
