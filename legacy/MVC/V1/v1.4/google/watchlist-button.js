let activeButtonKey = null;

let activeButtonRefresh = null;

// ============================================
// 9. Create and synchronize watchlist button
// ============================================

async function injectWatchlistButton(media) {


    // Prevent duplicate buttons

    if (
        document.getElementById("watchlist-add-button")
    ) {
        return;
    }


    // Remember the query that owns this button

    const buttonQuery = getSearchQuery();


    // Generate storage key

    const mediaKey = `media:${generateMediaId(media)}`;


    // Create button

    const watchlistButton = document.createElement("button");

    watchlistButton.id = "watchlist-add-button";

    watchlistButton.type = "button";

    watchlistButton.textContent = "Add to Watchlist";


    // Apply styling

    Object.assign(watchlistButton.style, {

        position: "fixed",

        top: "100px",

        right: "20px",

        zIndex: "2147483647",

        padding: "10px 16px",

        border: "none",

        borderRadius: "6px",

        backgroundColor: "#1a73e8",

        color: "#ffffff",

        fontSize: "14px",

        fontWeight: "500",

        cursor: "pointer"
    });


    // ========================================
    // Refresh button state from storage
    // ========================================

    let refreshVersion = 0;


    async function refreshButtonState() {

        const currentVersion = ++refreshVersion;

        try {

            const saved = await isMediaSaved(media);


            // Ignore outdated requests

            if (currentVersion !== refreshVersion) {
                return;
            }


            // Ignore removed buttons

            if (!watchlistButton.isConnected) {
                return;
            }


            // Update button appearance

            if (saved) {

                watchlistButton.textContent =
                    "Added to Watchlist";

                watchlistButton.style.backgroundColor =
                    "#188038";

            } else {

                watchlistButton.textContent =
                    "Add to Watchlist";

                watchlistButton.style.backgroundColor =
                    "#1a73e8";
            }

        } catch (error) {

            console.error(
                "Unable to synchronize button:",
                error
            );
        }
    }


    // ========================================
    // Handle button click
    // ========================================

    watchlistButton.addEventListener("click", async () => {


        // Ensure button still belongs to current media

        const currentMedia = currentPageMedia();

        if (

            getSearchQuery() !== buttonQuery ||

            !watchlistButton.isConnected ||

            activeButtonKey !== mediaKey ||

            !currentMedia ||

            generateMediaId(currentMedia) !==
                generateMediaId(media)

        ) {

            scheduleReconcile();

            return;
        }


        // Disable button during operation

        watchlistButton.disabled = true;

        try {

            // The season count or runtime may have changed with the same ID.
            const saved = await saveMedia(currentMedia);

            await refreshButtonState();

            if (saved) {

                window.alert(
                    `${currentMedia.title} added to watchlist!`
                );

            } else {

                window.alert(
                    `${currentMedia.title} is already in your watchlist!`
                );
            }

        } catch (error) {

            console.error(
                "Failed to save media:",
                error
            );

            window.alert(
                "Unable to save title."
            );

        } finally {

            watchlistButton.disabled = false;
        }
    });


    // ========================================
    // Insert button into Google page
    // ========================================

    document.body.append(watchlistButton);


    // ========================================
    // Register active button state
    // ========================================

    activeButtonKey = mediaKey;

    activeButtonRefresh = refreshButtonState;


    // Set initial button state

    await refreshButtonState();
}

// ============================================
// 10. Remove outdated media button
// ============================================

function clearMediaButton() {

    const button = document.getElementById(
        "watchlist-add-button"
    );

    button?.remove();

    activeButtonKey = null;

    activeButtonRefresh = null;
}