// Shared popup and dashboard controller. The snapshot is replaced only by a
// successful LIST reply. Search, sort, filters and picks are local view state.
const isPopup = document.body.dataset.page === "popup";
const POPUP_PREVIEW_SIZE = 3;
const { element, statusControl, setStatus, button } = WatchlistControls;
const byId = id => document.getElementById(id);
const list = byId("watchlist");
const summary = byId("summary");
const retry = byId("retry");
const message = byId("message");
const filters = { text: "", type: "all", status: "all", sort: "added" };
const tabs = isPopup ? {} : {
    all: "all-tab", plan_to_watch: "plan-tab", watching: "watching-tab", watched: "watched-tab"
};
const board = isPopup ? null : createFlipboard(highlight);

let rows = new Map();
let readVersion = 0;
let snapshot = null;
let lastReadFailed = false;
let skipped = 0;
const undo = isPopup ? null : WatchlistControls.undoBar(() => snapshot, refreshWatchlist);
const initialAdd = !isPopup && window.location.hash === "#add";

function renderTotals(counts, matches) {
    const total = counts.all;
    const titleCount = total + (total === 1 ? " title" : " titles");
    const text = [
        titleCount,
        counts.plan_to_watch + " to watch", counts.watching + " watching",
        counts.watched + " watched"
    ].join(" · ");
    const onlyUnreadable = !total && skipped > 0;
    const description = onlyUnreadable ? "No readable titles" : text;
    if (summary.textContent !== description) summary.textContent = description;
    byId("record-warning").hidden = skipped === 0;
    byId("record-warning").textContent = WatchlistControls.warning(skipped);
    if (isPopup) {
        const label = skipped ? total + " readable" : titleCount;
        byId("total-count").textContent = onlyUnreadable ? "—" : label;
        byId("caption").textContent = total > POPUP_PREVIEW_SIZE ? POPUP_PREVIEW_SIZE + " of " + total : "";
    } else {
        byId("total-count").textContent = onlyUnreadable ? "—" : total;
        byId("pending-count").textContent = onlyUnreadable ? "—" : counts.plan_to_watch;
        byId("watching-count").textContent = onlyUnreadable ? "—" : counts.watching;
        byId("watched-count").textContent = onlyUnreadable ? "—" : counts.watched;
        byId("caption").textContent = onlyUnreadable ? "" : matches + " of " + total +
            (skipped ? " readable" : "") + (total === 1 ? " title" : " titles");
    }
}

function report(text) {
    message.textContent = text;
    message.hidden = !text;
}

// Only the previous and new selections change, even on a long list.
// Keep the row reference so a rebuilt row with the same ID is highlighted.
let highlighted = null;
function highlight(id) {
    const next = rows.get(id) || null;
    if (highlighted === next) return;
    if (highlighted) {
        highlighted.title.setAttribute("aria-pressed", "false");
        highlighted.card.dataset.selected = "false";
    }
    if (next) {
        next.title.setAttribute("aria-pressed", "true");
        next.card.dataset.selected = "true";
    }
    highlighted = next;
}

// Lock only the row being written. Keep the subscription for other views.
async function edit(row, operation, failure) {
    if (row.busy || !row.card.isConnected) return;
    const focused = document.activeElement === row.select;
    const before = row.entry;
    row.busy = true;
    row.select.disabled = true;
    row.card.setAttribute("aria-busy", "true");
    row.remove?.setAttribute("aria-disabled", "true");
    report("");
    try {
        await operation();
    } catch (error) {
        // The last successful write may have been followed by a failed LIST.
        // Recover the actual saved value before reporting a failed reversal.
        if (error.code === "MISSING" || lastReadFailed) await refreshWatchlist();
        if (row.card.isConnected) setStatus(row, row.entry.status);
        report(WatchlistControls.failureText(error, failure));
    } finally {
        row.busy = false;
        if (row.entry !== before) setStatus(row, row.entry.status);
        row.select.disabled = false;
        row.card.setAttribute("aria-busy", "false");
        row.remove?.setAttribute("aria-disabled", "false");
        if (focused && document.activeElement === document.body) {
            const target = row.card.isConnected ? row.select : rows.values().next().value?.select;
            (target || byId("page-title")).focus({ preventScroll: true });
        }
    }
}

function removalControls(row, actions) {
    const remove = button("Remove", "remove-button", () => {
        if (row.busy) return;
        remove.hidden = row.picker.hidden = true;
        cancel.hidden = confirm.hidden = false;
        cancel.focus({ preventScroll: true });
    });
    function dismiss() {
        reset();
        remove.focus({ preventScroll: true });
    }
    const cancel = button("Cancel", "cancel-remove", dismiss);
    const confirm = button("Remove now", "confirm-remove", () => {
        if (row.busy || confirm.hidden) return;
        const { id, title } = row.entry;
        reset();
        remove.focus({ preventScroll: true });
        return edit(row, async () => {
            const removed = await removeMedia(id);
            if (removed) undo.offer(removed);
            // Check all entries, even if a filter has hidden the affected row.
            if (snapshot.some(entry => entry.id === id)) await refreshWatchlist();
        }, "Could not remove " + title + ". Try again.");
    });
    function reset() {
        cancel.hidden = confirm.hidden = true;
        remove.hidden = row.picker.hidden = false;
    }
    reset();
    Object.assign(row, { remove, confirm, cancel, reset });
    WatchlistControls.bindRemovalEscape(actions, cancel, confirm, dismiss);
    actions.append(remove, cancel, confirm);
}

function createRow() {
    const card = element("article", "media-card");
    const info = element("div", "media-info");
    const title = element(isPopup ? "h3" : "button", "media-title");
    const details = element("p", "details");
    info.append(title, details);
    const { picker, select } = statusControl();
    const actions = element("div", "actions");
    actions.append(picker);
    card.append(info, actions);

    const row = { card, title, details, picker, select, busy: false };
    select.addEventListener("change", () => {
        if (row.busy || !row.card.isConnected) return;
        const before = row.entry;
        const { id, title } = before;
        const next = select.value;
        row.picker.dataset.status = next;
        return edit(row, async () => {
            // A cached match can be stale. Only the worker can skip a redundant write.
            await updateMediaStatus(id, next);
            if (row.entry === before || row.entry.status !== next) await refreshWatchlist();
        }, "Could not update " + title + ". Try changing the status again.");
    });
    if (!isPopup) {
        title.type = "button";
        title.setAttribute("aria-pressed", "false");
        title.addEventListener("click", () => {
            board.select(row.entry.id);
            if (byId("board").getBoundingClientRect().top < 0) {
                byId("board").scrollIntoView({ block: "nearest" });
            }
        });
        removalControls(row, actions);
    }
    return row;
}

function updateRow(row, entry) {
    if (row.entry && row.entry !== entry && row.remove?.hidden) {
        const active = document.activeElement;
        row.reset();
        if (active === row.confirm || active === row.cancel) row.remove.focus({ preventScroll: true });
    }
    const previous = row.entry;
    row.entry = entry;
    // A fresh LIST materializes new objects. Compare displayed values, not
    // object identity, before touching text, labels and the native select.
    if (!previous || previous.title !== entry.title || previous.year !== entry.year) {
        row.title.textContent = entry.title;
        const label = entry.title + " (" + entry.year + ")";
        row.select.setAttribute("aria-label", "Watch status for " + label);
        if (!isPopup) {
            row.title.setAttribute("aria-label", "Show " + label + " on the flipboard");
            row.remove.setAttribute("aria-label", "Remove " + label + " from watchlist");
            row.confirm.setAttribute("aria-label", "Confirm removal of " + label);
        }
    }
    if (!previous || previous.year !== entry.year || previous.type !== entry.type ||
        previous.seasons !== entry.seasons || previous.duration !== entry.duration) {
        row.details.textContent = WatchlistCollection.describe(entry);
    }
    if (!row.busy && (!previous || row.select.value !== entry.status ||
        row.picker.dataset.status !== entry.status)) setStatus(row, entry.status);
    return row;
}

function emptyState() {
    const empty = element("div", "empty");
    if (snapshot.length) {
        empty.append(element("h2", "", "No matching titles"),
            button("Clear filters", "reset", () => {
                clearFilters();
                render();
                byId("all-tab").focus();
            }));
    } else if (skipped) {
        empty.append(element("h2", "", "No readable titles"),
            button("Check again", "recheck", refreshWatchlist));
    } else {
        empty.append(element("h2", "", "Your watchlist is empty"),
            element("p", "", "Search Google for a movie or TV show, then choose Add to Watchlist."),
            element("p", "", isPopup
                ? "To add a title manually, use + in the popup."
                : "To enter a title manually, choose + Add title."),
            element("p", "", "Search Google for “my watchlist” to see your saved titles."));
    }
    return empty;
}

function clearFilters() {
    filters.status = filters.type = "all";
    filters.text = "";
    if (!isPopup) {
        byId("search-titles").value = "";
        byId("type-filter").value = "all";
    }
}

function render() {
    for (const [status, id] of Object.entries(tabs)) {
        byId(id).setAttribute("aria-pressed", String(status === filters.status));
    }
    if (!snapshot) return;
    // The popup always uses the default dateAdded order across all statuses.
    const matches = WatchlistCollection.query(snapshot, isPopup ? undefined : filters);
    renderTotals(WatchlistCollection.totals(snapshot), matches.length);
    const visible = isPopup ? matches.slice(0, POPUP_PREVIEW_SIZE) : matches;
    byId("list-heading").hidden = !visible.length;

    const previous = [...rows.values()];
    const focused = document.activeElement;
    const index = previous.findIndex(row =>
        [row.title, row.select, row.remove, row.confirm, row.cancel].includes(focused));
    const next = new Map();
    for (const entry of visible) {
        next.set(entry.id, updateRow(rows.get(entry.id) || createRow(), entry));
    }
    const ordered = [...next.values()];
    if (!ordered.length || previous.length !== ordered.length ||
        ordered.some((row, i) => row !== previous[i])) {
        list.replaceChildren(...(ordered.length ? ordered.map(row => row.card) : [emptyState()]));
        if (index >= 0) {
            const nearby = ordered[Math.min(index, ordered.length - 1)];
            const target = focused.isConnected && !focused.hidden ? focused : nearby?.select;
            (target || byId("page-title")).focus({ preventScroll: true });
        }
    }
    rows = next;
    board?.update(visible);
}

async function refreshWatchlist() {
    const version = ++readVersion;
    byId("collection").setAttribute("aria-busy", "true");
    try {
        const result = await getWatchlistSnapshot();
        if (version !== readVersion) return;
        const retryFocused = document.activeElement === retry ||
            document.activeElement?.className === "recheck";
        snapshot = result.entries;
        skipped = result.skipped;
        render();
        lastReadFailed = false;
        byId("read-error").hidden = true;
        if (retryFocused) (rows.values().next().value?.select || byId("page-title")).focus();
    } catch (error) {
        if (version !== readVersion) return;
        if (!snapshot) {
            summary.textContent = "Watchlist unavailable";
            list.replaceChildren();
        }
        lastReadFailed = true;
        byId("read-error").hidden = false;
        const diagnostic = WatchlistControls.failureText(error, "");
        const fallback = snapshot
            ? "Could not refresh. Showing the last available list."
            : "Could not load your watchlist.";
        byId("read-message").textContent = [fallback, diagnostic].filter(Boolean).join(" ");
    } finally {
        if (version === readVersion) byId("collection").setAttribute("aria-busy", "false");
    }
}

function wireDashboard() {
    byId("undo-slot").append(undo.bar);
    const form = byId("manual");
    const title = byId("manual-title");
    const year = byId("manual-year");
    const type = byId("manual-type");
    const save = byId("save-title");
    const add = byId("add-title");
    const cancel = byId("cancel-add");
    const error = byId("form-error");

    function toggle(open) {
        form.hidden = !open;
        error.hidden = true;
        add.setAttribute("aria-expanded", String(open));
        add.textContent = open ? "Close" : "+ Add title";
        (open ? title : add).focus();
    }
    add.addEventListener("click", () => toggle(form.hidden));
    cancel.addEventListener("click", () => toggle(false));
    form.addEventListener("keydown", event => {
        if (event.key === "Escape" && !save.disabled) toggle(false);
    });
    form.addEventListener("input", () => {
        error.hidden = true;
        error.textContent = "";
    });
    form.addEventListener("submit", async event => {
        event.preventDefault();
        if (save.disabled || form.hidden) return;
        let input;
        try {
            input = WatchlistCollection.manualInput(title.value, year.value, type.value);
        } catch (invalid) {
            error.textContent = invalid.message;
            error.hidden = false;
            (!title.value.trim() ? title : year).focus();
            return;
        }
        const fields = [title, year, type, save, add, cancel];
        fields.forEach(field => { field.disabled = true; });
        error.hidden = true;
        report("");
        let saved = false;
        try {
            saved = await saveMedia(input);
            if (!saved) {
                error.textContent = "Already saved. Your existing watch status was kept.";
                error.hidden = false;
            }
        } catch (reason) {
            error.textContent = WatchlistControls.failureText(reason,
                "Could not save this title. Check the details and try again.");
            error.hidden = false;
        } finally {
            fields.forEach(field => { field.disabled = false; });
        }
        if (!saved) {
            title.focus();
            return;
        }
        form.reset();
        toggle(false);
        clearFilters();
        filters.sort = byId("sort").value = "added";
        // The storage event can arrive before the response, while old filters
        // are active. Reconcile once more so the added title is always visible.
        await refreshWatchlist();
        const id = generateMediaId(input);
        if (rows.has(id)) board.select(id);
    });

    for (const [id, field, event] of [
        ["search-titles", "text", "input"], ["type-filter", "type", "change"], ["sort", "sort", "change"]
    ]) {
        const control = byId(id);
        control.addEventListener(event, () => {
            filters[field] = control.value;
            render();
        });
    }
    if (initialAdd) toggle(true);
}

function wirePopup() {
    const open = byId("open-dashboard");
    const add = byId("quick-add");
    async function launch(control, target) {
        if (open.disabled) return;
        open.disabled = add.disabled = true;
        report("");
        try {
            await chrome.tabs.create({ url: chrome.runtime.getURL(target) });
            window.close();
        } catch {
            report("Could not open the dashboard. Try again.");
            open.disabled = add.disabled = false;
            control.focus();
        }
    }
    open.addEventListener("click", () => launch(open, "dashboard.html"));
    add.addEventListener("click", () => launch(add, "dashboard.html#add"));
}

function startWatchlistPage() {
    for (const [status, id] of Object.entries(tabs)) {
        byId(id).addEventListener("click", () => {
            filters.status = status;
            render();
        });
    }
    retry.addEventListener("click", async () => {
        if (retry.getAttribute("aria-disabled") === "true") return;
        retry.setAttribute("aria-disabled", "true");
        retry.textContent = "Retrying…";
        await refreshWatchlist();
        retry.textContent = "Retry";
        retry.setAttribute("aria-disabled", "false");
    });
    if (isPopup) wirePopup();
    else wireDashboard();
    subscribeWatchlistChanges(refreshWatchlist);
    window.addEventListener("pageshow", event => {
        if (event.persisted) refreshWatchlist();
    });
    refreshWatchlist();
}
