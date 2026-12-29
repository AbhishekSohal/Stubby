let watchlistRenderVersion = 0;

let watchlistRenderPending = false;



// ============================================
// 7. Create individual watchlist row
// ============================================

function createMediaRow(media) {

    // Create row container

    const row = document.createElement("div");

    row.className = "media-row";


    // Create information container

    const info = document.createElement("div");

    info.className = "media-info";


    // Create title

    const title = document.createElement("h3");

    title.textContent = media.title;


    // Create metadata

    const details = document.createElement("p");

    const type = media.type === "tv"
        ? "TV Show"
        : "Movie";

    const extra = media.type === "tv" && media.seasons != null
        ? `${media.seasons} ${media.seasons === 1 ? "season" : "seasons"}`
        : media.duration;

    details.textContent =
        [media.year, type, extra].filter(Boolean).join(" · ");


    // Create status label

    const status = document.createElement("span");

    status.className = `status ${media.status}`;

    status.textContent =
        media.status.replaceAll("_", " ");


    // Add information to container

    info.append(title, details, status);


    // ========================================
    // Mark watched / unwatched button
    // ========================================

    const watchedButton = document.createElement("button");

    watchedButton.type = "button";

    watchedButton.textContent =
        media.status === "watched"
            ? "Mark Unwatched"
            : "Mark Watched";


    watchedButton.addEventListener("click", async () => {

        watchedButton.disabled = true;

        removeButton.disabled = true;

        try {

            const newStatus =
                media.status === "watched"
                    ? "plan_to_watch"
                    : "watched";

            await updateMediaStatus(
                media.id,
                newStatus
            );

        } catch (error) {

            console.error(
                "Status update failed:",
                error
            );

            window.alert(
                "Unable to update watch status."
            );

        } finally {

            watchedButton.disabled = false;

            removeButton.disabled = false;
        }
    });


    // ========================================
    // Remove button
    // ========================================

    const removeButton = document.createElement("button");

    removeButton.type = "button";

    removeButton.textContent = "Remove";

    removeButton.className = "remove-button";


    removeButton.addEventListener("click", async () => {

        const confirmed = window.confirm(
            `Remove ${media.title} from your watchlist?`
        );

        if (!confirmed) {
            return;
        }

        removeButton.disabled = true;

        watchedButton.disabled = true;

        try {

            await removeMedia(media.id);

        } catch (error) {

            console.error(
                "Removal failed:",
                error
            );

            window.alert(
                "Unable to remove title."
            );

        } finally {

            removeButton.disabled = false;

            watchedButton.disabled = false;
        }
    });


    // ========================================
    // Action buttons container
    // ========================================

    const actions = document.createElement("div");

    actions.className = "actions";

    actions.append(
        watchedButton,
        removeButton
    );

    row.append(info, actions);

    return row;
}



// ============================================
// 8. Display watchlist on Google
// ============================================

async function showWatchlist() {

    const currentVersion = ++watchlistRenderVersion;

    watchlistRenderPending = true;

    try {

        const watchlist = await getWatchlist();


        // Ignore outdated renders

        if (
            currentVersion !== watchlistRenderVersion ||
            !isWatchlistQuery(getSearchQuery())
        ) {
            return;
        }

        console.log(
            "Current watchlist:",
            watchlist
        );

        console.table(watchlist);


        // Find existing watchlist container

        let container = document.getElementById(
            "watchlist-container"
        );


        // Create container if missing

        if (!container) {

            container = document.createElement("section");

            container.id = "watchlist-container";

            Object.assign(container.style, {

                display: "block",

                maxWidth: "900px",

                margin: "24px auto",

                padding: "0 12px"
            });


            // Create Shadow DOM

            container.attachShadow({
                mode: "open"
            });


            // Find Google search results

            const searchResults =
                document.getElementById("search");

            if (searchResults) {

                searchResults.before(container);

            } else {

                document.body.prepend(container);
            }
        }


        const shadow = container.shadowRoot;


        // ====================================
        // Watchlist styling
        // ====================================

        const style = document.createElement("style");

        style.textContent = `

            .watchlist {

                background: #202833;

                color: white;

                padding: 24px;

                border-radius: 16px;

                font-family: Arial, sans-serif;

                border: 1px solid #3b4655;
            }

            h2 {

                font-size: 28px;

                margin: 0 0 12px;
            }

            .summary {

                color: #b8c5d6;

                font-size: 15px;

                margin-bottom: 24px;
            }

            .media-row {

                display: flex;

                justify-content: space-between;

                align-items: center;

                flex-wrap: wrap;

                gap: 12px;

                padding: 16px;

                margin-bottom: 12px;

                background: #2b3543;

                border-radius: 10px;
            }

            .media-info h3 {

                font-size: 19px;

                margin: 0 0 8px;

                color: white;
            }

            .media-info p {

                color: #b8c5d6;

                font-size: 14px;

                margin: 0 0 12px;
            }

            .status {

                display: inline-block;

                padding: 5px 9px;

                border-radius: 5px;

                font-size: 12px;

                text-transform: capitalize;
            }

            .plan_to_watch {

                background: #203d63;

                color: #9ec5ff;
            }

            .watching {

                background: #594521;

                color: #ffda86;
            }

            .watched {

                background: #174739;

                color: #79dfb9;
            }

            .actions {

                display: flex;

                align-items: center;

                gap: 8px;

                flex-wrap: wrap;
            }

            button {

                padding: 10px 12px;

                border: none;

                border-radius: 6px;

                background: #80d9b6;

                color: #14251f;

                font-size: 13px;

                font-weight: 600;

                cursor: pointer;
            }

            button:hover {

                opacity: 0.85;
            }

            button:focus-visible {

                outline: 2px solid white;

                outline-offset: 3px;
            }

            button:disabled {

                opacity: 0.5;

                cursor: not-allowed;
            }

            .remove-button {

                background: transparent;

                color: #ffb4b4;

                border: 1px solid #b87878;
            }

            .empty-message {

                text-align: center;

                color: #b8c5d6;

                padding: 24px;
            }
        `;


        // ====================================
        // Create watchlist panel
        // ====================================

        const panel = document.createElement("div");

        panel.className = "watchlist";


        // Heading

        const heading = document.createElement("h2");

        heading.textContent = "My Watchlist";


        // Calculate statistics

        const pending = watchlist.filter(
            media => media.status === "plan_to_watch"
        ).length;

        const watching = watchlist.filter(
            media => media.status === "watching"
        ).length;

        const watched = watchlist.filter(
            media => media.status === "watched"
        ).length;


        // Summary

        const summary = document.createElement("p");

        summary.className = "summary";

        summary.textContent =

            `${watchlist.length} titles · ` +

            `${pending} to watch · ` +

            `${watching} watching · ` +

            `${watched} watched`;


        panel.append(heading, summary);


        // ====================================
        // Empty watchlist handling
        // ====================================

        if (watchlist.length === 0) {

            const emptyMessage =
                document.createElement("p");

            emptyMessage.className = "empty-message";

            emptyMessage.textContent =
                "Your watchlist is empty.";

            panel.appendChild(emptyMessage);

        } else {


            // Sort by most recently added

            watchlist.sort(

                (a, b) =>

                    new Date(b.dateAdded) -
                    new Date(a.dateAdded)
            );


            // Create each media row

            watchlist.forEach(media => {

                const row = createMediaRow(media);

                panel.appendChild(row);
            });
        }


        // Replace previous watchlist content

        shadow.replaceChildren(style, panel);

    } catch (error) {


        // Ignore errors from outdated renders

        if (
            currentVersion !== watchlistRenderVersion ||
            !isWatchlistQuery(getSearchQuery())
        ) {
            return;
        }

        console.error(
            "Failed to display watchlist:",
            error
        );

        window.alert(
            "Unable to load your watchlist."
        );

    } finally {


        // Mark latest render as complete

        if (currentVersion === watchlistRenderVersion) {

            watchlistRenderPending = false;
        }
    }
}