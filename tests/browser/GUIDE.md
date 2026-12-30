# Stubby V1.13 · Chrome checks

Only use synthetic records. The diagnostic kit keeps its sample reference in readable localStorage to compare migration. This diagnostic kit uses a different name and test pages. Use the clean beta separately for the actual icon, privacy page, layout and store screenshots. Before loading either build, review how Stubby processes Google queries and the matching panel locally, saves titles and statuses in this profile and exposes entries shown in Google to the page. Proceed only if you agree. Use synthetic data.

Use **two temporary, unsigned Chrome profiles** for this exercise. Keep your everyday extension and the earlier Performance Lab untouched. All test titles are synthetic. The test refuses to seed occupied storage, and never clears any list.

## Profile A · Upgrade a list and check it after restart

1. Extract the archive. Make a new empty folder named **Watchlist-QA** outside your project. Copy the **contents** of **01-original** into it. You should see manifest.json directly inside Watchlist-QA.
2. In the first test profile, go to **chrome://extensions**, enable Developer mode and **Load unpacked** from **Watchlist-QA**. Open **Details → Extension options** on **Watchlist QA Original**. Click **Save 20 sample titles** once and wait for PASS.
3. Close the options tab. Copy the **contents** of **02-candidate** into that same Watchlist-QA folder, replacing matching files. Click **Reload** on the existing extension. Keep its path, ID and profile. Its name should become **Watchlist QA Candidate**.
4. Open the candidate popup. Set a disposable passphrase, accept local encryption and leave Google off. Keep this phrase for step 5. Once 20 sample titles are available, reopen **Extension options** and click **Compare 20 titles**. The page briefly opens the dashboard and popup layout in the same tab. Check for PASS. It verifies every stored field, the rendered order, statuses, filters and the three newest entries.
5. Fully exit Chrome, then reopen profile A. Unlock through the popup first. In Extension options click **Compare 20 titles** again. Expect a new-session PASS. Save the JSON report. A session marker rejects a repeated click in the same session. A reload can also reset this marker, so record that you actually exited.
6. With the network off, open the toolbar popup and dashboard, change a sample's status and reopen both. Check the updated status. Do this after the comparison because a status edit changes the reference data. Restore networking.

## Profile B · Clean installation and profile isolation

1. Keep the sample titles in A. In a second empty test profile load the **same upgraded Watchlist-QA directory** through chrome://extensions. Confirm the same extension ID and the candidate name. Keep this profile separate from A.
2. Open the candidate popup and set up an empty encrypted list using a test phrase. Open Extension options and click **Test a clean install** once. Expect PASS for zero initial records, rejection of an invalid year, a successful save with spaces around 2014, all three flipboard labels, a popup edit and a reopened dashboard. Save this profile's JSON. Revisit A to confirm its original collection is separate.
3. Click Lock, unlock again with Google enabled, then follow the live Google checks below in B. Test the toolbar popup itself, beyond the popup layout already exercised as a tab.

## Short live pass

- Record OS version, full Chrome version and channel from About Chrome. No need to include profile names, private URLs or paths.
- Search **bear series** and save The Bear when the matching TV panel is present. Search **the bear** and expect Added. Try **python programming** and confirm there is no action. Try Back and Forward. Report a missing Google panel separately from a missing button beside a valid panel.
- Add Interstellar and Breaking Bad. With the clean test film you should now have four titles. The popup shows 3 of 4. On Google, **my watchlist** shows **Showing 3 of 4**. Expand it to see all four and hide the preview count. Check that native results remain usable. Use Open Dashboard from the toolbar popup.
- In both light and dark themes, use Tab and Enter. Change a status and check the other views. Try a filter and the flipboard. Press Escape on Cancel and again on Remove now in separate attempts. Focus should return to Remove. Then confirm a removal and Undo. Check that only the intended title returns. Check a narrow window for clipping and focus loss. Review extension errors in chrome://extensions.
- In the Google preview, focus a To watch selector and quickly press Down twice. After saving, check for Watched in the same row, popup and dashboard. Use a recent title so it appears in all three. Check that typing in the Google search box never triggers a status change.
- After the four-title check, run the [panel retest](../../release/SIGNOFF.md#panel-retest) for numbered movies and missing release years. Use disposable entries.
- Capture failures with steps, expected and actual result. Avoid sharing private page text. Save both JSON files before removing the temporary profiles.

## What this tests

The original folder uses the archived PoC storage module and extension pages. Its old Google injection has been removed. The candidate includes the unchanged application scripts and the original permission set. Its manifest has a test name and options page. Additional local test scripts run only on the options page and during the guided run. Snapshot evidence and results live in the test extension's own localStorage, separate from chrome.storage.local. Storage and worker tests use the real Chrome APIs. The extension page cannot prove that you selected two profiles, fully exited Chrome, used the stable channel or completed the live Google checks. Those are reviewer observations.

If a step fails, save the report first. A partial setup needs a fresh disposable profile. Never delete your normal extension's data to retry. For a final release decision repeat the core flow on the uninstrumented candidate.
