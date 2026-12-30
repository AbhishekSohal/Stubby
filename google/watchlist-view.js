// The embedded list lives in its own shadow root. Only the extension's
// container is moved or removed. Google's result nodes are never replaced.
function createWatchlistView() {
    const host = document.createElement("section");
    host.id = "watchlist-container";
    host.setAttribute("aria-label", "My Watchlist");
    const unbindTheme = bindGoogleTheme(host);
    const shadow = host.attachShadow({ mode: "open" });
    const style = document.createElement("style");
    style.textContent = `

        :host {
            all:initial; display:block; box-sizing:border-box; margin:10px 0 24px;
            width:100%; max-width:560px; min-width:0;
            font:14px/1.45 system-ui,sans-serif; font-variant-numeric:tabular-nums;
        }
        :host {
            color-scheme: light;
            --canvas: #f9f6ee; --paper: #fffdf7; --soft: #f4ece0; --ink: #231d16;
            --muted: #635b50; --line: #ded6c9; --strong: #aa9d8a;
            --brand: #a2330d; --on-brand: #fffaf3; --ring: #ba410e;
            --plan: #35536b; --plan-bg: #e0eaf2;
            --active: #774d08; --active-bg: #fbe9c6;
            --done: #2f6440; --done-bg: #deedda;
            --danger: #9a271e; --danger-bg: #fce4db;
            --serif: "Instrument Serif", Georgia, "Iowan Old Style", "Palatino Linotype", serif;
            --sans: system-ui, -apple-system, "Segoe UI", sans-serif;
            --mono: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
            --grain: #31190008;
        }
        :host([data-theme="dark"]) {
            color-scheme: dark;
            --canvas: #11100e; --paper: #1a1815; --soft: #1e1b17; --ink: #f2ece1;
            --muted: #9e988c; --line: #2e2a24; --strong: #433d35;
            --brand: #e05a2b; --on-brand: #11100e; --ring: #e05a2b;
            --plan: #8ca6be; --plan-bg: #252a2e;
            --active: #e5a93b; --active-bg: #362b1a;
            --done: #78b186; --done-bg: #222b20;
            --danger: #f39a7a; --danger-bg: #382019;
            --grain: #ffffff08;
        }
        * { box-sizing:border-box; }
        [hidden] { display:none !important; }

        h2,h3,p { margin:0; }
        .watchlist { background:var(--canvas); color:var(--ink); border:1px solid var(--strong);
            border-radius:8px; overflow-wrap:anywhere; }
        .heading,.media-row,.actions,.message,.error,.footer,.undo-bar {
            display:flex; align-items:center; flex-wrap:wrap; gap:8px; }
        .heading,.media-row,.footer { justify-content:space-between; }
        .heading { padding:15px 16px 4px; }
        h2 { font:400 25px/1.15 var(--serif); letter-spacing:-.5px; }
        h3 { font-size:15px; font-weight:600; line-height:1.35; }
        .summary,.details,.empty,.footer { color:var(--muted); font-size:12px; }
        .summary-row { display:flex; flex-wrap:wrap; align-items:baseline; justify-content:space-between;
            gap:4px 10px; padding:0 16px 14px; }
        .preview-count { color:var(--muted); font:12px/1.45 var(--mono); }
        .details { margin-top:4px; font:12px/1.5 var(--mono); }
        .media-row,.empty,.footer,.undo-bar { padding:13px 16px; border-top:1px solid var(--line); }
        .media-row:hover { background:var(--soft); }
        .media-info { min-width:0; flex:1 1 195px; }
        .actions { min-width:0; gap:5px; }
        .unreadable { padding:0 12px; }
        .record-warning { padding:9px 16px; margin:0; font-size:13px;
            color:var(--active); background:var(--active-bg); }
        .message:not(:empty),.error:not(:empty) { color:var(--danger); padding:0 16px 12px; }
        .footer,.undo-bar { padding:9px 16px; background:var(--paper); }
        .footer { min-height:45px; border-radius:0 0 8px 8px; }
        .undo-bar { position:sticky; top:88px; z-index:2; border-bottom:1px solid var(--line); }
        .media-row { scroll-margin-block-start:155px; }
        .undo-text { flex:1 1 160px; }
        button,select { padding:6px; min-height:33px; max-width:100%; font:600 12px/1.45 var(--sans);
            cursor:pointer; border:1px solid transparent; border-radius:4px; background:transparent;
            color:var(--brand); overflow-wrap:anywhere; }
        button:hover { border-color:currentColor; }
        button:focus-visible,select:focus-visible { outline:2px solid var(--ring); outline-offset:2px; }
        button:disabled,select:disabled { opacity:.7; cursor:progress; }
        .remove,.dismiss { color:var(--muted); font-weight:500; }
        .remove:hover,.confirm { color:var(--danger); }
        .confirm { background:var(--danger-bg); }
        .expand { border:1px solid var(--line); padding:6px 10px; }

        .picker { --tone:var(--plan); --tint:var(--plan-bg); position:relative; color:var(--tone); }
        .picker[data-status="watching"] { --tone:var(--active); --tint:var(--active-bg); }
        .picker[data-status="watched"] { --tone:var(--done); --tint:var(--done-bg); }
        .picker::before,.picker::after { content:""; position:absolute; top:50%; pointer-events:none; }
        .picker::before { left:10px; transform:translateY(-50%); width:6px; height:6px; border-radius:50%; background:currentColor; }
        .picker::after { right:10px; width:6px; height:6px; border:solid currentColor; border-width:0 1px 1px 0; transform:translateY(-70%) rotate(45deg); }
        .status-select {
            appearance:none; background:var(--tint); border:1px solid color-mix(in srgb,var(--tone) 38%,transparent);
            color:var(--tone); min-height:33px; padding:6px 23px; font-size:12px; font-weight:550;
        }
        @media (pointer:coarse) { button,select { min-height:44px; } }
    `;

    const { element, statusControl, setStatus } = WatchlistControls;
    let snapshot = null;
    let lastReadFailed = false;
    const undo = WatchlistControls.undoBar(() => snapshot, refresh, connected);
    const panel = element("div", "watchlist");
    const heading = element("div", "heading");
    const title = element("h2", "", "My Watchlist");
    title.tabIndex = -1;
    const open = makeButton("Open dashboard ↗", "open", async () => {
        open.disabled = true;
        message.replaceChildren();
        try {
            await openDashboardFromGoogle();
        } catch {
            if (connected()) message.textContent = "Could not open the dashboard. Try again.";
        } finally {
            open.disabled = false;
        }
    });
    heading.append(title, open);
    const summary = element("p", "summary", "Loading watchlist…");
    summary.setAttribute("role", "status");
    const summaryRow = element("div", "summary-row");
    const preview = element("span", "preview-count");
    preview.hidden = true;
    summaryRow.append(summary, preview);
    const message = element("div", "message");
    message.setAttribute("role", "alert");
    const error = element("div", "error");
    error.setAttribute("role", "alert");
    const notice = element("p", "record-warning");
    notice.setAttribute("role", "status");
    notice.hidden = true;
    const rows = element("div", "rows");
    rows.id = "titles";
    const footer = element("div", "footer");
    const expand = makeButton("Expand watchlist", "expand", () => {
        expanded = !expanded;
        render(snapshot);
        if (!expanded) title.scrollIntoView?.({ block: "nearest" });
    });
    expand.setAttribute("aria-controls", rows.id);
    expand.hidden = true;
    const privacy = element("span", "", "Saved locally · This page can read displayed titles");
    footer.append(privacy, expand);
    panel.append(heading, summaryRow, error, notice, message, undo.bar, rows, footer);
    shadow.append(style, panel);

    const previewSize = 3;
    let skipped = 0;
    let expanded = false;
    let renderVersion = 0;
    let controls = new Map();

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
            if (event.isTrusted !== false && !button.disabled && !button.hidden && button.isConnected && connected()) return handler();
        });
        return button;
    }

    function createRow(media) {
        const row = element("article", "media-row");
        const info = element("div", "media-info");
        const name = element("h3", "", media.title);
        const details = element("p", "details", WatchlistCollection.describe(media));
        info.append(name, details);
        const actions = element("div", "actions");
        const { picker, select } = statusControl();
        setStatus({ picker, select }, media.status);
        select.setAttribute("aria-label", "Watch status for " + media.title + " (" + media.year + ")");
        function dismiss() {
            if (!connected()) return;
            confirmRemoval(false);
            remove.focus({ preventScroll: true });
        }
        const cancel = makeButton("Cancel", "cancel", dismiss);
        const remove = makeButton("Remove", "remove", () => {
            if (cancel.hidden) {
                confirmRemoval(true);
                cancel.focus({ preventScroll: true });
                return;
            }
            confirmRemoval(false);
            remove.focus({ preventScroll: true });
            return removeEntry();
        });
        WatchlistControls.bindRemovalEscape(actions, cancel, remove, dismiss);
        function confirmRemoval(value) {
            picker.hidden = value;
            cancel.hidden = !value;
            remove.textContent = value ? "Remove now" : "Remove";
            remove.className = value ? "confirm" : "remove";
            remove.setAttribute("aria-label", remove.textContent + " — " + media.title);
        }

        async function removeEntry() {
            message.replaceChildren();
            select.disabled = remove.disabled = true;
            try {
                const removed = await removeMedia(media.id);
                if (!connected()) return;
                if (removed) undo.offer(removed);
                if (snapshot.some(entry => entry.id === media.id)) await refresh();
            } catch (reason) {
                if (!connected()) return;
                if (reason.code === "MISSING" || lastReadFailed) await refresh();
                if (connected()) message.textContent = WatchlistControls.failureText(reason,
                    "Could not update this title. Try again.");
            } finally {
                select.disabled = remove.disabled = false;
            }
        }

        // Keep the native select focused for successive arrow keys. The worker
        // orders writes. Only the latest edit owns this row's pending display.
        let pendingStatus = null;
        select.addEventListener("change", async event => {
            if (select.disabled || picker.hidden || !row.isConnected || !connected()) return;
            if (event.isTrusted === false) {
                setStatus({ picker, select }, pendingStatus?.value ?? media.status);
                return;
            }
            const before = media;
            const edit = { value: select.value };
            const current = () => pendingStatus === edit && row.isConnected && connected();
            pendingStatus = edit;
            picker.dataset.status = edit.value;
            select.setAttribute("aria-busy", "true");
            remove.disabled = true;
            message.replaceChildren();
            try {
                await updateMediaStatus(before.id, edit.value);
                // A no-op write may have no notification. Reuse a matching fresh read.
                if (current() && (media === before || media.status !== edit.value)) await refresh();
                if (current() && !lastReadFailed) setStatus({ picker, select }, media.status);
            } catch (reason) {
                if (!current()) return;
                // Earlier writes may have succeeded even if this one failed.
                await refresh();
                if (current()) {
                    setStatus({ picker, select }, media.status);
                    message.textContent = WatchlistControls.failureText(reason, "Could not update this title. Try again.");
                }
            } finally {
                if (pendingStatus === edit) {
                    pendingStatus = null;
                    remove.disabled = false;
                    select.setAttribute("aria-busy", "false");
                }
            }
        });
        confirmRemoval(false);
        function update(next) {
            const old = media;
            media = next;
            const renamed = old.title !== media.title || old.year !== media.year;
            if (renamed) {
                name.textContent = media.title;
                select.setAttribute("aria-label", "Watch status for " + media.title + " (" + media.year + ")");
            }
            if (old.seasons !== media.seasons || old.duration !== media.duration ||
                old.type !== media.type || old.year !== media.year) {
                details.textContent = WatchlistCollection.describe(media);
            }
            if (renamed || !cancel.hidden) confirmRemoval(false);
            if (!pendingStatus && (old.status !== media.status || select.value !== media.status ||
                picker.dataset.status !== media.status)) {
                setStatus({ picker, select }, media.status);
            }
        }
        actions.append(picker, cancel, remove);
        row.append(info, actions);
        return { id: media.id, row, select, remove, cancel, update };
    }

    function render(entries) {
        const focused = shadow.activeElement;
        const old = [...controls.values()];
        const index = focused ? old.findIndex(c => [c.select, c.cancel, c.remove].includes(focused)) : -1;
        const previous = old[index];
        const counts = WatchlistCollection.totals(entries);
        notice.hidden = !skipped;
        notice.textContent = WatchlistControls.warning(skipped);
        summary.textContent = !entries.length && skipped ? "No readable titles" : [
            entries.length + (entries.length === 1 ? " title" : " titles"),
            counts.plan_to_watch + " to watch", counts.watching + " watching", counts.watched + " watched"
        ].join(" · ");
        if (entries.length <= previewSize) expanded = false;
        expand.hidden = entries.length <= previewSize;
        expand.textContent = expanded ? "Collapse watchlist" : "Expand watchlist";
        expand.setAttribute("aria-expanded", String(expanded));
        const visible = expanded ? entries : entries.slice(0, previewSize);
        preview.hidden = visible.length === entries.length;
        preview.textContent = preview.hidden ? "" : "Showing " + visible.length + " of " + entries.length;
        // Reuse the controls for the same saved ID. A status edit changes
        // neither membership nor order, so leave the container attached.
        const next = new Map();
        let reorder = visible.length !== old.length;
        for (const entry of visible) {
            let control = controls.get(entry.id);
            if (control) control.update(entry);
            else control = createRow(entry);
            if (old[next.size] !== control) reorder = true;
            next.set(entry.id, control);
        }
        controls = next;
        if (visible.length) {
            if (reorder) rows.replaceChildren(...Array.from(controls.values(), c => c.row));
        } else if (skipped) {
            const state = element("div", "unreadable");
            state.append(makeButton("Check again", "retry", refresh));
            rows.replaceChildren(state);
        } else rows.replaceChildren(element("p", "empty",
            "Choose Add to Watchlist on a movie or TV show, or use + Add title on the dashboard. " +
            "Search for “my watchlist” to return here."));

        // Never take focus from Google's search box.
        if (previous) {
            const same = controls.get(previous.id);
            const nearby = controls.get(visible[Math.min(index, visible.length - 1)]?.id);
            const target = same && previous.remove === focused ? same.remove : (same || nearby)?.select;
            (target || title).focus({ preventScroll: true });
        } else if (focused === expand && expand.hidden) {
            title.focus({ preventScroll: true });
        }
    }

    async function refresh() {
        const version = ++renderVersion;
        try {
            const result = await getWatchlistSnapshot();
            if (version !== renderVersion || !connected()) return;
            const retryFocused = shadow.activeElement?.className === "retry";
            snapshot = WatchlistCollection.query(result.entries);
            skipped = result.skipped;
            lastReadFailed = false;
            error.replaceChildren();
            message.replaceChildren();
            render(snapshot);
            if (retryFocused) title.focus({ preventScroll: true });
        } catch (reason) {
            if (version !== renderVersion || !connected()) return;
            lastReadFailed = true;
            if (!snapshot) summary.textContent = "Watchlist unavailable";
            const retry = makeButton("Retry", "retry", refresh);
            const text = snapshot ? "Could not refresh. Showing the last list." : "Could not load the watchlist.";
            const info = WatchlistControls.failureText(reason, "");
            error.replaceChildren(element("span", "", [text, info].filter(Boolean).join(" ")), retry);
        }
    }

    place();
    const inside = new MutationObserver(scheduleReconcile);
    inside.observe(shadow, { childList: true });
    return { connected, place, refresh, destroy() {
        ++renderVersion;
        unbindTheme?.();
        inside.disconnect();
        host.remove();
    } };
}
