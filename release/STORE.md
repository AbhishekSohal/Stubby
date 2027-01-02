# Stubby · Chrome Web Store

[Install on desktop Chrome](https://chromewebstore.google.com/detail/stubby/imobianbclhadaebldfhkleacfamlgkl) · [Privacy policy](https://abhisheksohal.github.io/Stubby/privacy.html) · [Support](https://github.com/AbhishekSohal/Stubby/issues)

[GitHub release v0.4.2](https://github.com/AbhishekSohal/Stubby/releases/tag/v0.4.2) · 2 January 2027 · Source commit `c33a285`

## Published listing checked 2 January 2027

- **Stubby 0.4.2** · Entertainment · English · five screenshots · updated 31 December 2026.
- Store ID `imobianbclhadaebldfhkleacfamlgkl`.
- The watchlist is stored unencrypted in the local profile. No account, analytics or sync. Uninstalling removes local data.
- Google Search is optional and off by default. When enabled, Stubby processes queries locally, including unrelated searches, on supported results. The page can read displayed entries. Users can turn this off in dashboard settings.
- See [installation checks](START-HERE.md), [consent and migration](../docs/V1.13.md) and [release evidence](SIGNOFF.md).

For a future release, compare the actual permissions, data handling, disclosures and public policy against that version before submission.

---

## Archive · V1.12 beta

The following notes preserve earlier decisions. Use the 0.4.2 instructions above for the published version.

**Decision on 29 December 2026 · Hold submission.** Review the exact build, policy, support contact and screenshots with the publisher. No live listing, legal clearance, account verification or reviewer approval is claimed.

## Proposed listing

**Name** — Stubby

**Short description** — Save movies and TV shows from Google Search. Type "my watchlist" to see your list, or manage it in the dashboard.

**Detailed description**

Stubby lets you save movies and TV shows while you search Google. It reads the search query and relevant title panel on www.google.com/search locally, including queries unrelated to films. It saves the titles you choose and their viewing status in this Chrome profile. The Google page can read save controls and entries displayed there. To view your list outside Google, open Stubby from the toolbar.

- Select **Add to Watchlist** beside a supported English movie or TV result. Use **+** in the popup to enter a missing title manually.
- Open the toolbar popup for your three latest additions. Change a title to Watching or Watched.
- Search **my watchlist** on Google and expand the panel to see the whole list.
- Open the dashboard to search, filter, sort, undo a removal or pick a random title from your eligible results.

Your saved list is available in the popup and dashboard offline. There is no account, analytics, cloud backup or sync. Removing the extension clears its local list. Google still processes searches you submit. Search layouts vary and some titles need manual entry. Stubby is independent of Google and provides watchlist management only. It does not stream movies or shows.

## Review fields

| Field | Draft or review instruction |
|---|---|
| Single purpose | Keep a personal movie and TV list, including adding titles, tracking progress and choosing a saved title. |
| storage | Save title metadata, viewing state and timestamps in this Chrome profile. Keep the popup, dashboard and the requested Google view consistent across tabs and restarts. |
| Google site access | A top-level content script matches `https://www.google.com/search*`. It acts on the exact /search path to check the submitted query and title panel, attach the save control or show the requested inline watchlist. It leaves native results usable. |
| Other access | No additional host list, history permission, broad tabs permission or remote catalogue. The worker opens the packaged dashboard. |
| Remote code | No. All executable extension code ships in the reviewed archive. The dashboard font is local and its license ships with it. |
| Data practices | Review the current form definitions against search terms, result content, interactions, viewing status and local records. Evaluate browsing activity and website content, including fields rendered into the shared Google page. Document the reasoning for each declaration. Avoid a blanket statement that the extension handles no data. |
| Public contact | Provide an authorized, monitored support address or support URL and verify the publisher account. Review the name for conflicts before submission. |
| Distribution | For a limited store test, review private distribution to designated testers. An unlisted link may be used by anyone who has it. Confirm visibility and publication settings explicitly. |

## Privacy and consent review

1. Read [privacy.html](../privacy.html) against the candidate. The current policy and CSS can be served together as static files on an HTTPS site controlled by the publisher. Publish only those two files together, add a real support route, test in a signed-out browser and supply the actual policy URL. Keep the hosted and bundled versions consistent. A bundled file path cannot serve as a public URL.
2. Review the current [program policies](https://developer.chrome.com/docs/webstore/program-policies/policies), [user data FAQ](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq) and [privacy fields](https://developer.chrome.com/docs/webstore/cws-dashboard-privacy). Confirm the Limited Use statement is accurate and publicly accessible. Review the addition of inline controls on a third-party search page, including its visibility and any applicable rules on search experiences.
3. The present build runs its content script automatically on matching searches, potentially before any popup opens. The two visible notices explain the behavior. They do not establish affirmative consent. Resolve the required disclosure and consent experience before public distribution. If a new opt-in mechanism is needed, block processing until the decision, record the design under ADR-06 and ADR-11 and test grant, decline, revocation and upgrade behavior in a new candidate.
4. The local repository stores readable keys containing normalized titles and readable values. Review at-rest protection for the data handled, including the FAQ’s encryption guidance. Do not claim encryption. Check that page-visible save states and the expanded list are acceptable for the final policy. If the design requires changes, review stored keys, old records, removal, migration and recovery together before shipping. No silent migration occurs in this beta.

## Artwork and screenshots

The [128 px store icon](../icons/128.png), [small tile](brand/promo-440x280.png) and [marquee](brand/promo-1400x560.png) are included. The [source mark](brand/mark.svg) and [renderer](brand/render.cjs) are editable. Render again only when changing the artwork, using Node and Inkscape. Small and marquee tiles are optional. These images do not count as screenshots.

Capture **one to five** genuine views, ideally 1280 × 800, or 640 × 400. Use the clean **Stubby** build, an unsigned profile and sample titles. Keep square corners, use the full frame, and review at the smaller display size. Remove private details by staging the scene before capture. Avoid Google account information, personal searches, IDs, unrelated tabs, developer tools and third-party artwork without appropriate rights.

1. **Dashboard** — Show several public example titles in different states, the flipboard and the actual search/filter toolbar. This is the first choice for a single image.
2. **Manual entry** — Show the real dashboard form with a sample title to demonstrate the fallback.
3. **Choosing a title** — Filter to TV or Watching and show the actual local pick. Include only if it adds information.

One way to capture the dashboard in desktop Chrome is to open the dashboard, open DevTools, toggle the device toolbar and choose a responsive desktop viewport at 1280 × 800 with device pixel ratio 1. Use **Capture screenshot** for the visible viewport. Check the PNG's actual dimensions and that focus, rows and text remain legible. A full-page capture may exceed the required height. Do not substitute the generated promo tiles or prototype screens.

## Controlled submission

Keep the publisher in control of registration, fees, legal attestations, uploading, submission and publishing. Once [SIGNOFF.md](SIGNOFF.md) is clear, verify the approved candidate against its recorded fingerprint, record the source commit and create the reviewed tag in the real project repository. Upload the runtime ZIP only. If a previous upload already used this version or a higher one, increment the manifest version, rebuild and test before resubmission. Verify all store fields and review whether to defer publication. Record submission, review outcome and public availability independently.

Official references checked for this draft include [package preparation](https://developer.chrome.com/docs/webstore/prepare), [images](https://developer.chrome.com/docs/webstore/images), [listing](https://developer.chrome.com/docs/webstore/cws-dashboard-listing), [registration](https://developer.chrome.com/docs/webstore/register), [distribution](https://developer.chrome.com/docs/webstore/cws-dashboard-distribution) and [publishing](https://developer.chrome.com/docs/webstore/publish). Recheck the live rules at submission.
