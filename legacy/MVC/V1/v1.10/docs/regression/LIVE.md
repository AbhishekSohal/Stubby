# V1.10 · Installed Chrome record

**Pending.** Use the [Chrome guide](../../tests/browser/GUIDE.md) or START-HERE.md in the separate kit. Keep the kit in a new test folder. Use two temporary Chrome profiles with sync off. Do not use the sample generator on your personal list.

Record the date, tester, OS version, full Chrome version and channel. Confirm the same unpacked path and extension ID throughout the upgrade and in both test profiles. Keep personal paths, account details and search history out of shared evidence.

| Check | Expected result | Actual result and notes | Outcome |
|---|---|---|---|
| A · T-033, T-047 | Original writer saves 20 samples. Replace files in the same test folder and reload the same extension. All fields, filters, order and popup preview pass. | | Pending |
| A · T-032, T-041 | Fully quit Chrome and reopen. Confirm the actual exit separately. The second comparison reports the same 20 entries and a new session. Save watchlist-upgrade.json. | | Pending |
| A · T-034 | After both comparisons, change a sample offline. The toolbar popup and dashboard retain its new status when reopened. Restore networking. | | Pending |
| B · T-031, T-047 | A separate profile starts empty. The clean check adds one item, changes its status from the popup page and reopens the dashboard. A still has 20. Save watchlist-clean.json. | | Pending |
| B · T-003, T-012, T-040, T-045 | Save from “bear series” with a matching TV panel. “the bear” shows Added. Revisiting or saving from two tabs produces one entry and preserves progress. Back and Forward leave one correct button. | | Pending |
| B · T-043, T-044 | An unrelated search has no action or extension-originated search logging. An unrelated site has no injected UI. | | Pending |
| B · T-053, T-055, T-058 | Add Interstellar and Breaking Bad. With the clean sample and The Bear, toolbar shows 3 of 4. Expand “my watchlist” for all four. Change status across views and check native results. | | Pending |
| B · T-050, T-056, T-057, T-059 | Try both themes, a narrow window, Tab and Enter. Check focus, filters, flipboard, cancel, confirm and Undo. No clipped actions or unexpected errors. | | Pending |
| Ordinary build · T-047 | In a temporary profile with the QA copy disabled, load the ordinary project from a separate path. Save, open the toolbar popup, edit, reopen the dashboard and check Google. | | Pending |

Use Pass, Fail or Blocked for each row. Record a missing Google panel separately from a missing button beside a valid panel. If a result fails, preserve the JSON before retrying and record steps, expected result, actual result, impact, fix and retest. Keep the V1.9 performance observations in [RESULTS.md](RESULTS.md) separate from this record.
