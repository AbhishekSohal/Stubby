// Small DOM substitute for Node. Only implements selectors used by readPanel.
// Keep both flat layouts and the nested layout seen on Google in December.
function node(parentElement, attributes = {}, tag = "div") {
    return {
        parentElement, attributes, tag, textContent: "",
        matches(selectors) {
            return selectors.split(",").some(selector => {
                const s = selector.trim();
                if (s.startsWith("#")) return this.attributes.id === s.slice(1);
                const match = s.match(/^\[([\w-]+)(?:="([^"]+)")?\]$/);
                if (!match) return this.tag === s;
                return match[2] === undefined
                    ? Object.hasOwn(this.attributes, match[1])
                    : this.attributes[match[1]] === match[2];
            });
        },
        closest(selector) {
            for (let n = this; n; n = n.parentElement) {
                if (n.matches(selector)) return n;
            }
            return null;
        }
    };
}

function panelFixture(title, subtitle) {
    const root = node(null, { id: "search" }, "main");
    const header = node(root);
    const heading = node(node(header), { "data-attrid": "title", role: "heading" });
    const details = node(header, { "data-attrid": "subtitle" });
    heading.textContent = title || "";
    details.textContent = subtitle || "";
    const fields = [];
    if (title != null) fields.push(heading);
    if (subtitle != null) fields.push(details);
    return {
        header, heading, details, fields,
        querySelectorAll: selector => fields.filter(n => n.matches(selector))
    };
}
// On the observed Google India results each branch had two wrappers.
// The first common ancestor was three parentElement hops from both fields.
function nestedGooglePanel(title, subtitle) {
    const panel = panelFixture(title, subtitle);
    panel.heading.parentElement = node(node(panel.header));
    panel.details.parentElement = node(node(panel.header));
    return panel;
}
module.exports = { panelFixture, nestedGooglePanel, node };
