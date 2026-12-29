// The embedded list lives in its own shadow root. Only the extension's
// container is moved or removed. Google's result nodes are never replaced.
function createWatchlistView() {
    const host = document.createElement("section");
    host.id = "watchlist-container";
    host.setAttribute("aria-label", "My Watchlist");
    const shadow = host.attachShadow({ mode: "open" });
    const style = document.createElement("style");
    style.textContent = `
        :host {
            all: initial; display: block; box-sizing: border-box;
            width: 100%; max-width: 760px; min-width: 0; margin: 8px 0 24px;
            font: 14px/1.45 Arial, sans-serif;
            --paper:#fff; --ink:#162e2b; --soft:#536664; --line:#d9e4df;
            --accent:#145b4b; --on-accent:#fff; --tint:#e5f4ed; --red:#a52e35;
            --plan:#225989; --watching:#835407;
        }
        @media (prefers-color-scheme:dark) {
            :host {
                --paper:#202b34; --ink:#f0f5f8; --soft:#b6c6d2; --line:#3b4c59;
                --accent:#86dfbd; --on-accent:#102e25; --tint:#25473e; --red:#ffaaa7;
                --plan:#9ec8ff; --watching:#ffd288;
            }
        }
        * { box-sizing:border-box; }
        .watchlist { padding: 0 18px; background:var(--paper); color:var(--ink);
            border:1px solid var(--line); border-radius:18px; overflow-wrap:anywhere; }
        .heading,.media-row,.actions,.message { display:flex; align-items:center; flex-wrap:wrap; }
        .heading { gap:10px; padding:18px 0 5px; }
        .bookmark { background:var(--accent); width:15px; height:20px; flex:none;
            clip-path:polygon(0 0,100% 0,100% 100%,50% 74%,0 100%); }
        h2,h3,p { margin:0; }
        h2 { font-size:21px; line-height:1.2; letter-spacing:-.4px; }
        h3 { font-size:16px; line-height:1.35; margin:0 0 4px; }
        .summary,.details,.empty { color:var(--soft); font-size:13px; }
        .summary { padding:2px 0 15px; }
        .message { color:var(--red); gap:10px; }
        .message:not(:empty),.empty { padding-bottom:16px; }
        .media-row { border-top:1px solid var(--line); padding:15px 0; gap:12px; }
        .media-info { min-width:0; flex:1 1 215px; }
        .status { color:var(--plan); font-size:12px; font-weight:600; margin-top:5px; }
        .status::before { content:""; width:7px; height:7px; border-radius:50%;
            background:currentColor; display:inline-block; vertical-align:1px; margin-right:6px; }
        .watching { color:var(--watching); }
        .watched { color:var(--accent); }
        .actions { gap:8px; min-width:0; }
        button { padding:8px 12px; min-height:36px; max-width:100%; font:600 13px/18px Arial,sans-serif;
            cursor:pointer; border:1px solid transparent; border-radius:20px;
            background:var(--tint); color:var(--accent); overflow-wrap:anywhere; }
        button:hover { border-color:currentColor; }
        button:focus-visible { outline:3px solid #4285f4; outline-offset:2px; }
        button:disabled { opacity:.65; cursor:progress; }
        .remove { background:transparent; color:var(--red); }
        .confirm { background:var(--red); color:var(--paper); }
        @media (pointer:coarse) { button { min-height:44px; } }
    `;

    // Use textContent for all titles, including names containing markup.
    function element(tag, className, text = "") {
        const node = document.createElement(tag);
        node.className = className;
        node.textContent = text;
        return node;
    }

    const panel = element("div", "watchlist");
    const heading = element("div", "heading");
    const title = element("h2", "", "My Watchlist");
    title.tabIndex = -1;
    heading.append(element("span", "bookmark"), title);
    const summary = element("p", "summary", "Loading watchlist…");
    summary.setAttribute("role", "status");
    const message = element("div", "message");
    message.setAttribute("role", "alert");
    const rows = element("div", "rows");
    panel.append(heading, summary, message, rows);
    shadow.append(style, panel);

    let renderVersion = 0;
    let hasLoaded = false;
    let controls = [];

    function place() {
        const results = document.getElementById("search") || document.getElementById("rso");
        if (results) {
            if (results.previousElementSibling !== host) results.before(host);
        } else {
            const column = document.getElementById("center_col") || document.body;
            if (host.parentElement !== column) column.prepend(host);
        }
    }

    function connected() {
        return host.isConnected && panel.isConnected && isWatchlistQuery(getSearchQuery());
    }

    function makeButton(label, className, handler) {
        const button = element("button", className, label);
        button.type = "button";
        button.addEventListener("click", event => {
            event.stopPropagation();
            if (!button.disabled && button.isConnected && connected()) return handler();
        });
        return button;
    }

    function createRow(media) {
        const row = element("article", "media-row");
        const info = element("div", "media-info");
        const extra = media.type === "tv" && media.seasons != null
            ? media.seasons + (media.seasons === 1 ? " season" : " seasons") : media.duration;
        const details = [media.year, media.type === "tv" ? "TV Show" : "Movie", extra]
            .filter(Boolean).join(" · ");
        const labels = { plan_to_watch: "Plan to watch", watching: "Watching", watched: "Watched" };
        info.append(element("h3", "", media.title), element("p", "details", details),
            element("p", "status " + media.status, labels[media.status]));

        const actions = element("div", "actions");
        let confirming = false;
        const watched = media.status === "watched";
        const toggleText = watched ? "Mark Unwatched" : "Mark Watched";

        // Replace the two row actions in place during removal confirmation.
        // A refresh cancels the confirmation, so a stale row cannot be used.
        function confirmRemoval(value) {
            confirming = value;
            toggle.textContent = value ? "Cancel" : toggleText;
            remove.textContent = value ? "Remove now" : "Remove";
            remove.className = value ? "confirm" : "remove";
            for (const control of [toggle, remove]) {
                control.setAttribute("aria-label", control.textContent + " — " + media.title);
            }
        }

        async function change(operation) {
            message.replaceChildren();
            toggle.disabled = remove.disabled = true;
            try {
                await operation();
                // storage.onChanged refreshes all views, including this one.
            } catch {
                if (connected() && row.isConnected) {
                    message.textContent = "Could not update this title. Try again.";
                    confirmRemoval(false);
                }
            } finally {
                toggle.disabled = remove.disabled = false;
            }
        }

        const toggle = makeButton(toggleText, "toggle", () => {
            if (confirming) return confirmRemoval(false);
            return change(() => updateMediaStatus(media.id, watched ? "plan_to_watch" : "watched"));
        });
        const remove = makeButton("Remove", "remove", () => {
            if (!confirming) {
                confirmRemoval(true);
                toggle.focus({ preventScroll: true });
                return;
            }
            return change(() => removeMedia(media.id));
        });
        confirmRemoval(false);
        controls.push({ id: media.id, toggle, remove });
        actions.append(toggle, remove);
        row.append(info, actions);
        return row;
    }

    function render(entries) {
        const focused = shadow.activeElement;
        const index = controls.findIndex(c => c.toggle === focused || c.remove === focused);
        const previous = controls[index];
        const counts = { plan_to_watch: 0, watching: 0, watched: 0 };
        for (const entry of entries) counts[entry.status]++;
        summary.textContent = [
            entries.length + (entries.length === 1 ? " title" : " titles"),
            counts.plan_to_watch + " to watch", counts.watching + " watching", counts.watched + " watched"
        ].join(" · ");
        message.replaceChildren();
        controls = [];
        entries.sort((a, b) => b.dateAdded.localeCompare(a.dateAdded) || a.id.localeCompare(b.id));
        if (entries.length) rows.replaceChildren(...entries.map(createRow));
        else rows.replaceChildren(element("p", "empty",
            "Search for a movie or TV show, then choose Add to Watchlist to save it here."));

        // Leave Google's search box alone. Restore focus only within a focused row.
        if (previous) {
            const same = controls.find(c => c.id === previous.id);
            const nearby = controls[Math.min(index, controls.length - 1)];
            const target = same && previous.remove === focused ? same.remove : (same || nearby)?.toggle;
            (target || title).focus({ preventScroll: true });
        }
    }

    async function refresh() {
        const version = ++renderVersion;
        try {
            const entries = await getWatchlist();
            if (version !== renderVersion || !connected()) return;
            render(entries);
            hasLoaded = true;
        } catch {
            if (version !== renderVersion || !connected()) return;
            if (!hasLoaded) summary.textContent = "Watchlist unavailable";
            const retry = makeButton("Retry", "retry", refresh);
            const text = hasLoaded ? "Could not refresh. Showing the last list." : "Could not load the watchlist.";
            message.replaceChildren(element("span", "", text), retry);
        }
    }

    place();
    const inside = new MutationObserver(scheduleReconcile);
    inside.observe(shadow, { childList: true });
    return { connected, place, refresh, destroy() {
        ++renderVersion;
        inside.disconnect();
        host.remove();
    } };
}
