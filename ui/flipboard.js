// The dashboard supplies an already filtered, ordered list. This component
// owns only the selection and display. It never writes a watch status.
function createFlipboard(onSelect) {
    const get = id => document.getElementById(id);
    const display = get("letters");
    const length = 14;
    const number = n => String(n).padStart(2, "0");
    const { element } = WatchlistControls;
    // Cluster combining marks with their letter, for example in Hindi titles.
    const segmenter = typeof Intl.Segmenter === "function"
        ? new Intl.Segmenter(undefined, { granularity: "grapheme" }) : null;
    let visible = [];
    let selected = null;
    let selection = "auto";
    let shown = [];
    let generation = 0;

    function half(side, character, turning = false) {
        const face = element("span", "half " + side + (turning ? " turning" : ""));
        face.append(element("span", "letter", character));
        return face;
    }

    function draw(title, animate) {
        const upper = title.toUpperCase();
        // At most 15 clusters are needed to tell whether a title fits.
        const characters = [];
        for (const item of segmenter ? segmenter.segment(upper) : upper) {
            characters.push(segmenter ? item.segment : item);
            if (characters.length > length) break;
        }
        const clipped = characters.length > length;
        const word = clipped ? [...characters.slice(0, length - 1), "…"] : characters;
        const offset = Math.floor((length - word.length) / 2);
        const previous = shown;
        shown = Array.from({ length }, (_, i) => word[i - offset] || " ");
        const version = ++generation;
        const motion = animate && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const cells = shown.map((letter, i) => {
            const cell = element("span", "cell");
            const old = previous[i] || " ";
            cell.append(half("top", letter), half("bottom", letter));
            if (motion && (old !== letter || letter !== " ")) {
                // Old top folds down first. The new bottom unfolds after the hinge.
                // Keep the incoming top and outgoing bottom fixed during the turn.
                cell.replaceChildren(half("top", letter), half("bottom", old),
                    half("top", old, true), half("bottom", letter, true));
                cell.style.animationDelay = (i * 23) + "ms";
                cell.addEventListener("animationend", event => {
                    if (event.animationName === "unfold" && generation === version) {
                        cell.replaceChildren(half("top", letter), half("bottom", letter));
                    }
                });
            }
            return cell;
        });
        display.replaceChildren(...cells);
        get("board-title").className = clipped ? "full-title" : "sr-only";
        get("board-title").textContent = title;
    }

    function render(animate = false) {
        const entry = visible.find(m => m.id === selected);
        get("board").hidden = !entry;
        if (!entry) {
            shown = [];
            return;
        }
        if (animate || get("board-title").textContent !== entry.title || !shown.length) {
            draw(entry.title, animate);
        }
        if (selection === "random" && entry.status === "watched") selection = "auto";
        get("board-label").textContent = selection === "random" ? "Tonight’s pick"
            : selection === "manual" ? "Your selection" : "From your list";
        get("board-meta").textContent = WatchlistCollection.describe(entry);
        get("position").textContent = number(visible.indexOf(entry) + 1) + " / " + number(visible.length);
        get("steppers").hidden = visible.length < 2;
        const possible = visible.some(m => m.status !== "watched");
        get("shuffle").disabled = !possible;
        get("shuffle").title = possible ? "Pick an unwatched title from these results" : "No unwatched titles in this view";
    }

    function fold(value) {
        get("board-body").hidden = value;
        get("fold").setAttribute("aria-expanded", String(!value));
        get("fold").setAttribute("aria-label", value ? "Expand flipboard" : "Collapse flipboard");
    }

    function select(id, random = false) {
        if (!visible.some(m => m.id === id)) return;
        selected = id;
        selection = random ? "random" : "manual";
        fold(false);
        render(true);
        onSelect(id);
    }

    function step(delta) {
        const index = visible.findIndex(m => m.id === selected);
        if (index >= 0) select(visible[(index + delta + visible.length) % visible.length].id);
    }

    get("previous").addEventListener("click", () => step(-1));
    get("next").addEventListener("click", () => step(1));
    get("fold").addEventListener("click", () => fold(!get("board-body").hidden));
    get("shuffle").addEventListener("click", () => {
        const choice = WatchlistCollection.pickUnwatched(visible, selected);
        if (choice) select(choice.id, true);
    });

    return {
        select,
        update(entries) {
            visible = entries;
            if (!visible.some(m => m.id === selected)) {
                const first = visible.find(m => m.status !== "watched");
                selected = (first || visible[0])?.id || null;
                selection = "auto";
            }
            render();
            onSelect(selected);
        }
    };
}
