// Only an existing encrypted 0.4.0 profile needs a conversion screen.
(() => {
    const el = id => document.getElementById(id);
    const shell = document.querySelector(".shell");
    const form = el("access-form"), toggle = el("allow-google");
    const welcome = el("welcome"), dialog = el("preferences");
    const choices = [el("enable-search"), el("local-only")];
    let generation = 0, started = false, busy = false;
    async function send(action, data = {}) {
        const reply = await chrome.runtime.sendMessage({channel:"access",action,...data});
        if (!reply?.ok) throw new Error(reply?.code);
        return reply.result;
    }
    function error(text) {
        el("access-error").textContent = text;
        el("access-error").hidden = !text;
    }
    function showGoogle(enabled) {
        if (!toggle) return;
        toggle.checked = enabled;
        toggle.disabled = false;
        el("access-state").textContent = enabled ? "Enabled until you switch it off." : "Off. Your watchlist still works here.";
    }
    function reset(text) {
        welcome.hidden = true;
        form.reset();
        form.hidden = true;
        el("access-title").textContent = text;
        el("retry-access").hidden = false;
    }
    async function check() {
        const stamp = ++generation;
        error("");
        try {
            const state = await send("STATE");
            if (stamp !== generation) return;
            if (state.mode === "convert") {
                el("access-title").textContent = "Convert your beta list";
                el("retry-access").hidden = true;
                form.hidden = false;
                if (!busy) el("phrase").focus();
                return;
            }
            if (state.mode !== "local") throw new Error();
            form.reset();
            form.hidden = true;
            if (state.welcome && !started) {
                el("access-title").textContent = "Welcome to Stubby";
                el("retry-access").hidden = true;
                welcome.hidden = false;
                return;
            }
            const firstChoice = !welcome.hidden;
            welcome.hidden = true;
            el("access").hidden = true;
            shell.hidden = false;
            showGoogle(state.google);
            if (!started) {
                started = true;
                startWatchlistPage();
                if (firstChoice && !location.hash) el("page-title").focus();
            }
        } catch {
            if (stamp !== generation) return;
            if (started) {
                if (toggle) el("access-state").textContent = "Check Google access. Reload Stubby.";
            }
            else reset("Could not open Stubby");
        }
    }
    async function choose(enabled, initial) {
        const controls = initial ? choices : [toggle];
        for (const control of controls) control.disabled = true;
        ++generation;
        try {
            await send("GOOGLE",{enabled,initial});
            await check();
        } catch {
            await check();
            if (!started) error("Could not save your choice. Please retry.");
            else if (!initial) el("access-state").textContent = "Change failed. Check access before searching.";
        } finally {
            for (const control of controls) control.disabled = false;
        }
    }
    choices[0].addEventListener("click", () => choose(true,true));
    choices[1].addEventListener("click", () => choose(false,true));
    if (dialog) {
        el("settings").addEventListener("click", () => dialog.showModal());
        el("close-settings").addEventListener("click", () => dialog.close());
        toggle.addEventListener("change", () => choose(toggle.checked,false));
    }
    form.addEventListener("submit", async event => {
        event.preventDefault();
        if (busy || !el("accept-local").checked) return;
        const phrase = el("phrase").value;
        el("phrase").value = "";
        busy = true;
        for (const control of form.elements) control.disabled = true;
        error("");
        try {
            await send("CONVERT",{phrase,accepted:true});
            await check();
        } catch (failure) {
            if (!form.hidden) error(failure.message === "QUOTA" ?
                "Not enough storage. Keep this profile intact." :
                "Conversion failed. Check the passphrase. Keep this profile intact and retry.");
        } finally {
            busy = false;
            for (const control of form.elements) control.disabled = false;
            if (!form.hidden) el("phrase").focus();
        }
    });
    el("cancel-access").addEventListener("click", () => {
        ++generation;
        error("");
        reset("Conversion cancelled");
    });
    el("retry-access").addEventListener("click", check);
    chrome.storage.onChanged.addListener((changes, area) => {
        if (area !== "local") return;
        if (Object.hasOwn(changes,"stubbyVault") || Object.hasOwn(changes,"stubbyGoogle")) check();
    });
    window.addEventListener("pagehide", () => { shell.hidden = true; form.reset(); });
    window.addEventListener("pageshow", e => { if (e.persisted) location.reload(); });
    check();
})();
