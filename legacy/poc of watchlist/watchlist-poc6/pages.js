
// ============================================
// Identify current page
// ============================================

const page = document.body.dataset.page;

const isPopup = page === "popup";

const watchlistContainer =
    document.getElementById("watchlist");

const summaryElement =
    document.getElementById("summary");

const messageElement =
    document.getElementById("message");


// ============================================
// Status labels
// ============================================

const STATUS_LABELS = {
    plan_to_watch: "Plan to Watch",
    watching: "Watching",
    watched: "Watched"
};


// ============================================
// Display error message
// ============================================

function showError(message, error) {

    console.error(message, error);

    messageElement.textContent = message;
}


// ============================================
// Update dashboard statistics
// ============================================

function updateStatistics(watchlist) {

    const total = watchlist.length;

    const pending = watchlist.filter(
        media => media.status === "plan_to_watch"
    ).length;

    const watching = watchlist.filter(
        media => media.status === "watching"
    ).length;

    const watched = watchlist.filter(
        media => media.status === "watched"
    ).length;

    summaryElement.textContent =
        `${total} titles · ${pending} to watch · ` +
        `${watching} watching · ${watched} watched`;

    // Statistics cards exist only on dashboard
    if (!isPopup) {

        document.getElementById("total-count")
            .textContent = total;

        document.getElementById("pending-count")
            .textContent = pending;

        document.getElementById("watching-count")
            .textContent = watching;

        document.getElementById("watched-count")
            .textContent = watched;
    }
}


// ============================================
// Create individual media card
// ============================================

function createMediaCard(media) {

    const card = document.createElement("article");
    card.className = "media-card";

    const info = document.createElement("div");
    info.className = "media-info";

    const title = document.createElement("h2");
    title.textContent = media.title;

    const details = document.createElement("p");

    const mediaType = media.type === "tv"
        ? "TV Show"
        : "Movie";

    const extra = media.type === "tv"
        ? `${media.seasons} ${media.seasons === 1 ? "season" : "seasons"}`
        : media.duration;

    details.textContent =
        [media.year, mediaType, extra]
            .filter(Boolean)
            .join(" · ");

    const status = document.createElement("span");

    status.className = `status ${media.status}`;

    status.textContent =
        STATUS_LABELS[media.status] || "Unknown";

    info.append(title, details, status);

    card.append(info);

    // Popup only displays information
    if (isPopup) {
        return card;
    }


    // ========================================
    // Dashboard actions
    // ========================================

    const actions = document.createElement("div");
    actions.className = "actions";


    // Status dropdown
    const statusSelect = document.createElement("select");

    statusSelect.setAttribute(
        "aria-label",
        `Watch status for ${media.title}`
    );

    Object.entries(STATUS_LABELS).forEach(
        ([value, label]) => {

            const option =
                document.createElement("option");

            option.value = value;
            option.textContent = label;

            statusSelect.append(option);
        }
    );

    statusSelect.value = media.status;


    // Remove button
    const removeButton = document.createElement("button");

    removeButton.type = "button";
    removeButton.textContent = "Remove";
    removeButton.className = "remove-button";


    // Handle status change
    statusSelect.addEventListener("change", async () => {

        const previousStatus = media.status;

        statusSelect.disabled = true;
        removeButton.disabled = true;

        try {

            await updateMediaStatus(
                media.id,
                statusSelect.value
            );

        } catch (error) {

            statusSelect.value = previousStatus;

            showError("Unable to update status.", error);

            return;

        } finally {

            statusSelect.disabled = false;
            removeButton.disabled = false;
        }

        await refreshWatchlist();
    });


    // Handle removal
    removeButton.addEventListener("click", async () => {

        const confirmed = window.confirm(
            `Remove ${media.title} from your watchlist?`
        );

        if (!confirmed) {
            return;
        }

        removeButton.disabled = true;
        statusSelect.disabled = true;

        try {

            await removeMedia(media.id);

        } catch (error) {

            showError("Unable to remove title.", error);

            return;

        } finally {

            removeButton.disabled = false;
            statusSelect.disabled = false;
        }

        await refreshWatchlist();
    });

    actions.append(statusSelect, removeButton);

    card.append(actions);

    return card;
}


// ============================================
// Render watchlist
// ============================================

async function refreshWatchlist() {

    try {

        messageElement.textContent = "";

        const watchlist = await getWatchlist();

        // Sort recently added titles first
        watchlist.sort(
            (a, b) => b.dateAdded.localeCompare(a.dateAdded)
        );

        updateStatistics(watchlist);

        watchlistContainer.replaceChildren();

        // Empty state
        if (watchlist.length === 0) {

            const empty = document.createElement("p");

            empty.className = "empty";

            empty.textContent =
                "Your watchlist is empty. Search for a movie or TV show on Google to add your first title.";

            watchlistContainer.append(empty);

            return;
        }

        // Show only five recent titles in popup
        const visibleTitles = isPopup
            ? watchlist.slice(0, 5)
            : watchlist;

        visibleTitles.forEach(media => {

            const card = createMediaCard(media);

            watchlistContainer.append(card);
        });

    } catch (error) {

        showError("Unable to load watchlist.", error);
    }
}


// ============================================
// Open dashboard from popup
// ============================================

if (isPopup) {

    const dashboardButton =
        document.getElementById("open-dashboard");

    dashboardButton.addEventListener("click", async () => {

        try {

            const dashboardURL =
                chrome.runtime.getURL("dashboard.html");

            await chrome.tabs.create({
                url: dashboardURL
            });

            window.close();

        } catch (error) {

            showError("Unable to open dashboard.", error);
        }
    });
}


// ============================================
// Initialize page
// ============================================

refreshWatchlist();
