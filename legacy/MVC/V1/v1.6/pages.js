// The popup and dashboard share one collection. Only their visible rows differ.
const isPopup = document.body.dataset.page === "popup";
const PREVIEW_SIZE = 5;
const STATUS_LABELS = {
    plan_to_watch: "Plan to Watch",
    watching: "Watching",
    watched: "Watched"
};
const byId = id => document.getElementById(id);
const list = byId("watchlist");
const summary = byId("summary");
const retry = byId("retry");
const message = byId("message");

let rows = new Map();
let readVersion = 0;
let hasSnapshot = false;

function element(tag, className, text = "") {
    const node = document.createElement(tag);
    node.className = className;
    node.textContent = text;
    return node;
}

// Count all records BEFORE selecting the five newest. Updating the status
// changes updatedAt, but should never move an older title into the preview.
function renderTotals(entries) {
    const counts = { plan_to_watch: 0, watching: 0, watched: 0 };
    for (const entry of entries) counts[entry.status]++;
    const total = entries.length;
    summary.textContent = [
        total + (total === 1 ? " title" : " titles"),
        counts.plan_to_watch + " to watch", counts.watching + " watching",
        counts.watched + " watched"
    ].join(" · ");

    if (isPopup) {
        byId("caption").textContent = total > PREVIEW_SIZE ? PREVIEW_SIZE + " of " + total : "";
    } else {
        byId("total-count").textContent = total;
        byId("pending-count").textContent = counts.plan_to_watch;
        byId("watching-count").textContent = counts.watching;
        byId("watched-count").textContent = counts.watched;
    }
}

function describe(entry) {
    const tv = entry.type === "tv";
    const extra = tv && entry.seasons != null
        ? entry.seasons + (entry.seasons === 1 ? " season" : " seasons")
        : entry.duration;
    return [entry.year, tv ? "TV Show" : "Movie", extra].filter(Boolean).join(" · ");
}

function report(text) {
    message.textContent = text;
    message.hidden = !text;
}

function setStatus(row, status) {
    row.select.value = status;
    row.picker.dataset.status = status;
}

// Use the same worker command from either view. A pending row is locked,
// but the other rows can still be used. No direct writes to Chrome storage.
async function edit(row, operation, failure) {
    if (row.busy || !row.card.isConnected) return;
    const focused = document.activeElement === row.select;
    const before = row.entry;
    row.busy = true;
    row.select.disabled = true;
    row.card.setAttribute("aria-busy", "true");
    // Keep Remove focusable so we can hand focus to the next row on deletion.
    row.remove?.setAttribute("aria-disabled", "true");
    report("");
    try {
        await operation();
        // The storage change subscription refreshes every open view.
    } catch {
        if (row.card.isConnected) {
            setStatus(row, row.entry.status);
            report(failure);
        }
    } finally {
        row.busy = false;
        // A refresh may have delivered a new snapshot during the command.
        if (row.entry !== before) setStatus(row, row.entry.status);
        row.select.disabled = false;
        row.card.setAttribute("aria-busy", "false");
        row.remove?.setAttribute("aria-disabled", "false");
        if (focused && row.card.isConnected && document.activeElement === document.body) {
            row.select.focus({ preventScroll: true });
        }
    }
}

function createRow() {
    const card = element("article", "media-card");
    const icon = element("span", "media-icon");
    icon.setAttribute("aria-hidden", "true");
    const info = element("div", "media-info");
    const title = element("h3", "media-title");
    const details = element("p", "details");
    info.append(title, details);

    const picker = element("div", "picker");
    const select = element("select", "status-select");
    for (const [value, label] of Object.entries(STATUS_LABELS)) {
        const option = element("option", "", label);
        option.value = value;
        select.append(option);
    }
    picker.append(select);
    const actions = element("div", "actions");
    actions.append(picker);
    card.append(icon, info, actions);

    const row = { card, icon, title, details, picker, select, busy: false };
    select.addEventListener("change", () => {
        const { id, title, status } = row.entry;
        const next = select.value;
        if (next === status || row.busy) return;
        row.picker.dataset.status = next;
        return edit(row, () => updateMediaStatus(id, next),
            "Could not update " + title + ". Try changing the status again.");
    });

    if (!isPopup) {
        const remove = element("button", "remove-button", "Remove");
        remove.type = "button";
        remove.addEventListener("click", () => {
            if (row.busy || !card.isConnected) return;
            const { id, title } = row.entry;
            if (!window.confirm("Remove " + title + " from your watchlist?")) return;
            return edit(row, () => removeMedia(id), "Could not remove " + title + ". Try again.");
        });
        row.remove = remove;
        actions.append(remove);
    }
    return row;
}

function updateRow(row, entry) {
    row.entry = entry;
    row.icon.dataset.type = entry.type;
    row.title.textContent = entry.title;
    row.details.textContent = describe(entry);
    const label = entry.title + " (" + entry.year + ")";
    row.select.setAttribute("aria-label", "Watch status for " + label);
    row.remove?.setAttribute("aria-label", "Remove " + label + " from watchlist");
    if (!row.busy) setStatus(row, entry.status);
    return row;
}

function emptyState() {
    const empty = element("div", "empty");
    const icon = element("span", "empty-icon");
    icon.setAttribute("aria-hidden", "true");
    empty.append(icon, element("h2", "", "Your watchlist is empty"),
        element("p", "", "Search Google for a movie or TV show, then choose Add to Watchlist."));
    return empty;
}

function render(entries) {
    renderTotals(entries);
    entries.sort((a, b) => b.dateAdded.localeCompare(a.dateAdded) || a.id.localeCompare(b.id));
    const visible = isPopup ? entries.slice(0, PREVIEW_SIZE) : entries;
    byId("list-heading").hidden = !visible.length;

    // Reuse controls by media ID. Status changes preserve the native select
    // and keyboard focus. Only a membership or order change rebuilds the list.
    const previous = [...rows.values()];
    const focused = document.activeElement;
    const index = focused ? previous.findIndex(r => r.select === focused || r.remove === focused) : -1;
    const next = new Map();
    for (const entry of visible) {
        next.set(entry.id, updateRow(rows.get(entry.id) || createRow(), entry));
    }
    const ordered = [...next.values()];
    if (!hasSnapshot || previous.length !== ordered.length ||
        ordered.some((row, i) => row !== previous[i])) {
        list.replaceChildren(...(ordered.length ? ordered.map(row => row.card) : [emptyState()]));
        if (index >= 0) {
            const nearby = ordered[Math.min(index, ordered.length - 1)];
            const target = focused.isConnected ? focused : nearby?.select;
            (target || byId("page-title")).focus();
        }
    }
    rows = next;
}

async function refreshWatchlist() {
    const version = ++readVersion;
    byId("collection").setAttribute("aria-busy", "true");
    try {
        const entries = await getWatchlist();
        if (version !== readVersion) return;
        const retryFocused = document.activeElement === retry;
        render(entries);
        hasSnapshot = true;
        byId("read-error").hidden = true;
        if (retryFocused) (rows.values().next().value?.select || byId("page-title")).focus();
    } catch {
        if (version !== readVersion) return;
        if (!hasSnapshot) {
            summary.textContent = "Watchlist unavailable";
            list.replaceChildren();
        }
        byId("read-error").hidden = false;
        byId("read-message").textContent = hasSnapshot
            ? "Could not refresh. Showing the last available list."
            : "Could not load your watchlist.";
    } finally {
        if (version === readVersion) byId("collection").setAttribute("aria-busy", "false");
    }
}

retry.addEventListener("click", async () => {
    if (retry.getAttribute("aria-disabled") === "true") return;
    retry.setAttribute("aria-disabled", "true");
    retry.textContent = "Retrying…";
    await refreshWatchlist();
    retry.textContent = "Retry";
    retry.setAttribute("aria-disabled", "false");
});

if (isPopup) {
    const open = byId("open-dashboard");
    open.addEventListener("click", async () => {
        if (open.disabled) return;
        open.disabled = true;
        report("");
        try {
            await chrome.tabs.create({ url: chrome.runtime.getURL("dashboard.html") });
            window.close();
        } catch {
            report("Could not open the dashboard. Try again.");
            open.disabled = false;
            open.focus();
        }
    });
}
subscribeWatchlistChanges(refreshWatchlist);
window.addEventListener("pageshow", event => {
    if (event.persisted) refreshWatchlist();
});
refreshWatchlist();
