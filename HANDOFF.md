# Nargis Mess Calculator — handoff notes

Repo: https://github.com/mamunjoy1-cyber/nargis-mess-calculator (React 19 + Vite 8, GitHub Pages, base `/nargis-mess-calculator/`)

## Rules from the owner (Abdullah)
1. Do not remove or break existing features.
2. Preserve all localStorage data and storage keys.
3. No unnecessary rewrite; keep React/Vite architecture.
4. Bengali + English on every page.
5. Run `npm run build` after every change; keep GitHub Pages compatibility.
6. Explain each proposed change BEFORE major modifications and wait for approval phase by phase.
7. Reply to the owner in Bengali.

## Storage that must never change shape
localStorage (all start with `nargis-mess-`): `data-v1` (batches, residents), `deposits-v1`, `expenses-v1`, `market-v1`, `item-catalog-v1`, `manager-list-v1`, `name-v1` (plain text), `settings-v1`, and NEW in Phase 2: `language-v1` (`bn` | `en`).
IndexedDB: db `nargis-mess-receipts` v1, store `receipts` (indexes `date`, `marketId`).
Backup/Restore only touches keys starting with `nargis-mess-` plus the receipts store.

## Roadmap status
- **Phase 0 Cleanup — DONE.** Stale `*-backup.jsx` copies removed from src/; redundant effect removed from `MarketManagement.jsx`.
- **Phase 1 Data safety — DONE.** `src/services/backupService.js` + `src/pages/SettingsManagement.jsx`. Backup includes receipts; restore validates first, saves a safety copy, rolls back on failure, never touches other apps' keys; old v1 backups still restore.
- **Phase 2 Navigation + language foundation — DONE.**
  - `src/i18n/` (translations.js, LanguageContext.js, LanguageProvider.jsx, useLanguage.js): language is saved (`nargis-mess-language-v1`), `<html lang>` follows it. Pages can call `useLanguage()` → `{ isEnglish, t, setLanguage }` instead of receiving props. Add new texts to `translations.js`.
  - `App.jsx`: language from the hook; top bar title/subtitle per page in both languages; phone bottom bar = Home, Deposit, Expense, Market + "More" sheet (Residents, Batches, Mess Manager, Reports, Settings). Which pages sit in the bottom bar is set by `mobilePrimaryItems` (menuItems positions).
  - `App.css`: styles for the More sheet (phones only).
- **Phase 3 Translate pages — IN PROGRESS** (one page per step; build + real-browser test after each).
  - **3a DONE: Residents + Batches pages.** All texts moved to `src/i18n/translations.js` (keys like `resident.title`, `batch.total`, shared `common.*`). Pages use `const { t, tv } = useLanguage()`. `t('key', { count: 3 })` fills `{count}`. `tv(type, savedValue)` shows a translated name for values that are SAVED in English: types `group`, `groupShort`, `status` (e.g. saved "Senior Group" shows "সিনিয়র গ্রুপ" in Bengali). Saved values never change. In Bengali mode these pages now say "সদস্য"/"ব্যাচ" (same words as the sidebar) instead of mixed English words.
  - **3b DONE: Deposits page** (`DepositManagement.jsx`, keys `deposit.*`). Logic untouched (including the old demo-record cleanup on load); only display text changed. Test note: the taka sign ৳ is U+09F3, inside the Bengali Unicode block, so tests that look for "no Bengali text" in English mode must exclude it.
  - **3c DONE: Expenses page** (`ExpenseManagement.jsx`, keys `expense.*`). Only display lines were changed (edited by line number so saved Bengali words stay byte-identical). Expense categories are SAVED in Bengali (বাজার, গ্যাস, বিদ্যুৎ, পানি, বাড়ি ভাড়া, পরিবহন, রক্ষণাবেক্ষণ, অন্যান্য) and must stay that way; `tv('category', value)` shows English names in English mode (the map in `translations.js` valueLabels.en.category was generated from the page's own `categories` list). Market-derived rows on this page build their note text at render time ("Shop / Buyer / Items" via `t`), nothing extra is saved. `ReportManagement.jsx`, `MarketManagement.jsx`, `App.jsx` contain the same saved words বাজার / অন্যান্য (checked byte-identical): when translating those pages keep the saved values and use `tv('category', ...)` for display. Rule for all remaining pages: never retype saved Bengali words — change only display lines, or copy the words programmatically.
  - **3d DONE: Market & Receipts page** (`MarketManagement.jsx`, keys `market.*`). Display text only; the default item list, UNITS, CATEGORIES, saved defaults ('অন্যান্য', 'কেজি') and the staff buyer name are byte-identical (staff name now the `STAFF_BUYER` const). English names for saved values: `tv('marketItem'|'unit'|'marketCategory', value)` (maps in `translations.js` valueLabels.en); the staff buyer is shown with `buyerLabel()`. Item search also matches the shown (English) name. Auto-generated market titles (built from item names) are saved Bengali text and stay as saved. alert/confirm/prompt texts are bilingual (modals come in the design step). The Preview-button-saves-directly bug is untouched (Phase 4). Tested in Chromium (phone 390px): English page has no Bengali left, save flow + alerts, Bengali mode. TIP: when scripting edits on Bengali text, normalise য় (U+09DF vs U+09AF+U+09BC) or copy from the file.
  - **3e DONE: Reports page + Excel + PDF** (`ReportManagement.jsx`, keys `report.*` and `xl.*`). Page text, status/share messages, Excel sheet names and column headers follow the language (PDF is a picture of the page, so it follows too). Saved values untouched: default category 'অন্যান্য' stays as saved, shown via `tv('category', ...)`; group via `tv('group', ...)`. Receipt-load error is a `receiptError` flag (so the effect has no `t` dependency). Tested in Chromium (en + bn): no Bengali left in English mode, Excel opens with correct sheets/headers in both languages.
  - **3f DONE: Dashboard leftovers** (`App.jsx` Dashboard, keys `dash.*`). Stat notes, summary rows, resident overview, recent-activity table (type/headers/empty text), quick actions, footer all use `t()`. Saved values untouched: group via `tv('group', ...)`, category via `tv('category', ...)`; activity type labels are computed at render, nothing saved. Bengali mode says "সদস্য" instead of mixed "Resident". Tested in Chromium (phone 390px, en + bn): no Bengali left in English mode, no console errors. **Phase 3 is complete.**
  - **Phase 4 DONE: Fixes** (all tested in Chromium, en mode, no console errors):
    1. Market "Preview" now opens a real preview modal (title, date, shop, buyers, items, total, new-receipt count) with "Confirm and save" / "Back to edit". Save logic moved to `confirmSave()`; `handleSubmit` only validates then opens the preview. Keys `market.preview*`.
    2. Removed/renamed default catalog items no longer return: new key `nargis-mess-item-removed-v1` (lowercased default names) filtered at load in `MarketManagement.jsx` (`markDefaultRemoved`). Saved items still win over defaults.
    3. Renaming a resident (name/group/batch) or a batch now updates old deposits: new `src/services/depositSync.js` (`syncResidentToDeposits` by `residentId`, `renameBatchInDeposits` by old batch name). Very old deposits without `residentId` are left as is.
    4. Deleting a resident who has deposits shows a warning with count and total (`resident.confirmDeleteWithDeposits`); deposits are never deleted.
  - Still browser `confirm`/`alert` for these; replaced by the app modal in the Design phase.
  - **Design step A DONE: app dialogs.** `src/components/DialogProvider.jsx` (+ `DialogContext.js`, `src/hooks/useDialog.js`) replaces every browser alert/confirm/prompt (Residents, Batches, Deposits, Expenses, Market, Settings restore). API: `const { showAlert, showConfirm, showPrompt } = useDialog()`, all return Promises (`await showConfirm(msg, { danger: true, confirmLabel })` → true/false; `showPrompt` → text or null). Buttons use `common.cancel`, `common.delete`, `dialog.ok`, `dialog.confirm` (both languages). Styles at the end of `App.css` (`.app-dialog*`). Esc cancels, Enter confirms a prompt, focus returns to the opener, phone buttons are full width. Mess Manager menu item hidden via `hidden: true` in `menuItems` (App.jsx), page code untouched. Tested in Chromium (phone 390px): alert, confirm cancel/accept, prompt rename, Bengali text, 0 native dialogs, 0 console errors. Owner chose: clean white + deep-green look, modals first.
  - **Design step B DONE (owner approved the sample): green look + logo + name.** Colours switched app-wide in `App.css`/`index.css` (deep green #166534/#14532d, light tint #ecf7ef, ink #14231a, page bg #f6f9f7; gold tint #fdf1dc for accents). Owner's own college seal (IMG_1736.jpeg, 447px) → `public/logo.png` (256px), `public/favicon.png`, `public/apple-touch-icon.png`, `public/icons/icon-192|512|maskable-512.png`, `public/manifest.webmanifest` (no service worker yet). Sidebar shows the logo; phone top bar shows it too (`.topbar-logo`, below 700px). App name: default shows **নার্গিস মেস ম্যানেজার** (bn) / **Nargis Mess Manager** (en) via `src/utils/messName.js` (`displayMessName`); a custom name typed in Settings is kept as typed. `<title>` is now "Nargis Mess Manager". Ask the owner for a larger/SVG logo if he has one (icons are upscaled from 447px).
  - NEXT (old note, step B is now done): build a sample of the clean green look (one page) and get the owner's approval before applying app-wide. (old note: Phase 5 Design (own modal in both languages, sample look for approval first, ask the owner which look they like; optionally hide the empty Mess Manager sidebar item).
- Phase 4 Fixes: Market button says "প্রিভিউ" but saves directly; deleted default catalog items reappear on reload; old deposits keep stale resident/batch names after rename; resident delete has no guard when deposits exist.
- Phase 5 — Mess Manager page: DROPPED for now (owner: the charge is the same whether or not members eat, so meal-based calculation is not needed live). Possible later: per-resident monthly ledger, selectable-text PDF, local fonts.
- Design step (after Phase 4, agreed with owner): app's own modals replacing alert/confirm (bilingual, phone-friendly) and a tidier look; show a sample to the owner before applying everywhere. Ask the owner what look he wants.
- Security / accounts / backup (after the site work, owner wants these): needs planning together. A PIN lock only deters casual users (data is in the browser); real accounts or automatic cloud backup need a server-side service such as Firebase and may change the data structure — plan it with the owner before building.
- Phase 6 Performance/deploy: lazy-load Reports (xlsx/pdf-lib/html2canvas make the bundle ~1.2 MB), add lint+build check to the GitHub workflow, page title, optional PWA/offline.

## Known baseline
`npm run build` passes. `npm run lint`: 0 errors, 0 warnings.
Tested in a real Chromium browser (phone 390px + desktop): all pages open, Market save flow, Backup/Restore (new and old format, bad file), language persistence, More menu.
Not tested: a real phone, the live GitHub Pages site, very large receipt sets.

## Phase 5c — Monthly responsibilities (owner's requests after localhost testing)
- Owner clarified: the people given duties are already in the resident list. **Managers** (full responsibility) are usually Senior-group members; the rest are **assistants**. Their duties: collecting ৳ from each batch and handing it to the managers, and going to the market. Roles change every month.
- DONE: new page **দায়িত্ব বণ্টন / Responsibilities** (`ResponsibilityManagement.jsx`, keys `resp.*`). Pick a month, set each active resident to none/manager/assistant (autosaves), "copy last month's roles" button. Stored in `data.responsibilities['YYYY-MM'] = { managers:[{id,name}], assistants:[{id,name}] }` inside `nargis-mess-data-v1` (so backup/restore already covers it). Helpers in `src/utils/responsibility.js` (`getMonthResponsibility`, `withMonthRole`, `withCopiedMonth`).
- DONE: market buyer list fix. Root cause: `residentNames` was read once from localStorage, which is empty until residents are edited once (default residents live only in memory), so only "বুয়া/স্টাফ" showed. Now uses `useMessData()`; the market date's month managers/assistants come first with a ★.
- Mobile bottom bar now picks its 4 items by label (not index), so adding menu items is safe.
- NEXT (owner-approved order): **Collection page** (per batch: students, ৳ per head, total, collected, due, who is due, collector chosen from the month's responsibles; per-head amount is a new field per batch) → **Reports with daily/custom date range + item-wise + day-by-day tables** → **Dashboard additions** (logo header, manager/assistant names, comparison with last month, who spent how much, item-wise spend). Then Phase 6 (speed/deploy).
- Open question for owner: should collected money be tracked as "handed over to manager" (batch collector → manager)? Not built yet.

## Phase 5d — Collection page (DONE)
- New page **কালেকশন / Collection** (`CollectionManagement.jsx`, helpers `src/utils/collection.js`, keys `coll.*`), menu item after Deposit. Month picker + one **per-person amount per month** (default ৳2150; a new month starts from the latest earlier month's amount; changing it only affects that month and later months that have no amount of their own).
- Per batch card: students (active residents whose `room` = batch name), paid in full, still due, expected, collected, due, handed over, still with collector; collector chosen from the month's managers/assistants (★) then other residents; details: who is due (with partial amounts) and handover list. Handover = collector gives ৳ to a manager (amount, date, receiver); cannot exceed what the collector holds.
- "Who paid" is NOT stored: it is worked out from deposits (`nargis-mess-deposits-v1`) of that month by `residentId`. Deposit page stays the only place to record payments.
- Stored in `data.collections['YYYY-MM'] = { perHead, batches: { [batchId]: { collector, handovers[] } } }` (inside `nargis-mess-data-v1`, so backup/restore covers it).
- Known limit: student count and dues use the CURRENT active residents, so an old month changes if residents are added/removed later. A per-month snapshot could be added if needed.
- NEXT: reports with daily/custom date range + item-wise + day-by-day tables → dashboard additions (college header, managers, last-month comparison, who spent how much, item-wise) → Phase 6.

## Phase 5e — Reports: periods, item comparison, day-by-day (DONE)
- Report page now has a **type selector: month / one day / custom dates** (`src/utils/reportPeriod.js`: `getPeriod`, `inRange`, `buildItemRows`, `buildDayRows`). Everything (cards, tables, receipts, Excel, PDF, share) follows the chosen period. File names use `fileLabel` (e.g. `Nargis-Mess-Report-2026-11-01_to_2026-11-03.xlsx`).
- New tables: **আইটেমভিত্তিক বাজার** (quantity, ৳, unit price, previous quantity, difference) compared with the previous period (previous calendar month for month mode; previous day for day mode; the same-length window right before for custom), and **Day-by-Day** (deposits, spending, details with buyer names). Two new Excel sheets: Items, Day by Day.
- Items are matched by name AND unit. Same name with a different unit shows "Different unit" instead of a wrong comparison; items bought before but not now show "Not bought this time". Old market records without `items` appear as one line (title, qty 1, no unit) so totals still match.
- Not included on purpose: per-person quantities (member count per month is not recorded; a per-month snapshot would be needed).
- Expense page: the category "বাজার" is no longer offered for new expenses (shopping belongs on the Market page; both are added together on the dashboard, so entering it twice doubles the cost). Old expenses keep it; it is still in the filter and shows when editing an old record. New-expense default category is now গ্যাস.
- NEXT: dashboard additions (college header with logo, this month's managers/assistants, last-month comparison, who spent how much, item-wise highlights) → Phase 6 (speed/deploy). Optional: per-month student snapshot for the Collection page.

## Phase 5f — Dashboard additions (DONE)
- `App.jsx` Dashboard now has: header with college logo + mess name (`displayMessName`) + selected month; **"In charge this month"** (managers ★ and assistants from `getMonthResponsibility`, link to the Responsibilities page, message when nobody is set); **comparison with last month** (deposit, total spending, market, general, balance; red/green arrows, "—" when last month has no records); **top 5 market items** by cost with up/down vs last month and a link to Reports. Keys `dash.team*`, `dash.compare`, `dash.col*`, `dash.item*`, `dash.topItems`, `dash.itemsAll`.
- New helper `src/utils/dashboardStats.js` (`monthTotals`, `percentChange`, `topItems`, `previousMonth`); item rows reuse `buildItemRows` from `reportPeriod.js`, so numbers match the Reports page. Read-only: no storage keys or shapes changed.
- Owner decision: **"who spent how much" was NOT built** (the money is with the two Senior managers; staff only occasionally shop). Don't add it unless asked.
- Tested in Chromium (390px + 1280px, en + bn): no horizontal scroll, no Bengali left in English mode except saved record titles, lint 0 problems, build passes.
- NEXT: Phase 6 (lazy-load Reports, lint+build in the GitHub workflow, optional PWA/offline, local fonts). Still untested on a real phone and the live GitHub Pages site.

## Phase 5g — Manager cash + per-month member list (DONE)
- **Per-month member list** (Collection page). New optional field `data.collections['YYYY-MM'].students = [{id, name, room, batchId}]` (additive, inside `nargis-mess-data-v1`). The CURRENT month's list refreshes automatically (effect in `CollectionManagement.jsx` using `needsStudentSnapshot` / `withStudentSnapshot`); once the month has passed it stays frozen, so old months no longer change when members come/go. Months without a saved list still use today's active members; for a past month a note + button "Keep today's list for this month" lets the owner freeze it. Paid amounts still come from deposits by `residentId`. Helpers in `src/utils/collection.js`.
- **Cash in the managers' hands** (panel on the Collection page, keys `coll.cash*`, `computeManagerCash`). Received = handovers `to` a manager (per person shown); spent = market + general expenses (no person on spending, so both managers are counted together, same as the dashboard). Shows this month (received, spent, balance) AND running total up to that month (received so far, spent so far, in hand now). Owner was unsure whether leftover should roll over, so both views are shown. Red + hint if spending exceeds received (other money not recorded). Money from sources other than handovers is not counted (owner chose "handovers only").
- Open: dashboard does not show this cash figure yet (could add a small card).

## Phase 6 — Speed / deploy (PARTLY DONE)
- DONE: Reports page is lazy-loaded (`React.lazy` + `Suspense` in `App.jsx`, key `pageLoading`). Main bundle 1,300 KB -> 388 KB; the Reports chunk (xlsx/pdf-lib/html2canvas, 919 KB) loads only when Reports is opened. Tested in Chromium (en + bn): chunk not requested before opening, page opens, no console errors.
- DONE: `.github/workflows/deploy.yml` runs `npm run lint` before `npm run build`; also runs on pull requests to main (deploy job skipped for PRs).
- Still untested: real phone, live GitHub Pages site (the lint step in the workflow has not run on GitHub yet).

## Phase 6b — Offline app, local fonts, address-independent build (DONE)
- **Offline (PWA).** `vite.config.js` plugin `offlinePlugin` writes `dist/sw.js` from `sw-template.js` with the version (hash of the file list) and every built file (JS, CSS, fonts, icons, `index.html`; `.woff` duplicates skipped). After ONE online visit the whole app (including Reports and fonts) opens offline. Saved data (localStorage/IndexedDB) is never touched by the service worker. Cache names start with `nargis-mess-calc-`; old versions are deleted on activate.
- **Updates.** A new version downloads in the background and waits; `src/components/UpdateNotice.jsx` (registers the worker in production only, checks again when the app regains focus) shows a bilingual bar "A new version of the app is ready — Update now / Later" (keys `update.*`, styles `.update-notice`). "Update now" sends `SKIP_WAITING`, the page reloads once on `controllerchange`. Tested in Chromium: offline home + Reports + fonts, data kept, update notice, old cache removed, no errors.
- **Local fonts.** Google Fonts `@import` removed; `@fontsource/hind-siliguri` (bengali + latin) and `@fontsource/inter` (latin), weights 400-700, imported in `src/main.jsx` (new npm dependencies).
- **`base: './'`** (was `/nargis-mess-calculator/`): the site works from any address — repository name, renamed repository, custom domain, Cloudflare Pages — without rebuilding. Do not set it back to an absolute path.
- Dev note: the service worker is only registered in production builds (`npm run build` + `npm run preview`), not in `npm run dev`. If something looks stuck on a phone, close and reopen the app, then press "Update now" when the bar appears.
- Deploy steps and short-link options for the owner are in `DEPLOY.md`.

## Phase 7 — Real-life structure: monthly duty team, batch-level Collection, tidy menu (DONE)
Owner explained how the mess really works (see decisions below); the app was reorganised to match.
- **Decisions (owner):** "members" = the ~20 girls who run the mess THIS month (new set every month). Senior managers hold the accounts and main money; assistants collect money from batches, hand it to the managers and help in the market. Students are NOT tracked by name: only counts per batch (students, paid, due). Batches leave when they finish their studies. Collection IS the deposit. "Who spent how much" is not wanted.
- **Menu (8 tabs, in this order):** Dashboard, Collection, Market & receipts, Expense, This month's duties, Batches, Reports, Settings. Hidden (code and data kept, `hidden: true` in `menuItems`): Resident Management, Deposit Management, Mess Manager. Phone bottom bar: Home, Collection, Market, Expense + More. All icons are one set of SVG line icons in `src/components/NavIcon.jsx` (no emoji, no font; `icon` in `menuItems` is a key of that file).
- **Collection page (`CollectionManagement.jsx`, `utils/collection.js`)** is a per-batch table: Batch | Students (typed; a new month starts from the last typed number) | Per person | Expected | Paid (people) | Collected ৳ | Due (people) | Due ৳ | Last month's due (information only, not added), plus a Total row. On phones each batch is a small card (CSS with `data-label`). Under the table, one panel per batch: payments list + "add payment" (date, how many, total amount; each can be deleted), collector, handovers to managers. Due people/amount are computed. Adding more people than are still due is refused. Ended batches are hidden in new months but shown in months where they have data. "Cash in the managers' hands" panel kept (handovers minus market+general spending; this month and running total).
- **Data (additive, inside `nargis-mess-data-v1`):** `collections[month].batches[batchId] = { students, payments: [{id,date,count,amount}], collector, handovers }`; `batches[i].ended` (true when a batch has left). The old `collections[month].students` array (Phase 5g snapshot) is ignored now. Old months that only have deposits by resident show nothing in the new table, but those deposit records still count in dashboard/report totals.
- **Deposits stay the single source for totals:** every collection payment is also written to `nargis-mess-deposits-v1` as `{id:'coll-<paymentId>', source:'collection', collectionPaymentId, name:<batch>, batch:<batch>, amount, date, note:'Collection · <count>'}` (`syncPaymentToDeposits` / `removePaymentFromDeposits`), so Dashboard and Reports are unchanged. Deleting a payment removes its deposit record.
- **"This month's duties" page (`ResponsibilityManagement.jsx`, menu id still 'দায়িত্ব বণ্টন')** replaces both Residents and Responsibilities: pick a month, add a name + batch + role (Senior manager / Assistant), change or remove roles, copy last month's list; people who served earlier but not this month sit in a collapsed list to bring back. Adding a name also creates a resident record (so Market/Collection pickers keep working).
- **Batches page:** "Mark ended / Reopen" per batch, shows the current student count (from Collection). FIXED an old bug: renaming a batch dropped `responsibilities` and `collections` from the data (it now spreads `...data`).
- **Dashboard:** first card is now "In charge this month" (senior/assistant counts); the old Resident overview panel is now "Collection by batch" (paid/total students and amount); quick actions point to Collection / duties.
- Tested in Chromium (390px + 1280px, en + bn): ended batch hidden from forms, team saved, students/payments/handover maths, too-many refusal, deposit records created and removed, dashboard panels, no horizontal scroll, no console errors; lint 0 problems, build passes.
- NEXT: owner test on real phones; then decide on cloud backup/login (Firebase) — biggest remaining item. Optional: per-month student/paid history report, Excel/PDF columns for the new collection table (the Reports page still exports deposits as records).

## Phase 7b — Developer information (DONE)
- Card at the bottom of Settings (`src/components/DeveloperInfo.jsx`, keys `dev.*`): photo (or the first letter in a circle), name, role, optional email and phone links, "made for Nargis Memorial Nursing College hostel mess", and "App last updated: <build date>" (`__BUILD_DATE__`, set in `vite.config.js` `define`, declared as a global in `eslint.config.js`) so it is easy to see which version a phone is running.
- Owner edits ONLY `src/config/developer.js` (`name`, `email`, `phone`, `photo`). Empty email/phone/photo are hidden; for a photo, put the file in `/public` and write its file name (falls back to the initial if the file is missing). Filled in: name "Abdullah Al Mamun", email Mamunjoy143@gmail.com, photo `public/developer.jpg` (400x400 crop, also in the offline file list in `vite.config.js`). Phone is still empty.
## Report sheet design (DONE, design only; owner sent a sample screenshot)
- Owner clarified: keep the existing system and all sections; only the LOOK of the report preview/PDF changed. Data, storage keys and calculations are untouched.
- `ReportManagement.jsx`: the top of the print area is now a sheet header (logo, college name `COLLEGE_NAME`, subtitle `report.sheetSubtitle`, managers/assistants of the period's first month via `getMonthResponsibility`) + a compact green summary box (4 figures with record counts) + one comparison line (spending vs previous period, hidden when the previous period has no records; keys `report.compare*`). All old sections (items, day-by-day, market details, categories, members, summary, receipts) stay, restyled in compact bordered tables (CSS at the end of `App.css`, `.sheet-*` and `.report-print-area ...`); table cells now wrap, so the item table fits on a phone without side scrolling.
- PDF: `makePDFFile` draws the sheet at A4-like width (794 css px, class `pdf-mode`, via html2canvas `windowWidth` + `onclone`, scale 2), so it no longer depends on the phone width. Pages end only before a section or table row (`measureBreakPoints`), never inside a row; a tiny tail (footer note) stays on the last page; "n / total" page numbers are drawn on the report pages. Receipt pages are appended as before. Table headers are NOT repeated on a new page (not done).
- Tested in Chromium (390px + desktop, bn + en, 28 days of data): 3-page PDF checked page by page, no console errors, lint 0 problems, build passes. Not tested on a real phone.

## Dashboard colours (DONE, colours only; owner sent a sample screenshot)
- Only colours changed on the Dashboard (`App.jsx` class names + end of `App.css`); no text, data or logic changed. Total deposit card = light green, total expense card = light red, balance card = deep green with white figure (light red if negative) and gold note; market/general amounts in the monthly summary are red (`negative`), deposit amounts green (`positive`); recent-activity amounts and comparison arrows use stronger green/red; panel titles darker.
- Owner chose colours only: the sample's "who spent how much" list and the "spent more than last month" sentence were NOT added (the comparison table already exists).
- Applying the same green/red rule to the Deposit, Expense and Report pages is NOT done; offered to the owner as a possible next step after he sees the dashboard.
- Tested in Chromium (390px, bn): colours render, 0 console errors, lint 0 problems, build passes.

## Menu icons (DONE, owner chose "colourful emoji")
- `menuItems[].icon` in `App.jsx` are now emoji: Dashboard 📊, Residents 👥, Batches 🎓, Responsibilities 📋, Deposit 💰, Collection 💵, Expense 💸, Reports 📄, Settings ⚙️, Market 🛒, More button 📂 (hidden Mess Manager keeps 🍽). Same icons in the sidebar, phone bottom bar and More sheet. Sizes: `.nav-icon` 19px, bottom bar 22px (end of `App.css`). Labels, order and pages unchanged. Emoji look depends on the phone's emoji font; if the owner wants identical icons everywhere, option B (own SVG line icons, green) was offered.
- Tested in Chromium (390px + desktop, bn): bottom bar, More sheet, sidebar; 0 console errors; lint and build pass.

## Market entry form redesign (DONE, look + way of choosing only; owner sent a phone photo of another app's form)
- `MarketManagement.jsx` form is now step cards (CSS `.mk-*` at the end of `App.css`): card "Market details" (title / shop / date stacked), card "Who shopped" (tap-chips: this month's managers/assistants with ★, plus Hostel staff and anyone already chosen; the old dropdown stays for other members; add-new-buyer and manage-list buttons kept), then the item entry box with steps 1 Item (search box + "often bought" chips from saved records + button to show the full list + editable selected-item name + "rename in list" button + add-to-list button), 2 Quantity (number + unit chips scrolling sideways), 3 Total price, 4 Category and note, then the save-item button.
- All state, handlers, saved data shape, multi-item records, copy-from-previous, receipts, preview-before-save and the catalog manager are unchanged. Keys `market.step1..4`, `market.infoTitle`, `market.quickItems`, `market.showAllItems`, `market.hideAllItems`, `market.selectedItem`, `market.editNameBtn`.
- Not taken from the sample: market + expense on one page (kept separate to avoid double counting).
- Tested in Chromium (390px, bn): chips, quick item, unit chip, price, save item, preview, confirm; saved record has item and buyer; no page overflow; 0 console errors; lint and build pass. Not tested on a real phone.

## New default market items (DONE; from the owner's handwritten shopping-list photos)
- Appended 17 items at the END of `DEFAULT_ITEMS` in `MarketManagement.jsx` (ids are index based, `default-N`, so existing saved ids stay valid): cooking salt, table salt (packet), whole dried chilli, dried chilli powder (kg), Harpic, Vixol, Vim powder (gram), Vim bar, polythene (kg), Wheel powder (packet), bleaching powder (gram), broom, scrubber (মাজনি), large gamchha, paan, supari, zarda (category `অন্যান্য`, piece unless noted). English names added to `marketItem` in `translations.js`.
- Gas default unit changed from `সিলিন্ডার` to `বোতল`; a saved copy of Gas that still has the old default unit is switched to `বোতল` at load (a unit the owner changed himself is left alone).
- Tested in Chromium: old saved list (68 items) upgrades to 85 items with unique ids, search finds the new items, gas selects the bottle unit, 0 console errors; lint and build pass.

## Phase 8 — Collection Report page + dashboard manager cash
- New menu page "কালেকশন রিপোর্ট" / "Collection Report" (after Reports): `src/pages/CollectionReport.jsx` (lazy-loaded). Month picker; batch table with totals, each payment, handovers to managers, manager cash; PDF (`src/utils/sheetPdf.js`) and Excel (3 sheets). Read-only: no saved-data keys or shapes changed.
- Dashboard: "Cash in the managers' hands" panel (uses `computeManagerCash`), link opens Collection.
- New translation keys: `collrep.*`, `dash.cashOpen`, `dash.cashNone`. New icon key `collreport` (🧾 / SVG).
- Menu is now 9 numbered items (Collection Report is no. 8, Settings no. 9).

## Phase 9 — Prepare new month + receipt photos
- Collection page: "Prepare this month from last month" button (`prepareMonth` in `src/utils/collection.js`). Fills only what the month is missing: per-person amount, students and collector of each running (not ended) batch, duty team. Payments/handovers are never copied. Shows what it filled; saved-data shapes unchanged.
- Market form: "📷 Take photo" button (camera via `capture="environment"`), files now add up (and can be removed one by one), and images are shrunk before saving (`src/utils/imageCompress.js`: max 1600 px, JPEG 72%; PDFs/GIFs untouched). A 19 MB test photo became ~650 KB.

## Phase 10 — Collection page as one table with typing inside
- `CollectionManagement.jsx`: one table for desktop and phone. Students are typed in the row; on desktop each row also has "people + amount + Add" inputs (amount fills itself as people x per-person until typed by hand; Enter adds). Phone shows 5 columns (Batch, Students, Paid, Collected, Due); the other numbers and the same entry inputs are in the row that opens when the batch name is tapped. The old separate per-batch panels are gone: payments list, collector and handovers now live in that opened row. `usePhone()` (matchMedia 700px) sets the detail row colSpan (5 phone / 10 desktop).
- Saved-data shapes unchanged. Payment still syncs to the deposits list as before.

## Phase 11 — WhatsApp share (Collection Report page)
- "Send text on WhatsApp": opens `wa.me/?text=` with a ready summary (totals, one line per batch, manager cash); the person picks the chat. "Prepare PDF to share" makes the report PDF, then "Share PDF" opens the phone's share sheet with the PDF and the same text (`navigator.share` with files); browsers without file sharing download the PDF instead and say so. No server, no saved-data change. Keys `collrep.wa*`.
- Tested in Chromium (text link, PDF prepared, both languages). The real phone share sheet is NOT tested (needs a real phone).

## Phase 12 — Safer backups
- Settings → Backup: choice "with receipt photos" or "data only" (data-only has no `receipts` field, so restoring it keeps the receipts already on the phone), "Share Backup" (phone share sheet: Drive / WhatsApp / e-mail; falls back to download), shows "Last backup: N days ago".
- Last-backup date is stored under `nargis-last-backup-v1` (NO `nargis-mess-` prefix on purpose, so a restore never turns it back). `nargis-backup-snooze-v1` = reminder snoozed today.
- Dashboard: yellow reminder when data exists and the last backup is 7+ days old or missing; buttons "Take backup now" / "Not today".
- `main.jsx` asks the browser for persistent storage (`navigator.storage.persist`); Settings shows the answer.
- Tested in Chromium: reminder, snooze, data-only vs full file, share (mocked share sheet), full wipe + restore round trip (data equal, receipt back), both languages. Real phone share sheet NOT tested.

## Phase 13 — Red required fields (all forms), Expense page, duty page name edit
- **Red fields:** `src/hooks/useFormErrors.js` + `src/components/FormBits.jsx` (`FieldError`, `Req`). One rule everywhere: wrong/empty field turns red with a short red message, red star on required labels, page scrolls to the first red field (the visible one), typing clears it. The browser's own `required` messages and `showAlert` for these checks were removed. Applied to: Market (date, buyers, items, draft item boxes), Expense, Collection (per-person amount, students, payment people/amount, handover amount), Batch name, duty add form. Deposit and Resident pages are hidden from the menu and were not changed. Keys `form.*`, `market.red*`, `batch.nameLabel`.
- **Expense page** (`ExpenseManagement.jsx`): inline step cards (1 which expense, 2 amount, 3 date + note) like Market. Name chips: "same as last month" (tap fills name + category + amount), common names, search, "show all", add / rename / remove names. Choosing a name sets the category (changeable). Names list: `nargis-mess-expense-items-v1`; removed defaults: `nargis-mess-expense-items-removed-v1`; defaults `DEFAULT_EXPENSE_NAMES` (ids `exp-default-N`, only ever append at the END; English names in `valueLabels.en.expenseItem`). Expense record shape unchanged. No "who spent" field (owner decided not needed).
- **Duty page:** the name can be edited in the row. It changes ONLY that month's list (`withMonthName`); `getMonthResponsibility` now prefers the name saved in the month, so earlier months keep their old names. If the person already has collector/handover records this month, a confirm asks "spelling fix?" (yes = new name on those records too, `withPersonNameInCollections`). No new data structure (the plan's `data.months` was NOT created: `data.responsibilities` already is the monthly list).
- Tested in Chromium at 390px, bn + en: red fields on all pages above, expense save / last-month chip / new name, rename warning, plus earlier backup/market/collection/report tests all still pass.

## Phase 14: Live online view + login + cloud sync (Firebase)

- **Who sees what:** everybody (no login) sees only a read-only "live accounts" page built from `public/*` documents (batch collection table, payments, market, other expenses, duty team, totals). No receipts, settings or resident list. After login (3 staff users) the normal app opens and syncs.
- **Logins:** plain usernames `admin`, `manager`, `manager1` (see `src/cloud/firebaseConfig.js`). Firebase needs e-mail, so the app adds `@nargis-mess.app`. Users are created by hand in the Firebase console (Authentication → Users). Password reset = admin in console; each person can change their own password in Settings.
- **Roles:** admin = everything incl. Restore, batches page, duties page, login log. Manager = daily work + backup. (Only the UI hides admin items; the Firestore rules allow all three staff to write `mess/*`. Delete buttons are not role-limited yet.)
- **Rules:** `firestore.rules` (paste into Firebase console → Firestore → Rules → Publish). Only the three staff e-mails can write; `public/*` readable by all; `logins/*` readable by admin only.
- **Sync (`src/cloud/cloud.js`):** `installStorageWatch()` patches `Storage.prototype.setItem/removeItem` for `nargis-mess-*` keys (language key excluded), so no page changed. Each key = one Firestore doc `mess/<key>` `{value, updatedAt, by, device}`; last write wins per key (phase 1: one person writing at a time is safest). Sync stamps live in `nargis-sync-meta-v1` (NOT prefixed `nargis-mess-`, so backup/restore ignores it). First login: waits for the server answer, then uploads/pulls; if the phone has unsynced data and the cloud differs it asks once (OK = phone wins, Cancel = cloud wins; a copy of the phone data is kept in `nargis-precloud-copy-v1`). Remote changes show a "refresh" chip; offline writes queue in Firestore's persistent cache.
- **Login log:** username, time, device (UA summary) and IP (from api.ipify.org, best effort; can be faked by editing the code; a server-side check would need the paid Blaze plan).
- **Not synced:** receipt photos (IndexedDB) stay on the phone; a 1 MB limit applies per key.
- **Tests:** UI tested with a mock cloud and sync logic with an in-page fake Firebase (sandbox cannot reach Firebase); real Firebase must be tested on a real phone.

## Phase 15: Duties page as a 20-row table
- `ResponsibilityManagement.jsx`: one table (No., name, batch, role). Always at least 20 rows: the month's people first, then empty rows. Typing a name in an empty row and picking its batch adds the person (same data as before: `residents` + `responsibilities[month]`); empty rows are never saved. "+ Add row" adds more. Existing rows: name = this month only, batch dropdown changes the person's batch, role dropdown moves/removes. Page is open to managers too (batches page stays admin-only).
- Update: the table has a full grid (cells with borders) and an action column. Filled rows show plain text + **Edit**; Edit turns the row into inputs (name, batch, role incl. remove) with **Save** / **Cancel** (one save for all three). Empty rows have a **Save** button; typing alone never saves (name and batch turn red if missing).

## Phase 16: error screen
- `src/components/ErrorBoundary.jsx` wraps CloudGate/App in `main.jsx`: a render error shows a message with the short reason, "Try again" and "Refresh" instead of a blank white page. A missing old page file after an update triggers one automatic reload (`nargis-chunk-reload` in sessionStorage). Saved data is never touched.

## Phase 17: paste a list into a month
- Duties page: "Paste a list and add everybody at once" (admin and managers). One person per line: `name, batch, role` (role optional; manager/senior/ম্যানেজার/সিনিয়র = manager, else assistant). Preview first (unknown batch = red, add button hidden), then adds all to the selected month in ONE data update (`withBulkPeople`, `parsePeopleLines` in `utils/responsibility.js`). Existing people (same name + batch) are reused, people already in that month are skipped. No names are stored in the code (the repo is public).

## Phase 18: fresh start (money entries only)
- Settings (admin only): "Fresh start". Deletes ONLY money entries: every batch's `payments` and `handovers` in `data.collections`, and the lists `deposits`, `expenses`, `market` (`utils/resetMoney.js`). Kept: batches, residents/names, duty lists, student counts, per-head rates, collectors, settings. Needs a backup taken from this phone in the last 30 minutes (backup with receipts if receipt photos are also to be deleted) and a typed confirmation word. Writes go through localStorage, so the cloud and other phones follow.

## Phase 19: user icon menu
- The round icon in the top bar (next to the sync chip and language button) is now a button (`cloud/UserMenu.jsx`): shows the first letter of the username; tap = name, role and a **Log out** button (asks first). Closes on outside tap / Esc.

## Phase 20: live page order + developer card
- Live page order: summary cards, other expenses, market, this month's duties, collection by batch, payments, developer card (`DeveloperInfo`, same card as in Settings; data from `src/config/developer.js`).

## Phase 21 — Notice board + deadline colours (stage 1)
- `utils/notices.js`, `components/NoticeBoard.jsx` (staff write/delete, optional end date), `NoticeList.jsx` (read-only, live page).
- Notices are published as the public doc `public/notices`.
- One payment deadline per month (`collections[month].deadline`); batch rows coloured: paid=green, partial=yellow, overdue=red (after deadline and still owing), waiting=grey; progress bar under batch name. Same on live page.

## Phase 22 — Price memory (stage 2)
- `utils/priceMemory.js`: last purchase of the same item (same name + unit, other records, newest date); unit price = line total ÷ quantity. Warning when it differs by more than 30%; never blocks saving. Shown under the price field in market entry (`.price-hint`).

## Phase 23 — Monthly statement (stage 3)
- `pages/MonthlyStatement.jsx` + `utils/statement.js`: total collected, total expense (other + market), cost per head = month expense ÷ month students, leftover, SVG donut + table by category, batch table. PDF download / WhatsApp text / PDF share (same flow as Collection Report). Menu item "মাসিক বিবরণী".

## Phase 24 — Help page (stage 4)
- `pages/HelpPage.jsx` + `utils/helpContent.js` (bn/en text, plain data). Menu item "সহায়িকা".

## Phase 25 — Live page redesign, "count in month" for market, change log
- Live page: green header, coloured cards (2 per row), section icons.
- Market entries: optional `forMonth` ('YYYY-MM'); `utils/accounting.js accDate()` is used by every month total/report.
- Change log: `cloud/audit.js` (pure diff) + `logChange()` in `cloud.js`, written to Firestore `audit/*` (staff create, admin read, no update/delete — **firestore.rules must be republished in the Firebase console**). Admin sees the latest 100 in Settings → "পরিবর্তনের লগ".

## Phase 26 — Simple collection page
- `pages/CollectionEasy.jsx` is now the "কালেকশন" page: per batch a students box and a total-paid box (typing a new total replaces the batch's payment list with one line, count of payers kept, deposits list follows via `withBatchTotal`). The old page is still there behind "বিস্তারিত ভিউ" (`CollectionManagement.jsx`).
- Extra rows: `data.collections[month].others = [{id,name,amount}]` (default ছাত্র/স্টাফ/শিক্ষক, add/rename/remove). Only money, no expected amount. They are inside `totals.collected` (and `totals.others`, `totals.batchCollected`), shown on dashboard, live page, statement, collection report (+Excel), and written to the deposits list.
- `computeManagerCash`: a month with handovers recorded counts them (old way); a month without counts the collected money as being with the managers.
- Market entry: optional hand-typed `rate` per line (display only, total unchanged); `unitRate/shownRate/cleanRate` in `utils/priceMemory.js`.

## Phase 27 — Bangladesh time
- `utils/dhaka.js` (`todayDhaka`, `monthDhaka`, `dhakaDateTime`, `dhakaDate`, TIME_ZONE = 'Asia/Dhaka'). "Today", the current month, default dates of new entries, backup file names/snooze and every shown timestamp (notices, live page "updated", login/change logs) use it, whatever the phone's own zone is. Stored entry dates stay plain YYYY-MM-DD text; only "today" changed.
- Simple collection page + notice board + digital notices etc. see phases 25-26.
