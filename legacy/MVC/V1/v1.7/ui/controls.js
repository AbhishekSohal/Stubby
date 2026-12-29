// Shared presentation controls for the extension pages and the injected shadow tree.
const WatchlistControls = (() => {
    const labels = { plan_to_watch: "To watch", watching: "Watching", watched: "Watched" };

    function element(tag, className, text = "") {
        const node = document.createElement(tag);
        node.className = className;
        node.textContent = text;
        return node;
    }

    function button(text, className, action) {
        const node = element("button", className, text);
        node.type = "button";
        node.addEventListener("click", event => {
            event.stopPropagation();
            if (event.isTrusted !== false && !node.disabled && !node.hidden && node.isConnected) return action(event);
        });
        return node;
    }

    function statusControl() {
        const picker = element("div", "picker");
        const select = element("select", "status-select");
        for (const [value, label] of Object.entries(labels)) {
            const option = element("option", "", label);
            option.value = value;
            select.append(option);
        }
        picker.append(select);
        return { picker, select };
    }

    function setStatus(row, value) {
        row.select.value = value;
        row.picker.dataset.status = value;
    }

    // One undo slot per open view. A second successful removal replaces it.
    // Keep the record in this closure, off the DOM and out of persistent storage.
    function undoBar(live = () => true) {
        const bar = element("div", "undo-bar");
        const text = element("span", "undo-text");
        text.setAttribute("role", "status");
        const close = button("Dismiss", "dismiss", () => clear());
        const undo = button("Undo", "undo", async () => {
            if (!record || !live()) return;
            const snapshot = record;
            undo.disabled = true;
            try {
                const restored = await restoreMedia(snapshot);
                if (record !== snapshot) return;
                record = null;
                text.textContent = restored
                    ? "Restored " + snapshot.title + "."
                    : "Already saved. The newer copy was kept.";
                undo.hidden = true;
                close.focus({ preventScroll: true });
            } catch {
                if (record === snapshot) text.textContent = "Could not restore this title. Try Undo again.";
            } finally {
                if (record === snapshot) undo.disabled = false;
            }
        });
        let record = null;
        bar.append(text, undo, close);
        bar.hidden = true;
        function clear() {
            record = null;
            bar.hidden = true;
            text.textContent = "";
        }
        function offer(removed) {
            if (!removed) return;
            record = removed;
            bar.hidden = undo.disabled = undo.hidden = false;
            text.textContent = "Removed " + removed.title + ".";
        }
        return { bar, offer, clear };
    }

    return { element, button, statusControl, setStatus, undoBar };
})();
