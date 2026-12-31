# Dear Me. 2027 — progress & handoff

_Last updated: 30 December 2026_

This file records what was built, what was deliberately cut, how it was checked, and what is still open. The app itself is plain static HTML / CSS / JS in this folder — double-click `index.html`.

---

## 1. Current state at a glance

| Area | Status |
| --- | --- |
| Editorial identity (ivory paper, deep plum, Fraunces / Instrument Serif / Manrope / Caveat / DM Mono, Poppy & Tany art) | Shipped, unchanged |
| Two views sharing one layout (Poppy / Tany) | Shipped |
| Routed pages: Today, Planner, Everyday care, Money, Little notes at their own `#/…` addresses, short-link files, real nav links, open ledger/letter, browser Back/Forward | Shipped (latest) |
| Movement page (opened from the Movement card on Everyday care: + `#/movement` route, scenes, parser, timer, goals, weekly trend, month heatmap, history) | Shipped (landed alongside the split, own `movement.js` / `movement.css`) |
| Blank-slate first run + legacy sample-day migration | Shipped |
| Today's rhythm (expand, inline edit, drag, Alt+Arrow, row menu, Undo) | Shipped |
| Little anchors (add, note, icon, tick, seven-day bars, remove, Undo) | Shipped |
| Everyday care (Water, Protein, Last night sleep, Mood, Movement, Daily basics, Body & mind check-in, Weight) | Shipped |
| "Make Everyday Care yours" (hide / reorder / resize / targets / custom trackers / opt-in sharing / restore defaults) | Shipped |
| Share summaries between the two profiles on the same device | Shipped (local, opt-in) |
| Daily body weight record (kg, one entry per real day, change vs previous day, 7-day chart, history, Undo, private per profile) | Shipped (29 Dec) |
| Dated planner (Monday-first week + month grid, agenda, carryover, weekly repeat 1–12, overlap warning, Find a time, Move to today, done ticks, Edit all following) | Shipped |
| Shared household money ledger (expense/income, categories, paid by, monthly budget meter, 4 display currencies, month nav, Undo) | Shipped |
| New art: 3 Poppy hero poses (total 6), 5 mood WebP faces per person, colour protein cameo per person | Shipped |
| Handwritten letters + envelope seal, notifications, command palette, settings, sidebar rail, mobile nav | Shipped |
| Copy cleanup & density pass | Shipped |
| Skincare, mindfulness / meditation, digital wellbeing, cycle care, "body journey" | **Deferred — not shipped** (see §5) |
| AI / "Aura" integration, cloud accounts, real multi-device sync, bank feeds, currency conversion, charts | **Not shipped** (see §6) |

---

## 1b. Dated planner, new art, realistic notes & Money (29 Dec 2026)

### Planner — "Seven little days" is now a real calendar
- Built on real local dates (`planDateKey()`), **Monday-to-Sunday weeks**; `TODAY_KEY = "2026-12-27"` is kept only as the legacy demo day for undated old plans and pre-calendar care logs.
- **Week** view: 7 day cells with date, today marker, owner dots, plan count and up to two plan names (names/counts drop on phones). **Month** view: Monday-first grid of 35 or 42 cells, dimmed leading/trailing days. Prev/next arrows step a week or month; **Today** returns. Selected date (`plannerDate`) and mode (`plannerMode`) persist.
- **Day agenda** under the grid: time, duration, owner, done tick, **Edit**; **+ Add plan** adds straight to the selected date. When today is selected, unfinished plans from yesterday show under **Unfinished yesterday** with **Move to today**.
- **Add/Edit dialog** gains Date, Duration, **Repeat weekly (1–12)** (linked `seriesId` / `seriesIndex`, contiguous weeks), live **overlap warning**, and **Find a time** (up to three free 15-min-aligned slots between 08:00 and 21:00, default 30 min, using the owner's own + shared plans and all repeat occurrences). Editing a repeating occurrence offers **Edit all following**.
- Done ticks are stored in the existing `checks.events` map keyed by plan id (each repeat occurrence is its own id). Everything stays Undo-able.
- **QA test fix, not an app bug:** `planner.js` originally clicked previous-week once from Mon 4 Jan 2027 and expected 27 Dec 2026 — but 27 Dec sits *two* Monday-weeks back (28 Dec–3 Jan is the week in between). The test now clicks twice; the app's Monday-start convention matches the old week strip and `interactions.js`.

### New art wired in
| Asset | Use |
| --- | --- |
| `poppy-wave.webp`, `poppy-mug.webp`, `poppy-stretch.webp` | Poppy hero poses 4–6 (`POSES.poppy`, counter reads `N / 6`) |
| `poppy-mood-1..5.webp`, `tany-mood-1..5.webp` | Five dedicated mood portraits per person, used in the pill row and the large preview (`renderMood`) |
| `poppy-protein.webp`, `tany-protein.webp` | Colour protein cameo behind the fill mask (`BODY_ART`) |

All 15 files decode locally; contact sheet at `screenshots/planner-money/new-art-contact-sheet.png`. (These assets were added to `public/art/` before this pass; the code now actually references them — the previous avatar-decorated mood faces and single pose set are gone.)

### More realistic letters (in `PROFILES` in `app.js`, static default in `index.html`)
- **Tany → Poppy:** "P — up before the alarm again? Kettle's on and your list can wait till nine. Sit with me first."
- **Poppy → Tany:** "T — three lists going at once again? Leave the rest for later. Save me a seat at lunch, I'm bringing the good sandwiches."
- The second keeps the substring `"Save me a seat at lunch"` that `interactions.js` asserts for Tany's note.

### Money — shared household ledger
- New `#money` section between Everyday care/planner and the letter, plus a **Money** sidebar item under *Kept close* (`#i-wallet`), with the scrollspy `sidebarMap` extended (`money: "money"`). Mobile bottom nav stays 5 items.
- **Data:** additive `state.finance = { currency: "INR", month: null, budget: 0, entries: [] }`, one ledger shared by both profiles. `sanitizeFinance` on load: drops malformed/duplicate-id rows, clamps amounts & budget to `1e12`, falls back category→`Other`, who→`us`, currency→`INR`, date→`TODAY_KEY`, `at`→`12:00`, invalid viewed month→`null`, sorts newest first (stable descending by date+time). Missing/old saves start with a blank ledger.
- **Add entry:** Expense/Income toggle, amount + description (`What was it for?`), category chips (expense: Groceries, Eating out, Transport, Home, Health, Fun, Gifts, Other; income: Salary, Freelance, Gift, Refund, Other), paid/received-by chips (Poppy, Tany, Together). Entries are dated on the real day and time added; submitting jumps the view to the current month and puts the entry first.
- **Summary:** viewed month with prev/next, **Back to this month** when away, currency select (INR / USD / EUR / GBP — display only, no conversion), Spent, Income, Budget, budget meter and factual note ("₹23,580 left this month." / "Over budget by ₹500." / "No monthly budget set."), set/clear budget form. One budget total for all months.
- **List:** every entry in the viewed month, newest first, with `−₹` / `+₹` amounts, remove + **Undo** ("Entry removed."). Empty state "No entries this month."
- All user text is rendered via `esc()` (XSS-covered by `money.js`).

### Money bugs found & fixed during QA
- `renderFinance` called `setText(...)` but never defined it locally (unlike other renderers) → `ReferenceError` on boot, which also blocked the planner's script mid-init. Added the local `setText` helper.
- `setActiveNav`'s `sidebarMap` was missing `money: "money"`, so the Money nav item never went active. Added.
- New entries were unshifted but the list was also sorted by date+time; same-minute ties could reorder. Sort is now stable (JS `Array.prototype.sort`), keeping the newly added entry first on ties.

---

## 1c. Daily weight record (29 Dec 2026)

- **Where:** built-in 8th Everyday-care tracker `weight`, appended after Body & mind (`CARE_DEFAULT_ORDER`), default size `expanded` (2 columns), so the care grid now has a fourth row with one double-width card. New `#i-scale` symbol in the SVG sprite, also offered in the care icon picker. Card: `article.well-card.well-weight#wellnessGrid [data-well="weight"]` with `#weightValue`, `#weightPct`, `#weightChange`, `#weightForm` (`#weightInput` 20–500 step 0.1 + submit with `#weightSaveLabel`), `#weightError`, `#weightTrend` (7 columns, `role="img"` + text `aria-label`), `#weightFoot`, `#weightReset`, and `<details class="well-log">` history (`#weightLog`, `#weightLogCount`).
- **Data:** per profile `wellness[view].logs.weight = [{ id: "wt…", kind: "weight", kg, at: "HH:MM", date: "YYYY-MM-DD" }]`, oldest first, at most one entry per date, capped at the latest 400 days. Stamped with the **real local date** (`planDateKey()`) and local time (`nowHM()`), unlike the older care logs which keep the legacy `2026-12-27` demo stamp. `sanitizeWellLogs` drops non-object rows / duplicate ids / out-of-range or non-finite kg (20–500, rounded to 1 decimal), repairs `at` → `12:00` and `date` → `TODAY_KEY`, re-sorts and trims.
- **Behaviour:** logging today adds an entry (toast "Weight logged: 62.3 kg."); logging again the same day replaces today's entry keeping its id (toast "Weight updated: …"); change line compares with the previous recorded day ("0.4 kg down since 3 Jan", "0.2 kg up since 3 Jan", "No change since 3 Jan", "First entry." when it is the only entry); foot "Logged today at HH:MM." / "Last logged 3 Jan: 62.5 kg." / "No weight logged yet."; trend shows today + previous six calendar days with gaps for empty days and a text label like "Weight, last 7 days: Sun 3 Jan 62.5 kg, Mon 4 Jan 62.3 kg."; **Reset** removes only today's entry; history rows newest first with per-row remove. All logging / updating / removing / Reset are Undo-able via `snapshotState()` / `restoreSnapshot()`.
- **Private:** weight is **not** in `CARE_SHARE_KEYS`, so it never appears in the share list and is never summarised to the other profile. Each profile has its own log. It is visible in **Make Everyday Care yours** (show/hide, reorder, size); hiding keeps history, Compact hides the chart and stacks the card.
- **Bug found & fixed during QA:** `renderLog` reverses its input, so passing the already-reversed weight list showed the oldest day first in history. Now the ascending list is passed and history reads newest first.

---

## 1d. Separate pages for each area (30 Dec 2026 — latest)

Request: clicking **Money** (and the other areas) should open a separate page with the detail instead of one long dashboard; the dashboard should keep fewer functions. Answered clarifications: routed pages + short-link files; the dashboard keeps only greeting + **Today's rhythm** + **Little anchors**; Planner, Everyday care, Money and Little notes each get a full-width page; full sections move first, extra analytics/reports were deferred.

### What changed
- **One document, five routed pages + Movement.** Every top-level section in `index.html` is tagged `data-page="today|planner|care|money|notes|movement"` (hero + `.plan-grid` = today; `#week` = planner; `#wellness` = care; `#money` = money; `#note` = notes; `#movementPage` = movement). A rule block at the end of `styles.css` hides every `#main > [data-page]` that does not match `body[data-page]`; `movement.css` adds the same rule for `movement`. No markup was duplicated and `index.html` stays the only shell.
- **Today** ends with the footer straight after the planning row. On the dedicated pages the section sits at the top of `#main` (old top margin/border removed), full content width, with the footer beneath.
- **Nav is real links.** Sidebar: Today (+ done badge), Planner under *Planning*; Everyday care under *Care & habits*; Money and Little notes (with the unread `.nav-dot`) under *Together*. Mobile bottom bar: five page tabs **Today · Planner · Care · Money · Letter**. The brand link goes to `#/today`. Active state (`is-active` + `aria-current="page"`) and the sidebar indicator follow `body[data-page]`; re-clicking the current page's link smooth-scrolls to the top.
- **Removed disclosure wrappers.** `#money` and `#note` no longer sit inside `<details class="dashboard-disclosure">`; the ledger and the letter are open by default on their pages (the seal / **Seal it** toggle still works; CSS for the old disclosure stays unused).
- **Router in `app.js`:** `PAGE_TITLES` (`today`, `planner`, `care`, `money`, `notes`, `movement`), `SCROLL_PAGES` (legacy palette jump ids → page), `pendingScrollId`, `pageFromHash(fallback)`, `currentPage()`, `syncTitle()` (tab title `Dear Me. 2027 — Poppy’s <page>`), `setActiveNav(page)`, `positionNavIndicator()`, `applyPage(page, opts)` (sets `body`/`html` `data-page`, nav, title, scroll target or top when the page changed; calls `movement?.enter()` for `movement`), `goToPage(page, opts)` (same hash → apply; else set `location.hash`), `scrollToSection(id)` (old ids still used by the palette: `timeline`/`rituals` scroll within Today, others open their page). `hashchange` → `applyPage(pageFromHash(currentPage()))`, so browser Back/Forward and manual hashes work. `init()` canonicalises an empty or unknown `#/…` route to `#/today` with `history.replaceState`; other hashes (`#main` from the skip link) keep the current page.
- **View switching keeps the page:** `setView`'s `replaceState` keeps `url.hash`; `renderPersona` calls `syncTitle()`; switching view on `#/planner` stays on the Planner with the partner's palette and data.
- **Short-link files:** `planner.html`, `care.html`, `money.html`, `notes.html` mirror the `poppy.html` holding page (Sparkle-period lockup, Poppy palette, meta refresh + `location.replace("index.html" + location.search + "#/<route>")` + fallback link), preserving `?view=`.
- **Command palette** keeps its 13 commands; “Jump to …” now opens the page (Little anchors lands on Today and scrolls to the anchors; Everyday care / Our week / Little notes open their pages at the top).
- **Movement page (landed concurrently in the same folder, kept intact):** the Movement card on Everyday care is now a trail scene + `0 / 3 km today` + **Quick log**; clicking it opens `#/movement` (full width, with its own `Everyday care` button back to `#/care`). `movement.js` / `movement.css` are standalone; `app.js` gained `movement` in `PAGE_TITLES`, the `movement?.enter()` call, the `Movement` tab title, and the anchor-linked tick redirect. The sidebar and mobile tabs still list five areas; Movement is reached from its card.
- **Data:** untouched. Same `localStorage["dearme-2027-v1"]`, same `schema: 2`, same keys and sanitising. Existing saves open on Today with everything intact. Movement data lives inside the existing wellness save (`logs.move`, `config.movement`).

### Bugs / test-only fixes found during QA
- **Test, not app:** the first routing probe expected the skip link to change the hash to `#/money`; the app correctly keeps the in-page `#main` hash and stays on Money. Probe expectation fixed.
- **Test, not app:** `interactions.js` clicked a freshly sealed envelope on `.note-stage` at x=30,y=30, which lands outside `.note-letter` once the stage is wider on the dedicated page; the click now targets `#noteLetter` (a real user clicks the visible letter). Same behaviour as before.
- **Test, not app:** `money.js`'s “ledger visible” check required `#moneyList` to have a height; an empty list is 0 px tall because the empty-state `<p>` sits outside it. The check now asserts the form, summary card, list container and the empty state (or rows).
- **Test, not app:** `layout-qa.js` crashed on the care page because the Movement card (foreign feature) has no `.well-card-head`; `headH` is now optional. It also clicked the hidden desktop sidebar at 390 px; page changes now use `location.hash`, which works at every width.
- **Earlier flake:** the first `weight.js` run hit a 30 s click timeout in the artificial headless session; an immediate rerun passed 44/44 with no code change (same class of flake as the earlier `layout-qa --extra` timeout).

### Deliberately not done
- No extra analytics, charts, monthly reports or new data on the split pages — only the existing sections moved.
- No server-side routes, per-page HTML files (other than the five short-link forwarders) or build step.

---

## 1e. Planner redesign — intelligent scheduling page (30 Dec 2026)

Request: "Redesign Dear Me's Planner into a premium, intelligent, interactive scheduling system" with rich visuals, rule-based intelligence, many interactions, and integration with To-do/Habits/Focus while preserving Poppy/Tany/Us colours, existing data and functionality. The work was done as a standalone module (`planner.js` + `planner.css`) invoked by `app.js`, keeping the same save key (`dearme-2027-v1`, `schema: 2`) and all existing plans/checks/edits.

### What changed
- **Standalone Planner module** — `planner.js` exports `window.createPlanner(H)` where `H` is the host bridge from `app.js` (state, view, persist, esc, icon, uid, today, time helpers, snapshot/restore, toast, openAdd, togglePlan, removePlan, plannerAnchorState, plannerToggleAnchor, plannerBasicsState, plannerToggleBasic, renderAll, etc.). Loaded in `index.html` before `app.js`; CSS after `styles.css` and before `movement.css`. `app.js` calls `planner?.enter()` on page switch, `planner?.render()` on data changes, and seeds `plannerFocus` / `plannerGoals` / `plannerPrefs` / `plannerStats` into the save on first run.
- **Quick add parser** — natural language: relative dates (`tomorrow`, `next Friday`, `in 10 days`), absolute (`Jan 12`, `20/01`, `next week`), weekday lists (`every Mon, Wed, Fri`), daily/weekday/monthly repeats with counts, time ranges (`9-11am`, `at 5`, `noon`, `2:30pm`), durations (`for 90m`, `for 1.5 hours`), `#category` tags, priority words (`urgent`), `!high`/`!normal`/`!low`, `~low`/`~medium`/`~high`, `remind 15m before`, owner inference from names (`with Tany` → Together). Returns `{ title, date, dates[], time, duration, category, priority, energy, reminder, owner, repeatLabel, explicitTime, explicitDuration, rangeDuration }` or `null` for unusable input. A look-ahead in the numeric date regex now ignores quantities like `1.5 hours`, `2.5h`, `kg`, `pages`, so they don't corrupt date parsing (37 parser QA checks pass).
- **Smart time-blocking** — when no time is given, picks the best free slot for the plan's energy & category (work/learning → 9–12, health → 7–9, home → 14–17, social → 17–20, rest → 20–22, personal → 10–12), respects the owner's own + Together plans and all repeat occurrences. **Use usual 45m** shows the median of completed durations for that category (from `plannerStats.durations`). Live preview shows what will be created (date/time or smart slot, conflict note, inferred meta).
- **Timeline** — Day zoom (6 am–midnight) and 24h zoom; 15-minute snapping; side-by-side columns for overlapping blocks; owner-colour left edge + category tint; states for `is-done`, `is-selected`, `is-compact`, `is-tiny`, `is-dragging`, `is-snapped`; live now line on today; drag to move, drag bottom edge to resize (live time chip), click to select, double-click (or `Enter`/`E`) to edit; `Alt+↑/↓` move by 15 min, `Alt+Shift+↑/↓` resize by 15 min; clash mark + banner with **Move … to HH:MM** suggestions; **Rebalance day** moves lowest-priority open plans into free slots with Undo.
- **Detail panel** — opens under timeline on click/select: title, meta line (category · priority · owner · "FOCUSING NOW" when running), notes, actions (Mark done, Smart move, Edit, Duplicate, Set high priority, Delete), **Focus timer** per plan (Start / Pause / Resume / Stop, counts up, survives reload, notifies once at planned length — toast + browser notification when alerts on), **Steps** checklist (add up to 20, tick, remove, Enter submits, limit disables input), **Remind me** select (Auto 10 min before, None, At start, 5/10/15/30/60 min before, auto deletes override). All actions Undo-able; closes with × or `Esc`.
- **Around the timeline** — stats strip (Plans, Planned, Kept, Next or Capacity); Monday-first week strip (swipeable on ≤ 700 px) / month grid (35/42 cells, 7 columns); agenda with done ticks, Edit, **Unfinished yesterday → Move to today** / **Bring forward**, carry-over; **Consistency** 16-week heatmap ending on selected week (days up to today are clickable, future dimmed, summary streak/kept); right-hand rail: 24-hour clock, Daily balance (ring + category bars), Energy & availability (energy curve, Daily capacity select, Energy-aware toggle, Poppy/Tany/Together free lanes), Weekly goals (add/remove, live progress), Upcoming priorities, Habits today (Little anchors + Daily basics, synced live), Weekly insights (busiest day, top category, kept rate, high-priority count), Open time (free gaps 8 am–9 pm with Plan button).
- **Reminders & alerts** — in-app reminder toast once per plan per day while app open; **Alerts** button requests permission, on grant fires confirmation `Notification("Dear Me. 2027", "Reminders are on. In-app reminders always work.", tag="dearme-alerts-on")`, then subsequent reminders fire `Notification("Dear Me. 2027 - <title>", "<time> · <category>", tag="later|date|time|dur")` (tag de-duplicates). Off by default, never asks on its own.
- **Keyboard** — `/` quick add, `T` today, `[` `]` prev/next, `W`/`M` week/month, `Enter` open plan (from timeline block), `E` edit, `C` complete, `D` duplicate, `F` focus, `Del` remove, `Alt+↑/↓` move 15 min, `Alt+Shift+↑/↓` resize 15 min, `Esc` close detail. `?` in header lists them.
- **Integration with the rest of the app** — no separate To-do/Habits/Focus modules exist, so: **to-dos** = plan steps in detail panel; **Focus** = per-plan timer persisted in save; **Habits** = Little anchors + Everyday care Daily basics shown in *Habits today* and tickable from either page; **Add/Edit dialog** gains Category, Priority, Energy, Reminder, Notes, and Repeat now also offers Daily (3 weeks), Every weekday (6 weeks), Monthly (12 months). **Ollama was not wired in** (no local model available to test); all "intelligence" is deterministic rules. **GSAP was not added** (not available locally, no network); motion uses CSS transitions/keyframes only and honours reduced motion.
- **Add/Edit dialog** — gains Category, Priority, Energy, Reminder, Notes, Repeat (Once, Weekly 4/8/12, Daily 21, Every weekday 30, Monthly 12 — all as linked series with `seriesId`/`seriesIndex`); live overlap warning; **Find a time** suggests up to 3 free 15-min-aligned slots 8 am–9 pm using owner's + shared plans; editing a repeat occurrence offers **Apply to this plan and its remaining repeats**; **Move to today** / **Bring forward** from agenda. Empty names/invalid dates caught inline. All Undo-able.
- **Data (additive, same save, no new key):**
  - Each plan may carry `category`/`priority`/`energy`/`reminder`/`notes`/`subtasks` (up to 20 steps of ≤ 90 chars). Missing fields fall back to `personal`/`normal`/`medium`/no reminder so old plans open unchanged.
  - `plannerGoals` — `[{ id, label, metric, targetMin }]`, at most 6; defaults Work 600, Health 150, Together 420; save without array starts from defaults; explicitly emptied list stays empty.
  - `plannerPrefs` — `{ capacityMin: 120–1080 (default 480), energyAware: boolean (default true) }`.
  - `plannerStats` — `{ durations: { <cat>: [minutes…] } }`, last 60 completed per category for "Use usual".
  - `plannerFocus` — `{ planId, accumulated, startedAt, running, notified }` or `null`; validated against existing plans on load.
  - Reminder de-duplication is in-memory per session; browser notifications only after **Alerts** enabled + permission granted.
  - "Start fresh" resets goals, prefs, stats, focus along with everything else.

### Files changed / added
| File | Change |
| --- | --- |
| `planner.js` | New standalone module (~2,520 lines): parser, quick add, timeline (drag/resize/zoom), detail panel, steps, focus timer, reminders, goals, insights, 24h clock, energy lanes, consistency heatmap, keyboard, responsive rules. Exposes `window.__dearmePlanner = { parse, checkReminders, smartSlot, selectedPlanId get/set, zoom, render }` for QA. |
| `planner.css` | New stylesheet (747 lines): tokens, header/toolbar, shortcuts popover, quick add + preview, stats, week strip + month grid, layout `minmax(0,1fr) 320px` rail (collapses ≤1180/≤700), cards, timeline, blocks (`is-compact`/`is-tiny`/`is-selected`/`is-done`/`is-dragging`/`is-snapped`), resize handle, detail panel, focus timer, subtasks, reminder select, agenda, carry-over, consistency heatmap, clock/balance/energy/goals/priorities/habits/insights/free-gap rail, responsive ≤820/≤700/≤560/≤380, reduced motion. Fixed `.pt-stat-next` overflow at ≤560 with `flex-wrap: wrap`. |
| `index.html` | New `#week` markup (header with legend/Alerts/shortcuts, toolbar with pagination/today/week/month, quick add form + preview + error, stats, weekdays/month grid, planner-layout with timeline card, detail panel, agenda, consistency, and right-hand rail with 7 cards). Added sprite symbols: `i-play`, `i-pause`, `i-stop`, `i-copy`, `i-flag`, `i-repeat`, `i-wand`, `i-alert`, `i-bolt`. Script/link tags for `planner.css`/`planner.js` before `movement.css`/`movement.js`/`app.js`. |
| `app.js` | Planner state additions + sanitizers (`sanitizePlannerGoals`/`Prefs`/`Stats`/`Focus`), plan field sanitizing (category/priority/energy/reminder/notes/subtasks), `recordPlanDuration` for completed plans, `"us"` busy-times fix, repeat rules (Daily/Weekdays/Monthly) in `plannerRepeatDates`, modal extras, planner host bridge & `createPlanner` init in `init()` (right after movement), `planner?.enter()`, `patch7.py` quick-add start-time defaulting + host `togglePlan`/`removePlan`. Old planner render block removed from `app.js`; `renderPlanner()` now calls `planner?.render()`; `updateDerived()` calls `renderPlanner()`. |
| `tools/qa/planner-pro.js` | New end-to-end suite (1,030 lines): 6 groups — parser (37), quick add (75), timeline (57), detail (88), reminders & alerts (19), responsive & views (61) = 337 checks. Uses frozen clock 2027-01-04 10:40, viewport default 1440×900, reduced motion. Seeds schema-2 save with customEvents, rituals, goals, focus history. Tests: quick add live preview, smart placement, conflict note, Use usual median, undo, single/repeated plans; timeline block geometry, side-by-side columns, drag/resize with 15-min snapping + persistence, zoom, now line, clash banner + Move, Rebalance + undo, keyboard move/resize; detail open/close, done, priority flag, duplicate, delete+undo, Smart move, steps add/tick/remove/Enter-submit/limit, Focus start/pause/resume/stop/target notification/reload persistence, reminder override; in-app reminder toast once per day, notification permission stub, confirmation + reminder notifications + tag de-dup; keyboard shortcuts `/ [ ] t w m`, Esc, persona switch, Energy-aware pref, month persistence, phone week strip horizontal scroller at 320/390/768, month grid 35 cells / 7 columns, no page overflow / no planner element outside viewport at 320/390/768/1440, detail panel fits. |
| `tools/qa/planner-shots.js` | New visual + overflow sweep: seeds realistic week (shared, Poppy/Tany plans, a clash, steps, notes, goals, focus history, anchors), captures 1440×1024 Poppy (timeline + detail), 1440 month, 1024 Tany, 768/390/320 Poppy, 390 month → `screenshots/planner-*.png`; prints page width, doc height, day-cell height, block count, any planner element outside viewport. |
| `tools/qa/package.json` | Added `"planner-pro": "node planner-pro.js"` and `"planner-shots": "node planner-shots.js"` scripts. |

### Bugs found & fixed during QA
- **Parser:** numeric date regex captured quantities (`1.5 hours`, `10 pages`) as day/month → added `(?!\s*(?:h|hr|hour|hours|pages?|kg|km|lb)\b)` lookahead; 37 parser checks now pass.
- **`handlePlannerSubmit`:** step form (`data-pt-sub-form`) has no `id` and was not handled before the `form.id` check, so pressing **Enter** in a subtask input caused a native page reload. Reordered to handle `data-pt-sub-form` first; Enter now saves the step.
- **Timeline block click:** previously scrolled the page (via `revealDetail`), breaking double-click to edit. Removed scroll on click; double-click handled via `lastTimelineClick` (using `performance.now()`, 450 ms threshold) with native `dblclick` backup (guarded when `#addModal` is open). `suppressClick` reset in `endDrag` with `setTimeout(..., 0)`.
- **Keyboard shortcuts:** `/`, `T`, `[`, `]`, `W`, `M` stopped working when a timeline block had focus. Added explicit fall-through in `handlePlannerKeydown` so they still fire while a block is focused (only `Alt`+`Arrow` and single-letter keys are consumed by the block).
- **Responsive overflow:** `.pt-shortcuts-pop` exceeded viewport at 320 px → width changed to `min(270px, calc(100vw - 64px))`. Detail panel elements exceeded box at 320/390 px → `#week .pt-detail-inner`, `.planner-main`, `.planner-rail` all use `grid-template-columns: minmax(0, 1fr)` and `> * { min-width: 0 }`. Week-day cell height bumped 104 → 108 px to prevent `layout-qa.js` WEEK-OVER flag on 7-column week cells.
- **Month view in `planner-pro.js`:** the test seeded `plannerPrefs.mode` but the module reads `state().plannerMode`; fixed the test to write `plannerMode` in the init script.
- **Reminders & alerts notification count:** the test expected 1 notification after granting alerts + one reminder check, but the grant itself fires a confirmation notification. Updated the test to expect 2 and assert the confirmation title/body and the reminder title/body/tag.

### Verification (after the last planner code edit)
All scripts ran sequentially, never concurrently, against the working tree that includes the concurrent Movement feature.

| Check | Result |
| --- | --- |
| `node --check planner.js`, `node --check app.js`, `node --check movement.js`, `node --check tools\qa\planner-pro.js`, `node --check tools\qa\planner-shots.js` | clean |
| `tools/qa/planner-pro.js` | 337 checks passed (6 groups: parser 37, quick add 75, timeline 57, detail 88, reminders & alerts 19, responsive & views 61) |
| `tools/qa/planner.js` | passed at 320 px, 390 px and 1440 px (still passes unchanged against redesigned Planner) |
| `tools/qa/planner-shots.js` | 7 views clean (1440 Poppy timeline, 1440 month, 1024 Tany, 768 Poppy, 390 Poppy, 390 month, 320 Poppy) — zero overflow, no console errors |
| `tools/qa/interactions.js` | 399 passed, 0 failed |
| `tools/qa/money.js` | 62 passed, 0 failed |
| `tools/qa/weight.js` | 44 passed, 0 failed |
| `tools/qa/audit.js` | 74 passed, 0 failed |
| `tools/qa/layout-qa.js` | 120 / 120 page-rows clean (6 viewports × 2 personas × blank/populated × 5 pages) |
| `tools/qa/layout-qa.js --extra` | 240 / 240 page-rows clean (12 sizes 320–1366 px incl. short heights × 2 personas × blank/populated × 5 pages) |
| `tools/qa/responsive.js` | 50 / 50 rows ok (2 views × 5 sizes × 5 pages), zero console errors, no row with overflow or sideways elements |
| `tools/qa/shots.js` | 20 / 20 rows clean (2 views × 2 sizes × 5 pages), no console errors, section full width, footer after every section |

Planner screenshots refreshed: `screenshots/planner-poppy-1440.png`, `planner-poppy-1440-month.png`, `planner-tany-1024.png`, `planner-poppy-768.png`, `planner-poppy-390.png`, `planner-poppy-390-month.png`, `planner-poppy-320.png` — visually reviewed in Poppy and Tany views; timeline blocks, owner/category colouring, detail panel, agenda, consistency heatmap, and all rail cards render correctly at each breakpoint.

## 2. Copy cleanup & density pass (29 Dec 2026)

The brief: every visible text element must serve a purpose. Section titles, the greeting, plan names/times, dates and calendar labels, numbers and targets, button labels, factual status, errors/confirmations, accessibility labels, user-written notes/letters and necessary privacy/health wording stay. Decorative copy goes — and the space it used is reclaimed, without redesigning or changing data.

### Removed

- The specific strings requested: `"Day 1,047 of our little life"`, `"Written for Poppy & Tany, one gentle day at a time."`, `"A quiet reset day: a clear page, a slow start, and room for whatever you add next."`, `"Log a meal or a snack to start filling Poppy's figure."`, `"Small things that keep your day soft and steady."`, `"A slow morning, a clear page. Start where you are."` — and their equivalents elsewhere (Tany's versions, empty-state fillers, etc.).
- **Sidebar:** tagline under the wordmark (`.brand-sub`), the bottom footer block (`.sidebar-foot`), the footer promise/date line (kept the quote + names), bottom padding left behind.
- **Top bar:** the `Week 52` chip and divider, notification popover eyebrow (`A few gentle nudges`), and the mock **“Week 52 recap — 23 rituals kept · 6 slow mornings · 4 meals cooked.”** nudge, which reported invented statistics on a blank day; it now reads **This week / No plans on the other days yet.**
- **Hero:** the message line (`#heroMsg`), the little note + arrow (`#heroNote`, `.note-arrow`) — the hero is now the greeting alone. The primary button is always an invite to add (`Add your first plan` / `Add a plan`); it no longer turns into a completion button.
- **Today's rhythm:** the timeline hint line; the second sentence in the empty state (now just “Nothing here just yet” + button); the "now" line shows only the time; blank notes are no longer rendered as an empty paragraph.
- **Little anchors:** the section subtitle and the filler sentence in the empty state; the foot only appears when there is something to say (“N anchors to go.” / “All anchors kept.”).
- **Everyday care:** the section note, all eight decorative per-card overlines/eyebrows (only the functional Protein / Hydration / Fibre / Calcium tab label remains as the protein card's eyebrow), the eight default status lines and helper sentences (“Tap the glass…”, “N glasses to go”, “of 8 h” stayed as the target, etc.), and the filler empty-history lines. Cards now start quiet, with factual feet (“No entries yet.”, “No sleep logged yet.”, “No mood logged today.”, “No energy logged today.”, “No activities yet.”, “No check-in logged today.”).
- **Week strip:** the summary/brief/stats panel (`.week-foot`, `.week-brief`, `.week-stats`) — the section is the seven day cells and a small `Poppy / Tany / Us` legend; the eyebrow is just `Our week` (the dates already sit on every cell).
- **Letter / footer:** the middle footer copy; footer is the compact `Dear Me 2027` lockup + `Start fresh`.
- **Modals & palette:** the add-modal eyebrow and subtitle, the settings view-card helper lines and extra small print (“Two views, one shared life. Saved on this device.” stays), palette subtitles for every command except where they carry information (water/protein amount, next plan, note sender, Start fresh), placeholder “Search or jump to…”, empty result “No matching actions.”
- **Toasts:** shortened confirmations (`Plan added at HH:MM.`, `Notifications marked read.`, `Everything cleared.`, `All plans done.`, `No plans left.`, `Anchor unticked.`, `Defaults restored. Logs and custom trackers are untouched.`, `“X” added.` / `“X” removed.` / `“X” hidden. History kept.` etc.).
- **Dead code:** `#weekBrief` update function is now a no-op; removed profile fields (`heroMsg`, `heroNote`, `ritualsSub`), removed `WEEK_DAYS[*].brief`, emptied `ENERGY_HINTS` (the energy widget shows the label and saved time only).

### Kept on purpose

- Every section title and the greeting; dates (`Sunday, 27 December`, week dates, `TODAY` chip); all numbers and targets (`0 / 2,000 ml`, `N of M ticked.`, `N entries today.`); factual statuses (`Goal reached.`, `Target met.`, `N ml to go.`, `Saved HH:MM`, `Selected: Good (not logged yet).`, `No mood logged today.`).
- Errors and confirmations, accessibility labels (`aria-label`, `aria-valuetext`, `role="img"` progress labels), the link-between-basics hint, the care privacy note, and the sleep-target text.
- User content: plans, anchors, notes, the handwritten letters, the sidebar promise quote signed `Poppy & Tany`, tags and custom tracker names.
- Short functional micro-copy: `auto` on linked basics, `1 col / 2 cols / compact` in the customization preview, `Undo` on toasts, `Today`, `NOW`, `Done`.

### Density & layout

CSS-only pass appended to `styles.css` (“Copy cleanup - spacing reclaimed” block) plus earlier section edits: zeroed the hero title's bottom margin, tightened the popover header, hid empty status/foot nodes (no reserved gaps), collapsed the energy read-out and actions padding, removed the old week footer, trimmed the sidebar promise padding, tightened the check-in and timeline empty states. No structural redesign, no change to feature behaviour or storage keys. Verified visually in `screenshots/wellness-v2/` and by the layout sweep.

### Bug found & fixed during QA

- On the protein card's **Hydration** tab, `renderProtein` read `w.logs["hydration"].length` for the Reset visibility check while hydration entries live in `w.logs.water`. That threw a page error the first time the hydration tab was shown (the card still rendered most fields, which is why earlier manual probes missed it). Fixed to read the correct log; covered by the rewritten care test section and the “no console/page errors” assertion.
- Closed `<details>` log drawers (`Today's sips`, protein log, etc.) were still laying out their “No entries yet.” row outside the open drawer, because the flex rule on the list overrode the closed state once the empty-state item was added. Added `.well-log:not([open]) > .well-log-list { display: none; }`; closed drawers are a single summary row again (this was the `CARD-OVER` flag in the layout sweep).
- The five-word energy scale (“Exhausted Low Balanced Energized Full”) was wider than its column at 1366 px and pushed 2 px outside the card. CSS now shows only the three anchor labels — **Exhausted · Balanced · Full** — under the slider. The selected state still shows in the read-out (`#energyLabel` / chip).
- The hero glow (160–190 px) was wider than the art column in the narrow two-column hero (146 px at ≤ 760 px, 118 px at ≤ 560 px, 100 px at ≤ 400 px) and poked past the right edge at 390, 600 and 700 px. It now caps at the art column width (`min(190px, 100%)` at ≤ 760, `min(160px, 100%)` at ≤ 560), so nothing crosses the viewport edge.

---

## 3. Everyday care — what shipped

Lives in `index.html` (§ Everyday care, care modal), `styles.css`, `app.js` (`makeWellness`, `ensureCare`, renderers around `renderProtein`, `renderBasics`, `renderCareModal`, event handlers). Data is additive to `schema: 2` under `state.wellness[poppy|tany]`.

| Card | Interaction | Persisted fields |
| --- | --- | --- |
| Water | Tap glass (+250), chips +100 / +250 / +500, custom amount form, Reset, Undo; glass fills via `translateY` | `water` (ml), `logs.water[]`, targets/capacities in `config` |
| Protein / body | Snack +20 g, Meal +30 g, custom amount, metric tabs (Protein, Hydration, Fibre/Calcium when target > 0), Reset, Undo; owner's figure art fills via `--fill` / `data-fill` | `protein` (g), `nutrients.fibre`, `nutrients.calcium`, `logs.protein/fibre/calcium[]`, `proteinMetric` |
| Last night (sleep) | Dial handles (drag or ←/→, Shift = 30 min), Bed/Wake time fields, Awake minutes, quality 1–5, note, Save, Reset | `sleep` (min), `sleepSheet{bed,wake,awake,quality,notes,date}`, `logs.sleep[]` |
| Mood | Five owner mood portraits, tags (multi-select), note, Log mood, Undo; `aria-checked` radios | `mood` (0–5), `logs.mood[]` |
| Energy | 1–5 slider with live character + label, Log energy, Undo | `energy` (0–5), `logs.energy[]` |
| Movement | Card on Everyday care: trail scene, today's distance progress (`0 / 3 km today`), **Quick log**, click opens the full-width **Movement** page (`#/movement`) with sentence parser (**Fill details**), presets, activity log form (type / date / km / minutes / note), timer, daily + weekly distance goals, linked Little Anchor, This week trend, month heatmap, activity history with Edit / Remove + Undo, environment picker; **Everyday care** button returns to `#/care` (added alongside the split, `movement.js` / `movement.css`) | `logs.move[]` (`id, type, date, km, min, steps, note, at`), `config.movement` (environment, daily/weekly goals, presets, anchor, timer) |
| Daily basics | Default Vitamins / Medicine / Daylight / Stretch one-tap buttons; some can be linked to a tracker; all-done celebration | `checkedBasics{date,ids}`, `config.basics[]` |
| Body & mind | Stress & comfort sliders 1–5, tags, note, Save check-in, Undo; factual response line | `logs.checkin[]`, `checkinDraft` |
| Weight | Number 20–500 kg + Log weight / Update today, today's figure, change since previous recorded day, 7-day bar chart, Reset (today only), history with per-row remove, Undo; private, not shareable | `logs.weight[]` (`id, kind, kg, at, date`) |
| Custom trackers | Types: yes/no, counter, quantity, duration, slider, rating, notes; icon & colour; optional unit/target; quick-add chips, mark done, text box, Reset | `config.custom[]`, `customValues{id: value}` |

**Make Everyday Care yours** (`#careModal`): live preview tiles; per-tracker visibility (cannot hide the last visible one), move up/down, size Compact / Standard / Expanded; targets & capacities (water, glass, bottle, protein, fibre, calcium, sleep hours, movement); custom tracker create/remove with validation; per-tracker sharing toggles; Restore defaults (keeps logs & custom trackers); privacy note. Opened from the section header and from **Edit basics**.

**Sharing:** off by default. Ticking a tracker shows a short summary on the other profile's care header (`<Name> chose to share with you`) — never raw logs or notes. It is local to the browser.

**QA hooks:** `CARE_SHARE_KEYS`, `SHARE_HINTS`, `CARE_CATALOG`, `CARE_DEFAULT_ORDER`, `CARE_CUSTOM_TYPES`, `CARE_COLORS`, `CARE_ICONS`, `WELL_GOALS`, `WELL_LIMITS`, `BODY_ART`.

---

## 4. Other shipped work (previous phases, retained)

- **Layout:** 12-column grid, compact hero, planning row at ≈ 65 / 35, full-width care grid, week, note, minimal footer; sidebar rail collapse (persisted), mobile bottom nav.
- **Editorial redesign:** ivory paper, deep plum, editorial type pairing, hairline dividers, restrained radii, flat plum sidebar.
- **Blank slate:** fresh install has no plans/anchors; sample day only as migration source; Start fresh resets everything (and now also care logs, custom trackers and share state).
- **Brand:** “Sparkle period” wordmark, favicon, holding pages, footer lockup.

---

## 5. Deferred (from the Everyday Care brief — NOT shipped)

These were considered and explicitly left out to keep the dashboard calm and focused. They are **not** in the app:

- **Skincare** routine tracker
- **Mindfulness / meditation** timer or log
- **Digital wellbeing** (screen-time) tracker
- **Cycle care** tracker
- **Body journey** (long-term body/weight narrative or trends)

Reason: scope and tone — the shipped set covers hydration, protein, sleep, mood, energy, movement, daily basics and a short body & mind check-in. Several could be added later as **custom trackers** (a counter, duration or slider tracker covers a simple version of most of them) without touching the code.

Also not shipped: AI wellness suggestions ("Aura"), health-app imports, reminders/notifications beyond the static bell popover, charts/trend graphs.

---

## 6. Honest limits

- **Profiles are not accounts.** Poppy and Tany are two local profiles in one browser on one device. There is no sign-in, no lock, and no encryption. Sharing is an opt-in summary shown inside the same browser; it is not real privacy and does not sync between devices. Real privacy would need separate accounts and a backend.
- **No new artwork was generated by the agent.** The image-generation tool was unavailable (`Invalid credential`). All Poppy/Tany art now in use — cut-outs, 6 Poppy poses, 3 Tany poses, 10 mood WebP faces, 2 protein cameos, avatars — was supplied into `public/art/`; the water glass, sleep dial, movement trail, bubbles and meters are inline SVG / CSS.
- **No GSAP or other motion library** — animations are CSS transitions/keyframes and the Web Animations API only. `prefers-reduced-motion` and the Gentle motion setting quiet them.
- **Real clock, local calendar.** The topbar date, planner "Today", new plans/entries and the "now" line follow the device clock. There is no timezone handling, holiday calendar, multi-day/all-day events or drag-reschedule in the month grid; weekly repeat is capped at 12 and has no end-date rule beyond that.
- **Money is a simple manual ledger.** One shared ledger per device, one monthly budget figure applied to every month, display currencies with **no conversion**, no per-person split (the "Paid by" chip is a label only), no edit-in-place (remove + re-add), no recurring entries, receipts, charts or bank/import/sync. Amounts are plain JS numbers (not integer minor units), formatted with `Intl.NumberFormat("en-IN")` — fine for personal totals, not accounting-grade.
- **Static file, browser storage only.** Everything lives in `localStorage["dearme-2027-v1"]`. Clearing site data or using another browser/profile starts blank. The QA scripts use a fixed clock (`2027-01-04 10:40` for planner, `2026-12-27 10:40` for interactions, `2027-01-04 10:40` for money/weight where the real day matters) only to stay deterministic.
- **Pages are hash routes in one static document.** `#/today`, `#/planner`, `#/care`, `#/money`, `#/notes`, `#/movement` are client-side routes handled by `app.js`; there are no separate server routes, no per-page HTML documents beyond the tiny forwarders, and no page-load analytics or per-page meta descriptions. Opening `index.html` always loads the whole single-page app and then reveals the routed section. Because the pages are addressed by `#/…`, links work from a double-clicked `file://` page and from any static host without rewrite rules; an empty or unknown `#/…` route falls back to Today. Extra analytics/reports for the split pages were explicitly deferred.
- **Sleep, movement, weight and check-in numbers are self-reported estimates**, not medical advice. Weight is kilograms only (no lb / stone toggle, no unit conversion), accepts 20–500 kg to one decimal, keeps one entry per real calendar day (no back-dating — past days come only from the day they were logged), has no BMI, goal or trend analytics, and is stored unencrypted in the same local save as everything else (private between profiles only because it is not offered for sharing). The 7-day chart is one bar per day with gaps, not a line chart.

---

## 7. Changed / added files (this phase)

| File | Change |
| --- | --- |
| `planner.js` | New standalone Planner module (~2,520 lines): parser, quick add, timeline (drag/resize/zoom), detail panel, steps, focus timer, reminders, goals, insights, 24h clock, energy lanes, consistency heatmap, keyboard, responsive rules. |
| `planner.css` | New stylesheet (747 lines): tokens, header/toolbar, shortcuts popover, quick add + preview, stats, week strip + month grid, layout `minmax(0,1fr) 320px` rail (collapses ≤1180/≤700), cards, timeline, blocks (`is-compact`/`is-tiny`/`is-selected`/`is-done`/`is-dragging`/`is-snapped`), resize handle, detail panel, focus timer, subtasks, reminder select, agenda, carry-over, consistency heatmap, clock/balance/energy/goals/priorities/habits/insights/free-gap rail, responsive ≤820/≤700/≤560/≤380, reduced motion. |
| `index.html` | New `#week` markup (header with legend/Alerts/shortcuts, toolbar with pagination/today/week/month, quick add form + preview + error, stats, weekdays/month grid, planner-layout with timeline card, detail panel, agenda, consistency, and right-hand rail with 7 cards). Added sprite symbols: `i-play`, `i-pause`, `i-stop`, `i-copy`, `i-flag`, `i-repeat`, `i-wand`, `i-alert`, `i-bolt`. Script/link tags for `planner.css`/`planner.js` before `movement.css`/`movement.js`/`app.js`. |
| `app.js` | Planner state additions + sanitizers (`sanitizePlannerGoals`/`Prefs`/`Stats`/`Focus`), plan field sanitizing (category/priority/energy/reminder/notes/subtasks), `recordPlanDuration` for completed plans, `"us"` busy-times fix, repeat rules (Daily/Weekdays/Monthly) in `plannerRepeatDates`, modal extras, planner host bridge & `createPlanner` init in `init()` (right after movement), `planner?.enter()`, quick-add start-time defaulting + host `togglePlan`/`removePlan`. Old planner render block removed; `renderPlanner()` calls `planner?.render()`; `updateDerived()` calls `renderPlanner()`. |
| `tools/qa/planner-pro.js` | New end-to-end suite (1,030 lines): 6 groups — parser (37), quick add (75), timeline (57), detail (88), reminders & alerts (19), responsive & views (61) = 337 checks. |
| `tools/qa/planner-shots.js` | New visual + overflow sweep: seeds realistic week, captures 7 views → `screenshots/planner-*.png`. |
| `tools/qa/package.json` | Added `"planner-pro"` and `"planner-shots"` scripts. |
| `index.html` | Copy removed & markup simplified (sidebar, topbar, hero, timeline hint, anchors, care header/cards, week, footer, add/settings/care modals, palette); week eyebrow simplified to `Our week`; care defaults quiet |
| `styles.css` | Spacing reclaimed after copy removal (cleanup block + section-level edits); care widget styles from the wellness build |
| `app.js` | Care widgets, customization modal, custom trackers, opt-in sharing, privacy wording; all copy sources trimmed; dead `weekBrief` logic neutralised; hydration Reset bug fixed |
| `tools/qa/interactions.js` | Sections affected by intentional copy/markup changes updated; Section 18 rewritten for the new care widgets, customization, sharing, palette and reset flows |
| `tools/qa/audit.js` | Reduced-motion check now ticks a plan row instead of the hero button (which now always opens Add); sidebar-fit check falls back to `.sidebar-bottom` |
| `tools/qa/layout-qa.js` | Sidebar foot checks tolerate the removed `.sidebar-foot` |
| `README.md` | Rewritten to describe the current app (planner, new art, letters, money, cleanup, care, customization, sharing, data model, QA, limits) |
| `PROGRESS.md` | This file |
| `screenshots/planner-money/` | Latest captures: populated week planner, month view, money, Poppy/Tany desktop, mobile planner/money/care, new-art contact sheet |
| `screenshots/money-review/` | `money.js` captures: populated ledger desktop Poppy/Tany + mobile |
| `screenshots/planner/` | Planner redesign captures: `planner-poppy-1440.png`, `planner-poppy-1440-month.png`, `planner-tany-1024.png`, `planner-poppy-768.png`, `planner-poppy-390.png`, `planner-poppy-390-month.png`, `planner-poppy-320.png` |
| `screenshots/wellness-v2/` | Cleanup-phase captures (pre-planner/pre-money) |
| `backup/pre-wellness-2026-12-28/`, `backup/dearme-pre-wellness-2026-12-28.zip` | Rollback copies from before the care + cleanup work |

### Latest phase (planner, art, letters, money) — changed / added files

| File | Change |
| --- | --- |
| `index.html` | `#i-wallet` symbol, **Money** sidebar item, `#money` section (summary + add form + list), planner month toggle / agenda / carryover markup, static default letter text (`&mdash;`), money description placeholder |
| `styles.css` | "Money - shared household ledger" block appended at end (summary card, figures, budget meter, type toggle, chips, list rows, empty state, responsive ≤900 / ≤560 / ≤400) plus the active-week-cell plan-name contrast fix |
| `app.js` | `FIN_CURRENCIES` / `FIN_CATEGORIES` / `FIN_WHO`, `makeFinance`, `sanitizeFinance`, `finSortEntries`, `renderFinance`, `bindMoneyEvents`; dated planner (`renderPlanner`, week/month grid, agenda, carryover, add/edit dialog fields, repeat series, overlap warning, Find a time, Move to today, Edit all following); rewritten `PROFILES` letters; mood faces use `<view>-mood-N.webp`; new Poppy poses in `POSES`; protein cameo in `BODY_ART`; `sidebarMap` includes `money` |
| `tools/qa/planner.js` | Dated-planner Playwright test; previous-week click count corrected to reach 27 Dec 2026 from Mon 4 Jan 2027 (Monday-first weeks) |
| `tools/qa/money.js` | New 62-check finance QA (writes `screenshots/money-review/`) |
| `tools/qa/interactions.js` | 378 checks (4 added for planner month nav / letter text) |
| `tools/qa/package.json` | Added `"planner"` and `"money"` scripts |
| `public/art/` | New supplied assets wired in: `poppy-wave.webp`, `poppy-mug.webp`, `poppy-stretch.webp`, `poppy-mood-1..5.webp`, `tany-mood-1..5.webp`, `poppy-protein.webp`, `tany-protein.webp` |

### Latest phase (routed pages, 30 Dec 2026) — changed / added files

| File | Change |
| --- | --- |
| `index.html` | `body data-page="today"`; `data-page` on hero/`.plan-grid`, `#wellness`, `#week`, `#money`, `#note` (and `#movementPage` from the Movement work); sidebar + mobile nav converted from scroll buttons to real links (`href="#/…"`, `data-page`, `aria-current`); brand → `#/today`; disclosure `<details>` wrappers removed from `#money` and `#note`; `movement.css` / `movement.js` wired at the end (concurrent Movement work) |
| `styles.css` | `.mobile-nav a` active/layout rules; routed-pages block appended at end (`body[data-page="…"] #main > [data-page]:not(…) { display: none !important; }`, top spacing/border removed on dedicated pages, `.nav-item { text-decoration: none; }`) |
| `app.js` | Router (`PAGE_TITLES`, `SCROLL_PAGES`, `pageFromHash`, `currentPage`, `syncTitle`, `setActiveNav`, `applyPage`, `goToPage`, `scrollToSection`); `renderPersona` → `syncTitle()`; nav click handler replaces the old scroll-spy handler; `init()` canonicalises the hash and listens to `hashchange`; `movement` hooks added alongside (concurrent Movement work) |
| `planner.html`, `care.html`, `money.html`, `notes.html` | New branded forwarding pages → `index.html?… #/<page>` |
| `movement.js`, `movement.css` | Concurrent Movement feature (own page `#/movement`, card on Everyday care); not edited by this pass |
| `tools/qa/interactions.js` | 399 checks: Section 6 opens Planner via nav; Section 11 rewritten for routed sidebar pages (hash/title/only-section/full-width/active nav, open ledger, Back/Forward, brand); Section 12 adds `?view=tany#/money`, unknown route; Section 14 layout checks per page (Today only, Care/Planner/Notes full-width, mobile 5 page tabs); Section 17 logs water on `#/care`; Section 18 opens `#/care` and checks the palette jump; envelope reopen clicks `#noteLetter` |
| `tools/qa/money.js` | Every boot opens `#/money`; nav/disclosure/scroll checks rewritten for the routed page (62 checks unchanged) |
| `tools/qa/planner.js` | Opens `?view=poppy#/planner`; asserts the page + hash across reload; switches to Today for the hero poses and back to the Planner; navigation by hash so it works at 320 px |
| `tools/qa/weight.js` | Boot opens `#/care` (44 checks unchanged) |
| `tools/qa/audit.js` | 74 checks: runs on `#/notes`; new B2 block checks `planner.html` / `care.html` / `money.html` / `notes.html` forwarders (hash, `?view=tany` kept, only section visible, active tab, title, holding-page markup) and bare `money.html` keeping the saved view |
| `tools/qa/layout-qa.js` | Rewritten to measure every routed page for every viewport/state/view (Today content-only checks, Care/Planner/Money/Notes layout checks, route/title/top/footer assertions); per-page screenshots `<key>--<page>.png`; hash navigation; optional card header |
| `tools/qa/responsive.js`, `tools/qa/shots.js` | Capture and log every routed page in addition to Today; new `<view>-<tag>-<page>.png` files; browser closed in `finally` |
| `screenshots/pages-review/` | 20 captures: five pages × Poppy/Tany × 1440×900 and 390×844 |
| `README.md`, `PROGRESS.md` | Updated for routed pages, short links, nav, data unchanged, QA counts and limits |

### Earlier phase (weight, 29 Dec 2026) — changed / added files

| File | Change |
| --- | --- |
| `index.html` | `#i-scale` symbol (+ option in the care icon picker); Weight card markup after the Body & mind card in `#wellnessGrid` |
| `styles.css` | "Weight - daily body weight record" block appended at end (card tint, readout, change line, input row, error, 7-day bar chart, compact-size rules, ≤680 / ≤360 px tweaks) |
| `app.js` | `weight` added to `CARE_DEFAULT_ORDER` (last), `CARE_DEFAULT_SIZES` (`expanded`), `CARE_CATALOG`, `CARE_ICONS`, `makeWellness().logs.weight`, `sanitizeWellLogs` weight cleanup; `WEIGHT_MIN/MAX/LOG_MAX`, `fmtWeight`, `weightSort`, `weightDayLabel`, `weightForDate`, `weightWindow`, `renderWeight` (called from `renderWellness`), `saveWeight` (submit listener for `#weightForm`), `deleteWeightLog` (`data-log-del="weight:<id>"`), `resetWellness("weight")`, typing clears `#weightError` |
| `tools/qa/weight.js` | New 44-check weight QA (writes `screenshots/weight-review/`) |
| `tools/qa/interactions.js` | Care-grid geometry now includes the weight row; care modal counts 7 → 8 built-ins (9 with a custom tracker), default order length 9 incl. `sizes.weight === "expanded"`, eyebrow apostrophe matched to the app's curly `’`; still 378 checks |
| `tools/qa/package.json` | Added `"weight"` script |
| `screenshots/weight-review/` | `weight-card-desktop.png`, `weight-card-desktop-history.png`, `weight-card-mobile.png`, `weight-mobile-fullpage.png` |

---

## 8. Verification

QA scripts drive the locally installed Chrome via Playwright (`tools/qa/node_modules`). Scripts were run sequentially, never concurrently.

### Latest: Planner redesign + routed-pages phase (30 Dec 2026, after the last code edit)

All scripts ran sequentially, one at a time, against the working tree that includes the concurrent Movement feature.

| Check | Result |
| --- | --- |
| `node --check planner.js`, `node --check app.js`, `node --check movement.js`, `node --check tools\qa\planner-pro.js`, `node --check tools\qa\planner-shots.js`, `node --check tools\qa\interactions.js` | clean |
| `tools/qa/planner-pro.js` | 337 checks passed (6 groups: parser 37, quick add 75, timeline 57, detail 88, reminders & alerts 19, responsive & views 61) |
| `tools/qa/planner.js` | passed at 320 px, 390 px and 1440 px (still passes unchanged against redesigned Planner) |
| `tools/qa/planner-shots.js` | 7 views clean (1440 Poppy timeline, 1440 month, 1024 Tany, 768 Poppy, 390 Poppy, 390 month, 320 Poppy) — zero overflow, no console errors |
| `tools/qa/money.js` | 62 passed, 0 failed (every boot on `#/money`, ledger open, active nav) |
| `tools/qa/weight.js` | 44 passed, 0 failed (every boot on `#/care`; first run hit a 30 s click timeout in the headless session, immediate rerun passed with no code change) |
| `tools/qa/interactions.js` | 399 passed, 0 failed |
| `tools/qa/audit.js` | 74 passed, 0 failed (5 entry-page forwarders + 4 new short links; runs on `#/notes`) |
| `tools/qa/responsive.js` | 50 / 50 rows ok (2 views × 5 sizes × 5 pages), zero console errors, no row with overflow or sideways elements |
| `tools/qa/shots.js` | 20 / 20 rows clean (2 views × 2 sizes × 5 pages), no console errors, section full width, footer after every section |
| `tools/qa/layout-qa.js` | 120 / 120 page-rows clean (6 viewports × 2 personas × blank/populated × 5 pages) |
| `tools/qa/layout-qa.js --extra` | 240 / 240 page-rows clean (12 sizes 320–1366 px incl. short heights × 2 personas × blank/populated × 5 pages) |
| Routing smoke probe (`%TEMP%\opencode\split-smoke.js`, not shipped) | 64 passed, 0 failed: default Today, 4 sidebar routes, deep links + `?view=tany`, unknown route rewrite, skip link stays on Money, Back/Forward, brand link, scroll reset, re-click Today, 4 short-link forwarders, 4 palette jumps, 5 mobile tabs, Movement open/close on desktop and at 430 px, no console errors |

Layout QA reports: `screenshots/layout-qa/report.json`, `screenshots/extra/report.json` (per-page captures `<key>--<page>.png` in each folder). Page captures: `screenshots/pages-review/` (20 files: 5 pages × 2 views × 1440×900 + 390×844). `responsive.js` refreshed `screenshots/responsive/` (Today + 4 routed pages × 5 sizes × 2 views); `shots.js` refreshed the top-level `screenshots/<view>-<tag>*.png` (Today) and added `<view>-<tag>-<page>.png`. Planner redesign captures: `screenshots/planner-*.png` (7 files).

Layout QA reports: `screenshots/layout-qa/report.json`, `screenshots/extra/report.json` (per-page captures `<key>--<page>.png` in each folder). Page captures: `screenshots/pages-review/` (20 files: 5 pages × 2 views × 1440×900 + 390×844). `responsive.js` refreshed `screenshots/responsive/` (Today + 4 routed pages × 5 sizes × 2 views); `shots.js` refreshed the top-level `screenshots/<view>-<tag>*.png` (Today) and added `<view>-<tag>-<page>.png`.

### Earlier: weight-phase verification (29 Dec 2026)

| Check | Result |
| --- | --- |
| `node --check app.js` | clean |
| `tools/qa/planner.js` | passed at 390 px and 1440 px (exit 0) |
| `tools/qa/money.js` | 62 / 62 passed, 0 failed |
| `tools/qa/weight.js` | 44 / 44 passed, 0 failed (fixed clock Mon 4 Jan 2027 10:40) |
| `tools/qa/interactions.js` | 378 / 378 passed, 0 failed |
| `tools/qa/audit.js` | 61 passed, 0 failed |
| `tools/qa/responsive.js` | 10 / 10 ok, no horizontal overflow at 1440–430 px for either view |
| `tools/qa/shots.js` | exit 0, no clipped rows or console errors (1440 / 1280, both views) |
| Blank-state smoke probe | exit 0, errors: none (fresh boot, anchor + plan add/undo, reload, Start fresh stays blank) |
| Review probe (`%TEMP%\opencode\review-shots.js`, not shipped) | 31 / 31 (single-dashboard captures, pre-split) |
| `tools/qa/layout-qa.js` | 24 / 24 combinations clean (6 viewports × 2 profiles × blank/populated) |
| `tools/qa/layout-qa.js --extra` | 48 / 48 combinations clean (320–1366 px incl. short heights) |

### Earlier: weight phase verification (after the last weight code edit)

| Check | Result |
| --- | --- |
| `node --check app.js` | clean |
| `tools/qa/weight.js` | 44 passed, 0 failed |
| `tools/qa/interactions.js` | 378 passed, 0 failed |
| `tools/qa/planner.js` | passed at 390 px and 1440 px |
| `tools/qa/money.js` | 62 passed, 0 failed |
| `tools/qa/audit.js` | 61 passed, 0 failed (new `#i-scale` `<use>` resolves) |
| `tools/qa/responsive.js` | 10 / 10 rows ok |
| `tools/qa/shots.js` | exit 0 |
| Blank-state smoke probe | exit 0, errors: none |
| Review probe (`%TEMP%\opencode\review-shots.js`) | 31 passed, 0 failed |
| `tools/qa/layout-qa.js` | 24 rows, 0 bad |
| `tools/qa/layout-qa.js --extra` | 48 rows, 0 bad (rerun after one screenshot timeout) |

---

## 9. How to roll back

- Whole app before the care + cleanup phase: copy everything out of `backup/pre-wellness-2026-12-28/` back over the root (or unzip `backup/dearme-pre-wellness-2026-12-28.zip`).
- Layout-only rollback: `backup/pre-layout-2026-12-28/`.
- Editorial rollback: `backup/pre-editorial-2026-12-28/`.

Saved data in a browser that already ran the new version is additive (new keys only), so rolling back the files does not corrupt an existing `dearme-2027-v1` save; the older app simply ignores unknown keys.
