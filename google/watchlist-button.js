// One instance per accepted result. Its state and pending reads belong to that result.
function createWatchlistAction({ media, fields, key, confirmYear, manualTitle }) {
    const displayTitle = manualTitle ?? media.title;
    let selected = media;
    const query = getSearchQuery();
    const { title, header } = fields;
    const host = document.createElement("span");
    host.id = "watchlist-action";
    const unbindTheme = bindGoogleTheme(host);
    const shadow = host.attachShadow({ mode: "open" });
    const style = document.createElement("style");
    style.textContent = `
        :host { all: initial; display: inline-flex; align-self: center; flex: 0 0 auto;
            max-inline-size: 100%; vertical-align: middle; }
        :host([data-layout="below"]) { display: flex; margin-block: 8px 2px; }
        button {
            box-sizing: border-box; display: inline-flex; align-items: center;
            justify-content: center; gap: 7px; padding: 7px 13px;
            min-height: 34px; max-width: 100%; border-radius: 5px;
            background: #a2330d; color: #fffaf3; border: 1px solid transparent;
            font: 600 13px/18px Arial, sans-serif; cursor: pointer;
            text-align: center; overflow-wrap: anywhere;
        }
        button::before {
            content: ""; display: block; flex: none; width: 12px; height: 15px;
            background: currentColor;
            clip-path: polygon(0 0,100% 0,100% 100%,50% 73%,0 100%);
        }
        button[data-state="saved"] { color: #842c0b; background: #fff1df; border-color: #cc805c; }
        button[data-state="saved"]::before {
            clip-path: polygon(0 50%,15% 37%,39% 59%,85% 15%,100% 28%,39% 85%);
        }
        button[data-state="error"] { color: #8a211f; background: #ffedec; border-color: #cf918f; }
        button:enabled:hover { filter: brightness(1.12); }
        button:disabled { cursor: default; }
        button[aria-busy="true"] { cursor: progress; }
        button:focus-visible { outline: 2px solid #e05a2b; outline-offset: 3px; }
        [role="status"] { position: absolute; width: 1px; height: 1px;
            clip-path: inset(50%); overflow: hidden; white-space: nowrap; }
        :host([data-manual]) { align-items: center; flex-wrap: wrap; gap: 8px;
            font: 13px/1.4 system-ui, sans-serif; color: #38261d; }
        :host([data-manual][data-theme="dark"]) { color: #f2ece1; }
        .release-year { box-sizing: border-box; width: 78px; min-height: 34px; padding: 6px 9px;
            border: 1px solid #927e69; border-radius: 4px; background: #fffdf7; color: #231d16;
            font: 14px/1.4 system-ui, sans-serif; font-variant-numeric: tabular-nums; }
        :host([data-theme="dark"]) .release-year { background: #1a1815; color: #f2ece1; }
        .release-year:focus-visible { outline: 2px solid #e05a2b; outline-offset: 2px; }
        .year-error:empty { display: none; }
        .year-error:not(:empty) { flex-basis: 100%; }
        :host([data-theme="dark"]) button { color: #11100e; background: #e05a2b; }
        :host([data-theme="dark"]) button[data-state="saved"] { background: #38261d; color: #f2ece1; border-color: #ae5c3c; }
        :host([data-theme="dark"]) button[data-state="error"] { background: #482527; color: #ffd5d0; border-color: #ad6767; }
    `;
    const button = document.createElement("button");
    button.type = "button";
    button.id = "watchlist-add-button";
    const status = document.createElement("span");
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");
    shadow.append(style);
    const year = manualTitle ? document.createElement("input") : null;
    const error = manualTitle ? document.createElement("span") : null;
    if (year) {
        host.dataset.manual = "true";
        const label = document.createElement("label");
        label.htmlFor = "release-year";
        label.textContent = "Release year";
        year.id = year.className = "release-year";
        year.inputMode = "numeric";
        year.placeholder = "YYYY";
        year.autocomplete = "off";
        year.value = "";
        error.id = error.className = "year-error";
        error.setAttribute("role", "alert");
        year.setAttribute("aria-describedby", error.id);
        year.addEventListener("input", () => {
            if (year.disabled) return;
            error.textContent = "";
            year.setAttribute("aria-invalid", "false");
            if (selected) {
                selected = undefined;
                ++readVersion;
                display("ready");
            }
        });
        year.addEventListener("keydown", event => {
            event.stopPropagation();
            if (event.key !== "Enter" || event.isComposing) return;
            event.preventDefault();
            if (!event.repeat) return activate(event);
        });
        shadow.append(label, year);
    }
    shadow.append(button, status);
    if (error) shadow.append(error);

    let state;
    let readVersion = 0;
    let refreshAfterSave = false;

    // Insert a sibling. Adding text inside Google's heading would change the
    // detected title. If a row is crowded, use the space below the metadata.
    function place() {
        const row = title.parentElement;
        if (!row || !header.isConnected) return;
        const css = getComputedStyle(row);
        const gap = css.columnGap?.endsWith("px") ? Number.parseFloat(css.columnGap) || 0 : 0;
        const spacing = Math.max(10, gap);
        const room = Math.min(header.parentElement?.clientWidth || header.clientWidth,
            window.innerWidth - title.getBoundingClientRect().left);
        const inline = !year && row !== header && css.display.includes("flex") &&
            css.flexDirection === "row" && !row.closest('a,button,[role="button"]') &&
            title.scrollWidth + 200 + spacing <= room;
        if (inline) {
            host.dataset.layout = "beside";
            host.style.marginInlineStart = (spacing - gap) + "px";
            if (title.nextElementSibling !== host) title.after(host);
            // The header can be narrower than the column, e.g. when Google
            // adds more controls. Check the actual layout after inserting.
            if (row.scrollWidth <= row.clientWidth + 1 &&
                title.scrollWidth <= title.clientWidth + 1) return;
        }
        host.dataset.layout = "below";
        host.style.marginInlineStart = "";
        if (host.parentElement !== header) header.append(host);
    }

    function live() {
        return host.isConnected && button.isConnected && (!year || year.isConnected) &&
            query === getSearchQuery();
    }

    function matches(match) {
        return live() && key === match.key && manualTitle === match.manualTitle && confirmYear === match.confirmYear &&
            title === match.fields.title &&
            header === match.fields.header && fields.subtitle === match.fields.subtitle &&
            (host.dataset.layout === "beside" ? title.nextElementSibling === host : host.parentElement === header);
    }

    function display(next) {
        const labels = {
            checking: "Checking watchlist…",
            chooseYear: "Use " + media?.year + " edition?",
            ready: confirmYear ? "Add " + media.year + " to Watchlist" : "Add to Watchlist",
            saving: "Saving…",
            saved: confirmYear || year ? selected?.year + " · Added to Watchlist" : "Added to Watchlist",
            readError: "Check failed · Retry", saveError: "Save failed · Retry",
            quotaError: "Storage full · Retry", recordError: "Unreadable entry · Recheck",
            connectionError: "Check status · Retry"
        };
        state = next;
        button.textContent = labels[next];
        button.dataset.state = next.endsWith("Error") ? "error" : next;
        button.disabled = ["checking", "saving", "saved"].includes(next);
        button.setAttribute("aria-busy", String(next === "checking" || next === "saving"));
        if (year) year.disabled = button.disabled;
        button.setAttribute("aria-label", labels[next] + " — " + displayTitle);
        status.textContent = displayTitle + " — " + labels[next];
    }

    async function refresh() {
        if (!selected) {
            if (state !== "ready") display("ready");
            return;
        }
        // The write can trigger storage.onChanged before its promise settles.
        if (state === "saving") {
            refreshAfterSave = true;
            return;
        }
        const version = ++readVersion;
        try {
            const saved = await isMediaSaved(selected);
            if (version === readVersion && live()) {
                display(saved ? "saved" : confirmYear ? "chooseYear" : "ready");
            }
        } catch (error) {
            if (version === readVersion && live()) {
                display(error.code === "UNREADABLE" ? "recordError" : "readError");
            }
        }
    }

    // A held Enter key or the second half of a double-click is one gesture.
    if (confirmYear) button.addEventListener("keydown", event => {
        if (event.key === "Enter" && event.repeat) event.preventDefault();
    });

    button.addEventListener("click", activate);
    async function activate(event) {
        event.stopPropagation();
        if (button.disabled || event.isTrusted === false || (confirmYear && event.detail > 1)) return;
        const current = currentPageMatch();
        if (!current || !matches(current)) return scheduleReconcile();
        // Choosing the visible year never writes. A separate Add must pass
        // the same live query, edition and node checks again.
        if (state === "chooseYear") return display("ready");
        if (["readError", "recordError", "connectionError"].includes(state)) {
            display("checking");
            return refresh();
        }
        if (year) {
            try {
                selected = WatchlistCollection.manualInput(current.manualTitle, year.value, "movie");
                year.value = String(selected.year);
                year.setAttribute("aria-invalid", "false");
                error.textContent = "";
            } catch (invalid) {
                error.textContent = invalid.message;
                year.setAttribute("aria-invalid", "true");
                year.focus({ preventScroll: true });
                return;
            }
        }
        ++readVersion;
        display("saving");
        try {
            // false means another tab already saved this ID. Either outcome
            // now refers to an existing entry. Never reset its watch status.
            await saveMedia(current.media ?? selected);
            if (live()) display("saved");
        } catch (error) {
            // If the reply was lost the write might already have happened.
            // Check before offering Add again.
            if (live()) {
                if (error.code === "UNAVAILABLE") display("connectionError");
                else if (error.code === "UNREADABLE") display("recordError");
                else if (error.code === "QUOTA") display("quotaError");
                else display("saveError");
            }
        } finally {
            if (refreshAfterSave && live()) {
                refreshAfterSave = false;
                await refresh();
            }
        }
    }

    display(year ? "ready" : "checking");
    place();
    // The page observer sees host removal, but not changes inside a shadow root.
    const inside = new MutationObserver(scheduleReconcile);
    inside.observe(shadow, { childList: true });
    return {
        get key() { return key ?? (selected && "media:" + generateMediaId(selected)); },
        matches, refresh, place,
        destroy() {
            ++readVersion;
            unbindTheme?.();
            inside.disconnect();
            host.remove();
        }
    };
}
