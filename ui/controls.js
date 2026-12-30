// Shared presentation controls for the extension pages and the injected shadow tree.
const WatchlistControls = (() => {
    const labels = { plan_to_watch: "To watch", watching: "Watching", watched: "Watched" };

    function warning(count) {
        if (!count) return "";
        return count === 1
            ? "1 saved entry could not be read. It was left untouched."
            : count + " saved entries could not be read. They were left untouched.";
    }

    function failureText(error, fallback) {
        switch (error?.code) {
            case "QUOTA": return "Storage is full. Free space before trying again.";
            case "MISSING": return "This title was removed. Refresh the list.";
            case "UNREADABLE": return "This saved entry is unreadable. Its data was left untouched.";
            case "UNAVAILABLE": return "Could not confirm the result. Reload this view and check before retrying.";
            case "FORBIDDEN": return "This action is unavailable here. Refresh the page.";
            default: return fallback;
        }
    }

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

    function bindRemovalEscape(actions, cancel, confirm, dismiss) {
        actions.addEventListener("keydown", event => {
            if (event.key !== "Escape" || event.isTrusted === false || cancel.hidden ||
                !actions.isConnected || (event.target !== cancel && event.target !== confirm)) return;
            event.preventDefault();
            event.stopPropagation();
            dismiss();
        });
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
    function undoBar(getEntries, refresh, live = () => true) {
        const bar = element("div", "undo-bar");
        const text = element("span", "undo-text");
        text.setAttribute("role", "status");
        const close = button("Dismiss", "dismiss", () => clear());
        const undo = button("Undo", "undo", async () => {
            if (!record || !live()) return;
            const snapshot = record;
            const before = getEntries();
            // Google hosts this control in a shadow root. Check focus inside it.
            const root = undo.getRootNode?.() ?? document;
            const hadFocus = root.activeElement === undo;
            undo.disabled = true;
            const lostFocus = hadFocus && document.activeElement === document.body;
            try {
                const restored = await restoreMedia(snapshot);
                if (!live()) return;
                if (record === snapshot) {
                    record = null;
                    text.textContent = restored
                        ? "Restored " + snapshot.title + "."
                        : "Already saved. The newer copy was kept.";
                    const moveFocus = root.activeElement === undo ||
                        (lostFocus && document.activeElement === document.body);
                    undo.hidden = true;
                    if (moveFocus) close.focus({ preventScroll: true });
                }
                // Dismissal hides the notice, but the completed command still affects
                // the list. A concurrent re-add may have different metadata or status.
                const entries = getEntries();
                if (!restored || entries === before || !entries.some(entry => entry.id === snapshot.id)) {
                    await refresh();
                }
            } catch (error) {
                if (record === snapshot) text.textContent = failureText(error, "Could not restore this title. Try Undo again.");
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

    return { element, button, bindRemovalEscape, statusControl, setStatus, undoBar, warning, failureText };
})();
