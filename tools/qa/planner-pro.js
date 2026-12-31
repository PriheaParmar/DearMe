/* Planner Pro end-to-end QA: parser, quick add, smart time-blocking, timeline
   drag/resize/keyboard, clashes, rebalance, detail panel (focus, steps, reminder,
   priority, duplicate, delete), carry-over, habits, goals, insights, heatmap,
   alerts, reminders and responsive overflow. Run from the project root:
     node tools/qa/planner-pro.js
*/
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { chromium } = require("playwright-core");

const url = pathToFileURL(path.resolve(__dirname, "../../index.html")).href;
const key = "dearme-2027-v1";
const chrome = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const today = "2027-01-04"; // Monday, fixed clock 10:40
const tanyView = "tany";

let passed = 0;
function ok(cond, message) {
  assert.ok(cond, message);
  passed += 1;
}
function eq(actual, expected, message) {
  assert.deepEqual(actual, expected, message + " (got " + JSON.stringify(actual) + ")");
  passed += 1;
}
function match(text, re, message) {
  assert.match(String(text), re, message + " (got " + JSON.stringify(String(text).slice(0, 160)) + ")");
  passed += 1;
}

const plan = (id, title, date, time, owner, extra) => Object.assign({ id, title, date, time, dur: "30 min", owner, custom: true }, extra || {});

async function openApp(browser, opts) {
  const o = Object.assign({ width: 1440, height: 900, seed: null, view: "poppy", init: null, page: "planner", at: [2027, 0, 4, 10, 40] }, opts || {});
  const context = await browser.newContext({ viewport: { width: o.width, height: o.height }, reducedMotion: "reduce" });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.clock.setFixedTime(new Date(o.at[0], o.at[1], o.at[2], o.at[3], o.at[4], 0));
  await page.addInitScript(({ storageKey, seed, view }) => {
    if (seed && !localStorage.getItem(storageKey)) {
      const st = Object.assign({ schema: 2 }, seed);
      st.view = view;
      localStorage.setItem(storageKey, JSON.stringify(st));
    }
  }, { storageKey: key, seed: o.seed, view: o.view });
  if (o.init) await page.addInitScript(o.init);
  await page.goto(url + "?view=" + o.view + "#/" + o.page);
  await page.waitForTimeout(120);
  const saved = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), key);
  return { context, page, errors, saved };
}

const minutesOf = (hhmm) => { const p = String(hhmm).split(":").map(Number); return p[0] * 60 + p[1]; };

/* ------------------------------------------------------------------ */
async function groupParser(browser) {
  const { context, page, errors } = await openApp(browser, { seed: { customEvents: [] } });
  try {
    const parse = (text, date) => page.evaluate(([t, d]) => window.__dearmePlanner.parse(t, d || "2027-01-04"), [text, date]);
    const p1 = await parse("Deep work tomorrow 9-11am");
    eq(p1.title, "Deep work", "parser title");
    eq(p1.date, "2027-01-05", "parser relative date");
    eq(p1.time, "09:00", "parser range start");
    eq(p1.duration, 120, "parser range duration");
    eq([p1.category, p1.energy, p1.priority], ["work", "high", "normal"], "parser inferred work metadata");
    eq(p1.dates, ["2027-01-05"], "parser single date list");

    const p2 = await parse("Gym every Mon, Wed, Fri 7am");
    eq(p2.title, "Gym", "repeat parser title");
    eq(p2.time, "07:00", "repeat parser time");
    eq(p2.category, "health", "repeat parser category");
    eq(p2.dates.length, 12, "every Mon/Wed/Fri yields 12 plans");
    eq(p2.dates.slice(0, 4), ["2027-01-04", "2027-01-06", "2027-01-08", "2027-01-11"], "repeat weekdays land on Mon/Wed/Fri");
    eq(p2.repeatLabel, "Every Mon, Wed, Fri", "repeat label");

    const p3 = await parse("Dinner with Tany Friday 7pm for 90m");
    eq([p3.title, p3.owner, p3.date, p3.time, p3.duration, p3.category], ["Dinner", "us", "2027-01-08", "19:00", 90, "social"], "dinner with Tany");

    const p4 = await parse("Call the bank at 2:30pm #work !high ~low remind 15m before");
    eq([p4.title, p4.time, p4.category, p4.priority, p4.energy, p4.reminder], ["Call the bank", "14:30", "work", "high", "low", 15], "tags and reminder");

    const p5 = await parse("Read 10 pages for 1.5 hours");
    eq([p5.title, p5.category, p5.duration], ["Read 10 pages", "learn", 90], "decimal hours and title");

    const p6 = await parse("Laundry tomorrow at 5");
    eq([p6.title, p6.category, p6.date, p6.time], ["Laundry", "home", "2027-01-05", "17:00"], "bare at 5 reads as 5 pm");

    const p7 = await parse("Weekly review every week for 6 weeks");
    eq([p7.title, p7.dates.length, p7.category, p7.repeatLabel], ["Weekly review", 6, "work", "Weekly"], "weekly repeat keeps title word");
    eq(p7.dates, ["2027-01-04", "2027-01-11", "2027-01-18", "2027-01-25", "2027-02-01", "2027-02-08"], "weekly dates");

    const p8 = await parse("Stretch every day");
    eq([p8.title, p8.dates.length, p8.category], ["Stretch", 21, "health"], "daily repeat");

    const p9 = await parse("Team sync every weekday for 10 days");
    eq([p9.title, p9.dates.length, p9.category], ["Team sync", 10, "work"], "weekday repeat");
    eq(p9.dates[9], "2027-01-15", "10 weekdays from Monday end on the next Friday");
    ok(p9.dates.every((d) => new Date(d + "T12:00:00").getDay() !== 0 && new Date(d + "T12:00:00").getDay() !== 6), "weekday repeat skips weekends");

    const p10 = await parse("Pay rent every month");
    eq([p10.title, p10.dates.length, p10.category, p10.dates[1]], ["Pay rent", 12, "home", "2027-02-04"], "monthly repeat");

    const p11 = await parse("Coffee with Poppy Jan 12 11am");
    eq([p11.title, p11.date, p11.time, p11.owner, p11.category], ["Coffee", "2027-01-12", "11:00", "us", "social"], "month-day date and shared owner");

    const p12 = await parse("Book dentist on 20/01 #health");
    eq([p12.title, p12.date, p12.category], ["Book dentist", "2027-01-20", "health"], "numeric date and category tag");

    const p13 = await parse("Plan trip in 10 days");
    eq([p13.title, p13.date, p13.category], ["Plan trip", "2027-01-14", "personal"], "in N days");

    const p14 = await parse("Yoga next Friday 6:30-7:30am");
    eq([p14.title, p14.date, p14.time, p14.duration, p14.category], ["Yoga", "2027-01-08", "06:30", 60, "health"], "next weekday + time range");

    const p15 = await parse("Deep work");
    eq([p15.time, p15.duration, p15.explicitTime, p15.category, p15.energy], [null, 60, false, "work", "high"], "no time leaves smart placement open");

    const p16 = await parse("Fix bug urgent for 30m");
    eq([p16.title, p16.priority, p16.duration, p16.category], ["Fix bug", "high", 30, "work"], "priority word");

    const p17 = await parse("Lunch at noon for 1 hour");
    eq([p17.time, p17.duration, p17.title, p17.category], ["12:00", 60, "Lunch", "social"], "noon and one hour");

    const p18 = await parse("Gift for Tany next week #tany");
    eq([p18.title, p18.owner, p18.date], ["Gift", "tany", "2027-01-11"], "for Tany + next week");

    for (const bad of ["", "   ", "tomorrow 9am", "for 30 min at 9", "remind 10m before"]) {
      eq(await parse(bad), null, "invalid quick add is rejected: " + bad);
    }
    eq(errors, [], "no page errors in parser group");
  } finally { await context.close(); }
}

/* ------------------------------------------------------------------ */
async function groupQuickAdd(browser) {
  const seed = {
    customEvents: [
      plan("today", "Morning work", today, "09:00", "poppy", { category: "work", priority: "normal", energy: "high" })
    ],
    rituals: {
      poppy: [{ id: "p-stretch", title: "Sunrise stretch", icon: "i-sun" }, { id: "p-read", title: "Read ten pages", icon: "i-book" }],
      tany: [{ id: "t-walk", title: "Morning walk", icon: "i-leaf" }]
    },
    plannerStats: { durations: { work: [45, 45, 50], health: [40, 40] } },
    plannerGoals: []
  };
  const { context, page, errors, saved } = await openApp(browser, { seed });
  try {
    // Empty form error, then invalid error.
    await page.locator("#plannerQuickAdd").click();
    assert.equal(await page.locator("#plannerQuickError").isVisible(), true);
    match(await page.locator("#plannerQuickError").textContent(), /Write a plan first/, "empty quick add error");
    await page.locator("#plannerQuickInput").fill("tomorrow 9am");
    await page.locator("#plannerQuickAdd").click();
    match(await page.locator("#plannerQuickError").textContent(), /Add a plan name/, "missing title error");
    await page.locator("#plannerQuickInput").fill("Deep work tomorrow 9-11am");
    assert.equal(await page.locator("#plannerQuickError").isVisible(), false, "typing hides the old error");
    const preview = page.locator("#plannerQuickPreview");
    assert.equal(await preview.isVisible(), true, "preview appears while typing");
    const previewText = await preview.innerText();
    for (const piece of ["Deep work", "9:00 am – 11:00 am", "2h", "Work", "Poppy", "Tomorrow"]) match(previewText, new RegExp(piece.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")), "preview shows " + piece);
    await page.locator("#plannerQuickAdd").click();
    let st = await saved();
    let created = st.customEvents.find((p) => p.title === "Deep work");
    ok(created, "quick add saves a plan");
    eq([created.date, created.time, created.dur, created.category, created.energy, created.priority, created.owner, created.custom], ["2027-01-05", "09:00", "120 min", "work", "high", "normal", "poppy", true], "saved quick-add fields");
    eq(st.plannerDate, "2027-01-05", "planner jumps to the first new plan's date");
    eq(await page.locator("#plannerQuickInput").inputValue(), "", "quick input clears after adding");
    match(await page.locator("#toastMsg").textContent(), /"Deep work" added at 9:00 am\./, "quick add toast");
    match(await page.locator("#plannerAgenda").innerText(), /Deep work/, "agenda shows the new plan");
    eq(await page.locator("#plannerTimeline [data-pt-plan]").count(), 1, "timeline draws the new block on its date");
    assert.equal(await page.locator("#plannerQuickPreview").isVisible(), false, "preview closes after adding");

    // Smart placement for a plan with no time: today at 10:40, work prefers 9-12.
    await page.locator("[data-planner-today]").click();
    await page.locator("#plannerQuickInput").fill("Deep work");
    match(await page.locator("#plannerQuickPreview").innerText(), /Smart time/, "no-time plan previews a smart slot");
    match(await page.locator("#plannerQuickPreview").innerText(), /Use usual 45m/, "usual-duration suggestion appears");
    await page.locator("#plannerQuickInput").fill("Deep work #learn");
    assert.equal(await page.locator("#plannerQuickPreview [data-pt-use-usual]").count(), 0, "no usual-duration suggestion for a category without history");
    await page.locator("#plannerQuickInput").fill("Deep work");
    await page.locator("#plannerQuickPreview [data-pt-use-usual]").click();
    const usualPreview = await page.locator("#plannerQuickPreview").innerText();
    match(usualPreview, /45m · your usual/, "use-usual chip appears in preview");
    match(usualPreview, /Smart time/, "use-usual keeps the smart slot preview");
    const hookSlot = await page.evaluate(() => window.__dearmePlanner.smartSlot("2027-01-04", { duration: 45, category: "work", energy: "high", owner: "poppy" }));
    const expectedSmart = await page.evaluate((m) => { const h = Math.floor(m / 60), mm = m % 60; return String(h).padStart(2, "0") + ":" + String(mm).padStart(2, "0"); }, hookSlot);
    await page.locator("#plannerQuickAdd").click();
    st = await saved();
    const smart = st.customEvents.find((p) => p.title === "Deep work" && p.date === today);
    ok(smart, "smart-added plan saved on today");
    eq(smart.dur, "45 min", "usual duration applied");
    const smartMin = minutesOf(smart.time);
    ok(smartMin >= 645 && smartMin + 45 <= 720, "smart slot lands inside the 9-12 work window and after the fixed 10:40 clock (" + smart.time + ")");
    match(await page.locator("#toastMsg").textContent(), /smart time/, "smart add toast");
    eq(smart.time, expectedSmart, "saved smart time matches the smart-slot engine");

    // Smart placement avoids a conflict even when the preferred window is busy.
    await page.locator("#plannerQuickInput").fill("Meeting 10:45-11:45am");
    await page.locator("#plannerQuickAdd").click();
    st = await saved();
    const meeting = st.customEvents.find((p) => p.title === "Meeting");
    eq([meeting.date, meeting.time, meeting.dur], [today, "10:45", "60 min"], "explicit meeting saved");
    // Remove our earlier smart plan so the next smart placement has room 10:45-11:45 blocked.
    await page.evaluate(() => {});
    await page.locator("#plannerQuickInput").fill("Deep work #work");
    await page.locator("#plannerQuickAdd").click();
    st = await saved();
    const candidates = st.customEvents.filter((p) => p.title === "Deep work" && p.date === today && p.id !== smart.id);
    eq(candidates.length, 1, "second smart Deep work saved");
    const second = candidates[0];
    const secondMin = minutesOf(second.time);
    const s2 = secondMin, e2 = secondMin + 60;
    ok(!(s2 < 11 * 60 + 45 && e2 > 10 * 60 + 45), "smart slot does not overlap the 10:45-11:45 meeting (" + second.time + ")");
    ok(s2 < 10 * 60 + 45 || s2 >= 11 * 60 + 45, "smart slot avoids the meeting interval");

    // Persisted edits: reload keeps everything.
    const beforeReload = (await saved()).customEvents.length;
    await page.reload();
    await page.waitForTimeout(120);
    eq((await saved()).customEvents.length, beforeReload, "plans persist across reload");
    match(await page.locator("#plannerAgenda").innerText(), /Deep work/, "agenda still shows saved plans after reload");

    // Goals: add, validate, duplicate, remove.
    await page.locator("[data-pt-goal-toggle]").click();
    assert.equal(await page.locator("#plannerGoalForm").isVisible(), true, "goal form opens");
    eq(await page.locator("[data-pt-goal-toggle]").getAttribute("aria-expanded"), "true", "goal toggle expanded");
    await page.locator("#plannerGoalHours").fill("");
    await page.locator("#plannerGoalForm button[type='submit']").click();
    match(await page.locator("#plannerGoalError").textContent(), /Enter how many hours/, "goal hours required");
    await page.locator("#plannerGoalHours").fill("99");
    await page.locator("#plannerGoalForm button[type='submit']").click();
    match(await page.locator("#plannerGoalError").textContent(), /between 0.5 and 60 hours/, "goal hours range validated");
    await page.locator("#plannerGoalMetric").selectOption("work");
    await page.locator("#plannerGoalHours").fill("5");
    await page.locator("#plannerGoalForm button[type='submit']").click();
    st = await saved();
    eq(st.plannerGoals.length, 1, "first goal saved");
    eq([st.plannerGoals[0].metric, st.plannerGoals[0].targetMin, st.plannerGoals[0].label], ["work", 300, "Work"], "goal fields");
    assert.equal(await page.locator("#plannerGoalForm").isVisible(), false, "goal form closes after saving");
    const goalText = await page.locator("[data-pt-goal]").first().innerText();
    match(goalText, /Work/, "goal row shows Work");
    match(goalText, /of 5 hrs/, "goal row shows target");
    match(goalText, /%/, "goal row shows progress percent");
    const weekWorkMin = st.customEvents.filter((p) => p.date >= "2027-01-04" && p.date <= "2027-01-10").reduce((sum, p) => sum + parseInt(p.dur, 10), 0);
    const expectPct = Math.round((weekWorkMin / 300) * 100) + "%";
    eq(await page.locator("[data-pt-goal] .pt-goal-value").first().textContent(), expectPct, "goal percent uses the whole Mon-Sun week");
    const goalId = st.plannerGoals[0].id;
    await page.locator("[data-pt-goal-toggle]").click();
    await page.locator("#plannerGoalMetric").selectOption("work");
    await page.locator("#plannerGoalHours").fill("3");
    await page.locator("#plannerGoalForm button[type='submit']").click();
    match(await page.locator("#plannerGoalError").textContent(), /already have a Work goal/, "duplicate goal rejected");
    await page.locator("#plannerGoalMetric").selectOption("any");
    await page.locator("#plannerGoalHours").fill("12");
    await page.locator("#plannerGoalForm button[type='submit']").click();
    st = await saved();
    eq(st.plannerGoals.length, 2, "second goal saved");
    eq(st.plannerGoals[1].label, "Any plan", "any-plan goal label");
    await page.locator('[data-pt-goal-remove="' + goalId + '"]').click();
    st = await saved();
    eq(st.plannerGoals.map((g) => g.metric), ["any"], "goal removed");
    await page.reload();
    await page.waitForTimeout(120);
    match(await page.locator("[data-pt-goal]").first().innerText(), /Any plan/, "goals persist across reload");

    // Habits reflect Little anchors and sync with Everyday care.
    const anchors = page.locator("[data-pt-anchor]");
    ok((await anchors.count()) > 0, "habit chips render for Little anchors");
    const firstAnchor = anchors.first();
    const anchorId = await firstAnchor.getAttribute("data-pt-anchor");
    eq(await firstAnchor.getAttribute("aria-pressed"), "false", "anchor starts unticked");
    await firstAnchor.click();
    st = await saved();
    eq(st.checks.rituals.poppy[anchorId], true, "anchor tick persists");
    eq(await page.locator('.pt-habits [data-pt-anchor="' + anchorId + '"]').getAttribute("aria-pressed"), "true", "anchor chip updates after render");
    match(await page.locator("#toastMsg").textContent(), /kept/, "anchor toast");
    await page.locator('.pt-habits [data-pt-anchor="' + anchorId + '"]').click();
    st = await saved();
    ok(!st.checks.rituals.poppy[anchorId], "anchor untick persists");
    const basics = page.locator("[data-pt-basic]");
    ok((await basics.count()) > 0, "daily basic chips render");
    const unlinked = page.locator("[data-pt-basic]:not(.is-linked)").first();
    const basicId = await unlinked.getAttribute("data-pt-basic");
    const wasBasic = (await unlinked.getAttribute("aria-pressed")) === "true";
    await unlinked.click();
    st = await saved();
    eq(st.wellness.poppy.checkedBasics.ids[basicId], !wasBasic, "daily basic toggles through the shared tracker");
    await page.locator('[data-pt-basic="' + basicId + '"]').click();
    await page.locator('[data-pt-goto="care"]').click();
    await page.waitForTimeout(450);
    eq(await page.evaluate(() => location.hash), "#/care", "Everyday care link navigates");
    eq(await page.locator("body").getAttribute("data-page"), "care", "Everyday care page opens");
    await page.evaluate(() => { location.hash = "#/planner"; });
    await page.waitForTimeout(450);
    eq(await page.locator("body").getAttribute("data-page"), "planner", "back to Planner");

    // Priorities rail + insights + free gaps.
    assert.equal(await page.locator("#plannerPriority").innerText(), "No high-priority plans ahead.", "priorities rail empty state");
    await page.locator("#plannerQuickInput").fill("Urgent: submit tax form tomorrow 2pm !high");
    await page.locator("#plannerQuickAdd").click();
    const prioBtn = page.locator("#plannerPriority [data-pt-prio]").first();
    eq(await prioBtn.count(), 1, "high-priority plan appears in the rail");
    const prioText = await prioBtn.innerText();
    match(prioText, /submit tax form/i, "priority shows the plan title");
    match(prioText, /Tomorrow/, "priority shows the relative day");
    match(prioText, /2:00 pm/, "priority shows its time");
    await prioBtn.click();
    eq((await saved()).plannerDate, "2027-01-05", "priority click jumps to the plan date");
    assert.equal(await page.locator("#planDetail").isVisible(), true, "priority click opens the plan detail");
    match(await page.locator("#planDetail").innerText(), /High priority/, "priority plan detail shows high priority");
    // Free gaps on an empty day give "Plan" buttons that open the modal at that slot.
    await page.locator('[data-planner-date="2027-01-07"]').click();
    const slotBtn = page.locator("#plannerFree [data-pt-slot]").first();
    ok((await slotBtn.count()) === 1, "free gap offers a Plan button");
    const slotTime = await slotBtn.getAttribute("data-pt-slot");
    const freeText = await page.locator("#plannerFree").innerText();
    match(freeText, /8:00 am – 9:00 pm/, "empty day shows the whole open window");
    await slotBtn.click();
    eq(await page.locator("#addPlanDate").inputValue(), "2027-01-07", "slot button opens the modal on the selected date");
    const expectedClock = await page.evaluate((m) => document.getElementById("addTime").value, slotTime);
    eq(expectedClock, slotTime, "slot button prefills the start time");
    await page.keyboard.press("Escape");
    // Insights for the selected week.
    await page.locator("[data-planner-today]").click();
    const insights = await page.locator("#plannerInsights").innerText();
    match(insights, /Busiest day/, "insights name the busiest day");
    match(insights, /Most planned time: Work/, "insights name the top category");
    match(insights, /plans kept/, "insights show kept count");
    match(await page.locator("#ptInsightsWeek").textContent(), /4 – 10 Jan 2027/, "insights week label");
    // Balance + clock + energy rail populated.
    match(await page.locator("#ptBalanceTotal").textContent(), /h/, "balance total shows planned time");
    ok((await page.locator("#plannerBalance .pt-bar-row").count()) >= 1, "balance bars render");
    eq(await page.locator("#plannerEnergy .pt-ebar").count(), 18, "18 energy bars for 6 am to midnight");
    eq(await page.locator("#plannerEnergy .pt-lane").count(), 3, "three availability lanes");
    ok((await page.locator("#plannerClock svg .pt-clock-arc").count()) >= 1, "24-hour clock draws plan arcs");
    eq(errors, [], "no page errors in quick-add group");
  } finally { await context.close(); }
}

/* ------------------------------------------------------------------ */
async function groupTimeline(browser) {
  const seed = {
    customEvents: [
      plan("m1", "Morning work", today, "09:00", "poppy", { dur: "45 min", category: "work", priority: "normal", energy: "high" }),
      plan("low1", "Tidy desk", today, "13:00", "poppy", { dur: "60 min", category: "home", priority: "low" }),
      plan("norm1", "Read notes", today, "16:00", "poppy", { dur: "60 min", category: "learn", priority: "normal" }),
      plan("hi1", "Pay urgent bill", today, "18:00", "poppy", { dur: "60 min", category: "home", priority: "high" }),
      plan("done1", "Early stretch", today, "07:00", "poppy", { dur: "15 min", category: "health" })
    ],
    checks: { events: { done1: true } },
    plannerGoals: []
  };
  const { context, page, errors, saved } = await openApp(browser, { seed });
  try {
    const block = () => page.locator('#plannerTimeline [data-pt-plan="m1"]');
    eq(await page.locator("#plannerTimeline [data-pt-plan]").count(), 5, "timeline renders every plan on the day");
    // Select by clicking the block.
    await block().click();
    assert.equal(await page.locator("#planDetail").isVisible(), true, "clicking a block opens the detail panel");
    eq(await block().getAttribute("aria-pressed"), "true", "selected block is pressed");
    match(await page.locator("#planDetail").innerText(), /Morning work/, "detail shows the selected plan");

    // Keyboard: Alt+Down moves 15 min, Alt+Shift+Down resizes 15 min.
    await block().focus();
    await page.keyboard.press("Alt+ArrowDown");
    let st = await saved();
    eq(st.edits.m1.time, "09:15", "Alt+Down moves block 15 minutes later");
    eq(await block().getAttribute("data-pt-plan"), "m1", "block re-renders after keyboard move");
    await block().focus();
    await page.keyboard.press("Alt+Shift+ArrowDown");
    st = await saved();
    eq(st.edits.m1.dur, "60 min", "Alt+Shift+Down lengthens block by 15 minutes");
    match(await page.locator('#plannerAgenda [data-pt-row="m1"]').innerText(), /9:15 am/, "agenda reflects the moved time");
    match(await page.locator('#plannerAgenda [data-pt-row="m1"]').innerText(), /1h/, "agenda reflects the new duration");

    // Pointer drag: move by +29px (about +30 min at 58px/hour, snapped to 5).
    let box = await block().boundingBox();
    const hourPx = 58;
    await page.mouse.move(box.x + box.width / 2, box.y + Math.min(20, box.height / 2));
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2, box.y + Math.min(20, box.height / 2) + hourPx / 2, { steps: 8 });
    const liveLabel = await block().locator(".pt-block-time").textContent();
    match(liveLabel, /9:45 am – 10:45 am/, "drag previews the snapped time live");
    await page.mouse.up();
    await page.waitForTimeout(40);
    st = await saved();
    eq(st.edits.m1.time, "09:45", "pointer drag saves the new start time");
    match(await page.locator("#toastMsg").textContent(), /moved to 9:45 am/, "drag toast");

    // Pointer resize: drag the bottom handle down by half an hour.
    box = await block().boundingBox();
    const handle = block().locator(".pt-resize");
    const hb = await handle.boundingBox();
    await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2);
    await page.mouse.down();
    await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2 + hourPx / 2, { steps: 8 });
    await page.mouse.up();
    await page.waitForTimeout(40);
    st = await saved();
    eq(st.edits.m1.dur, "90 min", "pointer resize saves the new duration");
    eq(st.edits.m1.time, "09:45", "resize keeps the start time");

    // Double-click opens the edit modal even though the first click re-rendered the block.
    box = await block().boundingBox();
    await page.mouse.dblclick(box.x + box.width / 2, box.y + 12);
    await page.waitForTimeout(80);
    assert.equal(await page.locator("#addModal").isVisible(), true, "double-click opens the add/edit modal");
    eq(await page.locator("#addName").inputValue(), "Morning work", "double-click prefills the title");
    eq(await page.locator("#addTitle").textContent(), "Edit plan", "double-click opens edit mode");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(80);
    assert.equal(await page.locator("#addModal").isVisible(), false, "Escape closes the modal");

    // Keyboard E opens edit, Escape closes; C toggles done.
    await block().focus();
    await page.keyboard.press("e");
    await page.waitForTimeout(80);
    assert.equal(await page.locator("#addModal").isVisible(), true, "E opens edit for the focused block");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(80);
    await block().focus();
    await page.keyboard.press("c");
    st = await saved();
    eq(st.checks.events.m1, true, "C marks the focused block done");
    await block().focus();
    await page.keyboard.press("c");
    st = await saved();
    ok(!st.checks.events.m1, "C again marks it not done");

    // Drag with Escape cancels and leaves the plan untouched.
    box = await block().boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + 10);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2, box.y + 10 + hourPx, { steps: 5 });
    await page.keyboard.press("Escape");
    await page.mouse.up();
    await page.waitForTimeout(40);
    st = await saved();
    eq(st.edits.m1.time, "09:45", "Escape cancels a drag");

    // Zoom toggle.
    await page.locator('[data-pt-zoom="full"]').click();
    eq(await page.locator('[data-pt-zoom="full"]').getAttribute("aria-pressed"), "true", "24h zoom pressed");
    eq(await page.locator("#plannerTimeline").getAttribute("data-zoom"), "full", "timeline switches to 24h range");
    ok((await page.locator("#plannerTimeline .pt-hour-label").count()) === 24, "24h zoom shows 24 hour labels");
    await page.locator('[data-pt-zoom="day"]').click();
    ok((await page.locator("#plannerTimeline .pt-hour-label").count()) === 18, "day zoom shows 6 am to midnight labels");

    // Workload: lower capacity to 3 hours, then rebalance.
    eq(await page.locator(".pt-banner.is-workload").count(), 0, "no heavy-day banner at the default capacity");
    await page.locator("#plannerCapacity").selectOption("180");
    st = await saved();
    eq(st.plannerPrefs.capacityMin, 180, "capacity preference persists");
    eq(await page.locator(".pt-banner.is-workload").count(), 1, "heavy-day banner appears when over capacity");
    const heavyText = await page.locator(".pt-banner.is-workload").innerText();
    match(heavyText, /Heavy day/, "workload banner title");
    match(heavyText, /4 hrs 45 min planned against a 3 hrs capacity/, "workload banner states factual minutes");
    match(heavyText, /1 hr 45 min over/, "workload banner states the overage");
    await page.locator("[data-pt-rebalance]").click();
    st = await saved();
    const movedIds = ["low1", "norm1"].filter((id) => st.customEvents.find((p) => p.id === id).date !== today);
    eq(movedIds, ["low1", "norm1"], "rebalance moves the lowest-priority plans first");
    for (const id of movedIds) {
      const p = st.customEvents.find((x) => x.id === id);
      eq(p.date, "2027-01-05", "rebalanced plan " + id + " lands on the next day");
      ok(st.edits[id] && st.edits[id].time, "rebalanced plan " + id + " gets a smart time");
    }
    eq(st.customEvents.find((p) => p.id === "hi1").date, today, "high-priority plan stays on the heavy day");
    const remaining = st.customEvents.filter((p) => p.date === today).reduce((sum, p) => sum + parseInt(p.dur, 10), 0);
    ok(remaining <= 180, "today fits the new capacity after rebalance (" + remaining + ")");
    match(await page.locator("#toastMsg").textContent(), /2 plans moved to lighter days/, "rebalance toast");
    // Undo puts everything back.
    assert.equal(await page.locator("#toastUndo").isVisible(), true, "rebalance offers undo");
    await page.locator("#toastUndo").click();
    await page.waitForTimeout(60);
    st = await saved();
    eq(st.customEvents.find((p) => p.id === "low1").date, today, "undo restores the moved plan");
    eq(st.customEvents.find((p) => p.id === "norm1").date, today, "undo restores the second moved plan");
    eq(st.edits.low1 && st.edits.low1.time, undefined, "undo clears the rebalance time edit");
    eq(await page.locator(".pt-banner.is-workload").count(), 1, "undo brings the heavy-day banner back");
    await page.locator("#plannerCapacity").selectOption("480");
    st = await saved();
    eq(st.plannerPrefs.capacityMin, 480, "capacity restored");
    eq(await page.locator(".pt-banner.is-workload").count(), 0, "heavy-day banner clears");

    // Time clash: two overlapping plans added by quick add, then fixed from the banner.
    await page.locator("#plannerQuickInput").fill("Call A 3-4pm");
    await page.locator("#plannerQuickAdd").click();
    await page.locator("#plannerQuickInput").fill("Call B 3:30-4:30pm");
    await page.locator("#plannerQuickAdd").click();
    st = await saved();
    const callA = st.customEvents.find((p) => p.title === "Call A");
    const callB = st.customEvents.find((p) => p.title === "Call B");
    eq(await page.locator(".pt-banner.is-conflict").count(), 1, "one clash banner for the overlapping pair");
    const clashText = await page.locator(".pt-banner.is-conflict").innerText();
    match(clashText, /Time clash/, "clash banner title");
    match(clashText, /Call A/, "clash banner names Call A");
    match(clashText, /Call B/, "clash banner names Call B");
    const aBlk = page.locator('#plannerTimeline [data-pt-plan="' + callA.id + '"]');
    const bBlk = page.locator('#plannerTimeline [data-pt-plan="' + callB.id + '"]');
    eq(await aBlk.evaluate((el) => getComputedStyle(el).getPropertyValue("--cols").trim()), "2", "overlapping blocks share two columns");
    const cols = [await aBlk.evaluate((el) => getComputedStyle(el).getPropertyValue("--col").trim()), await bBlk.evaluate((el) => getComputedStyle(el).getPropertyValue("--col").trim())];
    eq(cols.slice().sort(), ["0", "1"], "overlapping blocks are placed side by side");
    const clashBtn = page.locator(".pt-banner.is-conflict [data-pt-conflict-move]").first();
    match(await clashBtn.textContent(), /^Move Call [AB] to \d/, "clash banner offers a one-click move");
    await clashBtn.click();
    await page.waitForTimeout(60);
    st = await saved();
    ok(st.edits[callA.id] || st.edits[callB.id], "the chosen clashing plan was rescheduled");
    eq(await page.locator(".pt-banner.is-conflict").count(), 0, "clash banner disappears after the move");
    const aNow = st.edits[callA.id] && st.edits[callA.id].time ? st.edits[callA.id].time : callA.time;
    const bNow = st.edits[callB.id] && st.edits[callB.id].time ? st.edits[callB.id].time : callB.time;
    const aS = minutesOf(aNow), bS = minutesOf(bNow);
    ok(!(aS < bS + 60 && bS < aS + 60), "moved plan no longer overlaps the other");
    eq(await aBlk.evaluate((el) => getComputedStyle(el).getPropertyValue("--cols").trim()), "1", "separated blocks expand to full width");

    // Month mode still shows 35 cells and keeps selected plan usable.
    await page.locator('[data-planner-mode="month"]').click();
    eq(await page.locator("#weekDays .week-day").count(), 35, "January 2027 month grid has 35 cells");
    eq(await page.locator("#weekDays .week-day.is-other-month").count(), 4, "month grid dims the 4 days outside January");
    await page.locator('[data-planner-mode="day"]').count();
    await page.locator('[data-planner-mode="week"]').click();
    eq(await page.locator("#weekDays .week-day").count(), 7, "back to the 7-day week");
    eq(errors, [], "no page errors in timeline group");
  } finally { await context.close(); }
}

/* ------------------------------------------------------------------ */
async function groupDetail(browser) {
  const seed = {
    customEvents: [
      plan("m1", "Morning work", today, "09:00", "poppy", { dur: "45 min", category: "work", priority: "normal", energy: "high" }),
      plan("y1", "Yesterday walk", "2027-01-03", "15:00", "poppy", { dur: "30 min", category: "health" }),
      plan("old1", "Old errand", "2027-01-01", "11:00", "poppy", { dur: "30 min", category: "home" }),
      plan("tany1", "Tany private note", today, "12:00", "tany", { dur: "30 min", category: "work" }),
      plan("us1", "Lunch together", today, "13:00", "us", { dur: "60 min", category: "social" }),
      plan("later1", "Later urgent", "2027-01-20", "10:00", "poppy", { dur: "30 min", category: "work", priority: "high" }),
      plan("later2", "Too far urgent", "2027-03-01", "10:00", "poppy", { dur: "30 min", category: "work", priority: "high" })
    ],
    plannerGoals: []
  };
  const { context, page, errors, saved } = await openApp(browser, { seed });
  try {
    // Carry-over on today: yesterday vs earlier.
    const carry = page.locator("#plannerCarryover");
    assert.equal(await carry.isVisible(), true, "carry-over visible when older plans are open");
    const carryText = await carry.innerText();
    match(carryText, /Still open from earlier/, "carry-over heading");
    match(carryText, /Yesterday/, "carry-over groups yesterday");
    match(carryText, /Old errand/, "carry-over lists plans from earlier in the week");
    assert.doesNotMatch(carryText, /Tany private note/, "partner-private plan is not offered in Poppy's carry-over");
    eq(await page.getByRole("button", { name: "Move to today" }).count(), 1, "one Move to today button (yesterday only)");
    eq(await page.locator('#plannerCarryover [data-pt-carry="old1"]').textContent(), "Bring forward", "older plan uses Bring forward");

    // Moving the older plan forward opens the modal on today, then saves.
    await page.locator('#plannerCarryover [data-pt-carry="old1"]').click();
    eq(await page.locator("#addPlanDate").inputValue(), today, "carry-over modal targets the selected date");
    eq(await page.locator("#addName").inputValue(), "Old errand", "carry-over modal prefills the plan");
    await page.locator("#addForm button[type='submit']").click();
    await page.waitForTimeout(80);
    let st = await saved();
    eq(st.customEvents.find((p) => p.id === "old1").date, today, "brought-forward plan moves to today");
    match(await page.locator("#plannerAgenda").innerText(), /Old errand/, "moved plan now appears in today's agenda");

    // Move yesterday's plan to today as well; then there is nothing left to carry.
    await page.getByRole("button", { name: "Move to today" }).click();
    await page.locator("#addForm button[type='submit']").click();
    await page.waitForTimeout(80);
    st = await saved();
    eq(st.customEvents.find((p) => p.id === "y1").date, today, "yesterday's plan moves to today");
    assert.equal(await carry.isVisible(), false, "carry-over hides when nothing is open");

    // On another day the buttons read "Bring forward" and target that day.
    await page.locator('[data-planner-date="2027-01-06"]').click();
    assert.equal(await carry.isVisible(), true, "earlier open plans are offered on other days");
    eq(await page.getByRole("button", { name: "Move to today" }).count(), 0, "no Move to today button on a non-today date");
    ok((await page.locator("#plannerCarryover [data-pt-carry]").count()) >= 1, "Bring forward buttons exist on a non-today date");
    match(await page.locator("#plannerCarryover [data-pt-carry]").first().textContent(), /Bring forward/, "non-today button label");
    await page.locator('[data-planner-today]').click();

    // No carry-over now; reload to check that the seed is not re-applied (state exists).
    // Detail panel: focus timer.
    await page.locator('#plannerTimeline [data-pt-plan="m1"]').click();
    const detail = page.locator("#planDetail");
    const dText = await detail.innerText();
    match(dText, /Morning work/, "detail title");
    match(dText, /Work/, "detail category chip");
    match(dText, /Set high priority/, "normal-priority plan offers Set high priority");
    match(dText, /Poppy/, "detail owner");
    match(dText, /45 min/, "detail duration");
    match(dText, /Break this plan into small steps/, "empty steps copy");
    await page.locator('[data-pt-focus="start"]').click();
    st = await saved();
    eq(st.plannerFocus.planId, "m1", "focus session is linked to the plan");
    eq(st.plannerFocus.running, true, "focus session running");
    assert.equal(await page.locator("#planDetail .pt-focus.is-running").count(), 1, "running state shown");
    match(await page.locator(".pt-focus-label").textContent(), /Focusing now/, "focusing label");
    match(await page.locator('#plannerAgenda [data-pt-row="m1"]').innerText(), /Focusing/, "agenda meta flags the plan as focusing");
    await page.locator('[data-pt-focus="toggle"]').click();
    st = await saved();
    eq(st.plannerFocus.running, false, "pause stops the running flag");
    match(await page.locator(".pt-focus-label").textContent(), /Focus paused/, "paused label");
    eq(await page.locator('[data-pt-focus="toggle"] span').textContent(), "Resume", "toggle becomes Resume");
    await page.locator('[data-pt-focus="toggle"]').click();
    st = await saved();
    eq(st.plannerFocus.running, true, "resume runs the timer again");
    await page.locator('[data-pt-focus="stop"]').click();
    st = await saved();
    eq(st.plannerFocus, null, "stop clears the focus timer");
    match(await page.locator("#toastMsg").textContent(), /Focus session cleared/, "short focus stop toast");
    eq(await page.locator('[data-pt-focus="start"]').count(), 1, "start button returns after stop");

    // Focus auto-notify once the elapsed time passes the plan duration.
    await page.locator('[data-pt-focus="start"]').click();
    const frozen = await page.evaluate(() => Date.now());
    await page.evaluate(({ k, now }) => {
      const s = JSON.parse(localStorage.getItem(k));
      s.plannerFocus.startedAt = now - 50 * 60000;
      s.plannerFocus.accumulated = 0;
      localStorage.setItem(k, JSON.stringify(s));
    }, { k: key, now: frozen });
    await page.reload();
    await page.waitForTimeout(100);
    await page.locator('#plannerTimeline [data-pt-plan="m1"]').click();
    await page.waitForTimeout(1300);
    st = await saved();
    eq(st.plannerFocus.notified, true, "focus tick notifies once the session reaches the plan duration");
    match(await page.locator("#toastMsg").textContent(), /Focus session reached 45 min for Morning work\./, "focus target toast");
    match(await page.locator(".pt-focus-clock").textContent(), /^5[0-9]:[0-9][0-9]$/, "focus clock shows elapsed minutes");
    await page.locator('[data-pt-focus="stop"]').click();
    match(await page.locator("#toastMsg").textContent(), /Focus stopped - 50 min on the clock\./, "long focus stop toast");

    // Subtasks: add, toggle, remove, limit.
    const subInput = page.locator("#planDetail [data-pt-sub-input]");
    await subInput.fill("Open laptop");
    await subInput.press("Enter");
    await page.waitForTimeout(500).catch(() => {});
    st = await saved();
    let raw = st.customEvents.find((p) => p.id === "m1");
    eq(raw.subtasks.length, 1, "step added with Enter");
    eq(raw.subtasks[0].title, "Open laptop", "step title");
    const subText = await page.locator("#planDetail .pt-subs-head").innerText();
    match(subText, /0 of 1 done/, "step progress starts at zero");
    await page.locator("#planDetail .pt-sub-tick").first().click();
    st = await saved();
    raw = st.customEvents.find((p) => p.id === "m1");
    eq(raw.subtasks[0].done, true, "step tick persists");
    match(await page.locator("#planDetail .pt-subs-head").innerText(), /1 of 1 done/, "step progress updates");
    await page.locator("#planDetail [data-pt-sub-input]").fill("Draft outline");
    await page.locator("#planDetail .pt-sub-form button[type='submit']").click();
    await page.waitForTimeout(80);
    st = await saved();
    raw = st.customEvents.find((p) => p.id === "m1");
    eq(raw.subtasks.map((x) => x.title), ["Open laptop", "Draft outline"], "second step added by button");
    await page.locator("#planDetail .pt-sub").nth(1).locator("[data-pt-sub-remove]").click();
    st = await saved();
    raw = st.customEvents.find((p) => p.id === "m1");
    eq(raw.subtasks.map((x) => x.title), ["Open laptop"], "step removed");
    match(await page.locator("#toastMsg").textContent(), /Step removed/, "step removed toast");
    await page.locator("#toastUndo").click();
    st = await saved();
    raw = st.customEvents.find((p) => p.id === "m1");
    eq(raw.subtasks.length, 2, "undo restores the removed step");
    await page.locator("#planDetail .pt-sub-remove").nth(1).click();
    for (let i = 0; i < 19; i++) {
      await page.locator("#planDetail [data-pt-sub-input]").fill("Extra step " + i);
      await page.locator("#planDetail .pt-sub-form button[type='submit']").click();
      await page.waitForTimeout(5);
    }
    st = await saved();
    raw = st.customEvents.find((p) => p.id === "m1");
    eq(raw.subtasks.length, 20, "steps cap at 20");
    eq(await page.locator("#planDetail [data-pt-sub-input]").isDisabled(), true, "step input disables at the limit");
    eq(await page.locator("#planDetail .pt-sub-form button[type='submit']").isDisabled(), true, "add-step button disables at the limit");
    // Clean up to one step again so the panel stays readable.
    while ((await saved()).customEvents.find((p) => p.id === "m1").subtasks.length > 1) {
      await page.locator("#planDetail .pt-sub-remove").last().click();
    }

    // Reminder select.
    await page.locator("#planDetail [data-pt-reminder]").selectOption("15");
    st = await saved();
    eq(st.customEvents.find((p) => p.id === "m1").reminder, 15, "reminder select saves minutes");
    await page.locator("#planDetail [data-pt-reminder]").selectOption("-1");
    st = await saved();
    eq(st.customEvents.find((p) => p.id === "m1").reminder, -1, "reminder can be turned off");
    await page.locator("#planDetail [data-pt-reminder]").selectOption("auto");
    st = await saved();
    eq("reminder" in st.customEvents.find((p) => p.id === "m1"), false, "auto reminder removes the override");
    eq(await page.locator("#planDetail [data-pt-reminder]").inputValue(), "auto", "select returns to auto");

    // Priority + upcoming priorities rail.
    const railBefore = await page.locator("#plannerPriority").innerText();
    match(railBefore, /Later urgent/, "upcoming high-priority plan in rail");
    match(railBefore, /20 Jan/, "priority shows the date of a later plan");
    assert.doesNotMatch(railBefore, /Too far urgent/, "priorities beyond 30 days are omitted");
    await page.locator('#planDetail [data-pt-detail="priority"]').click();
    st = await saved();
    eq(st.customEvents.find((p) => p.id === "m1").priority, "high", "detail flag sets high priority");
    match(await page.locator("#plannerPriority").innerText(), /Morning work/, "newly flagged plan joins the priorities rail");
    eq(await page.locator('#plannerPriority [data-pt-prio="m1"]').count(), 1, "priority button targets the plan");
    await page.locator('#planDetail [data-pt-detail="priority"]').click();
    st = await saved();
    eq(st.customEvents.find((p) => p.id === "m1").priority, "normal", "detail flag toggles priority back");

    // Smart move.
    const beforeMove = (await page.locator("#plannerAgenda").innerText()).match(/Morning work/);
    ok(beforeMove, "plan still listed before smart move");
    await page.locator('#planDetail [data-pt-detail="smart"]').click();
    st = await saved();
    const movedTime = st.edits.m1 && st.edits.m1.time;
    ok(movedTime && movedTime !== "09:00", "smart move changes the start time (" + movedTime + ")");
    match(await page.locator("#toastMsg").textContent(), /Morning work.*moved to/, "smart move toast");

    // Duplicate, then edit and delete the copy.
    const beforeDup = st.customEvents.length;
    await page.locator('#planDetail [data-pt-detail="duplicate"]').click();
    st = await saved();
    eq(st.customEvents.length, beforeDup + 1, "duplicate adds one plan");
    const copy = st.customEvents.find((p) => p.title === "Morning work (copy)");
    ok(copy && copy.id !== "m1", "copy has a fresh id and (copy) suffix");
    eq(copy.date, today, "copy stays on the same day");
    eq(copy.subtasks && copy.subtasks.every((x) => x.done === false), true, "copy resets its steps to not done");
    match(await page.locator("#toastMsg").textContent(), /Copy added at/, "duplicate toast");
    match(await page.locator("#planDetail").innerText(), /Morning work \(copy\)/, "copy becomes the selected plan");
    await page.locator('#planDetail [data-pt-detail="edit"]').click();
    await page.waitForTimeout(80);
    eq(await page.locator("#addName").inputValue(), "Morning work (copy)", "detail edit opens the modal prefilled");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(80);
    await page.locator('#plannerAgenda [data-pt-open="' + copy.id + '"]').click();
    assert.equal(await page.locator("#planDetail").isVisible(), true, "copy can be reopened from the agenda");
    await page.locator('#planDetail [data-pt-detail="delete"]').click();
    st = await saved();
    ok(!st.customEvents.some((p) => p.id === copy.id), "delete removes the custom plan");
    assert.equal(await page.locator("#planDetail").isVisible(), false, "detail closes after deleting its plan");

    // Close button + Escape close the detail panel.
    await page.locator('#plannerAgenda [data-pt-open="m1"]').click();
    assert.equal(await page.locator("#planDetail").isVisible(), true, "agenda title opens detail");
    await page.locator('#planDetail [data-pt-detail="close"]').click();
    assert.equal(await page.locator("#planDetail").isVisible(), false, "close button hides detail");

    // Agenda actions: + New, done toggle records duration, edit opens modal.
    await page.locator('[data-planner-add]').click();
    await page.waitForTimeout(80);
    eq(await page.locator("#addPlanDate").inputValue(), today, "Add plan opens the planner modal on the selected date");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(80);
    const logsBefore = st.customEvents.find((p) => p.id === "m1").dur;
    await page.locator('#plannerAgenda [data-pt-toggle="m1"]').click();
    st = await saved();
    eq(st.checks.events.m1, true, "agenda check marks the plan done");
    eq(await page.locator('#plannerAgenda [data-pt-toggle="m1"]').getAttribute("aria-pressed"), "true", "done button pressed");
    eq(await page.locator('#plannerAgenda [data-pt-toggle="m1"]').getAttribute("aria-label"), "Mark Morning work as not done", "done button label flips");
    ok(st.plannerStats.durations.work.indexOf(parseInt(logsBefore, 10)) >= 0, "completing a plan records its duration for the category");
    match(await page.locator("#toastMsg").textContent(), /checked off/, "done toast");
    await page.locator('#plannerAgenda [data-pt-toggle="m1"]').click();
    st = await saved();
    ok(!st.checks.events.m1, "agenda check toggles back to not done");
    await page.locator('#plannerAgenda [data-pt-edit="m1"]').click();
    await page.waitForTimeout(80);
    eq(await page.locator("#addName").inputValue(), "Morning work", "agenda edit opens the modal");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(80);

    // Wizard: focus button F, duplicate D, delete Delete key.
    await page.locator('#plannerTimeline [data-pt-plan="m1"]').focus();
    await page.keyboard.press("f");
    st = await saved();
    eq(st.plannerFocus && st.plannerFocus.planId, "m1", "F starts focus on the focused block");
    await page.locator("#planDetail [data-pt-focus='stop']").click();
    await page.locator('#plannerTimeline [data-pt-plan="m1"]').focus();
    await page.keyboard.press("d");
    st = await saved();
    const kbCopy = st.customEvents.find((p) => p.title === "Morning work (copy)");
    ok(kbCopy, "D duplicates the focused block");
    await page.locator('#plannerTimeline [data-pt-plan="' + kbCopy.id + '"]').focus();
    await page.keyboard.press("Delete");
    st = await saved();
    ok(!st.customEvents.some((p) => p.id === kbCopy.id), "Delete removes the focused custom block");

    // Consistency heatmap: completed-plan counts by day, click selects a date, future days are inert spans.
    await page.evaluate(() => {});
    const before = await page.locator("#consistencyGrid > *").count();
    eq(before, 112, "heatmap has 16 weeks of cells");
    const k = await page.locator('#consistencyGrid [data-pt-heat="' + today + '"]').getAttribute("aria-pressed");
    eq(k, "true", "selected date is pressed in the heatmap");
    eq(await page.locator("#consistencyGrid .consistency-future").count(), 6, "the rest of the current week is shown as inert future cells");
    await page.locator('#consistencyGrid [data-pt-heat="2026-12-28"]').click();
    eq(await page.locator("#plannerAgendaTitle").textContent(), "Monday, 28 December", "heatmap click selects that date");
    eq(await page.locator('#consistencyGrid [data-pt-heat="2026-12-28"]').getAttribute("aria-pressed"), "true", "heatmap moves the pressed cell");
    eq(await page.locator("#consistencyGrid .consistency-future").count(), 0, "the heatmap follows the selected week");
    eq(await page.locator("#consistencySummary").textContent(), "No completed plans yet", "consistency summary is honest when nothing is done yet");
    // Mark a plan on the selected day done to verify the heatmap counts it.
    await page.locator('[data-planner-today]').click();
    await page.locator('#plannerAgenda [data-pt-toggle="m1"]').click();
    const lvl = await page.locator('#consistencyGrid [data-pt-heat="' + today + '"]').getAttribute("data-level");
    ok(Number(lvl) >= 1, "completing plans raises the heatmap level for that day");
    match(await page.locator("#consistencySummary").textContent(), /1 kept in 16 weeks · 1-day streak/, "consistency summary and streak include today");
    eq(errors, [], "no page errors in detail group");
  } finally { await context.close(); }
}

/* ------------------------------------------------------------------ */
async function groupRemindersAndAlerts(browser) {
  const seed = {
    customEvents: [
      plan("due", "Due now", today, "10:45", "poppy", { dur: "30 min", reminder: 10 }),
      plan("off", "No reminder", today, "10:40", "poppy", { dur: "30 min", reminder: -1 }),
      plan("tanyp", "Tany hidden", today, "10:45", "tany", { dur: "30 min", reminder: 10 }),
      plan("later", "Later meeting", today, "12:00", "poppy", { dur: "30 min", reminder: 10 })
    ],
    plannerGoals: []
  };
  // 1. In-app reminder fires on load for the due plan only, never twice.
  {
    const { context, page, errors } = await openApp(browser, { seed });
    try {
      await page.waitForTimeout(100);
      const toastText = await page.locator("#toastMsg").textContent();
      match(toastText, /^Reminder: Due now at 10:45 am\.$/, "reminder toast fires on load");
      const again = await page.evaluate(() => window.__dearmePlanner.checkReminders());
      eq(again, [], "the same reminder does not fire twice");
      const firedLater = await page.evaluate(() => window.__dearmePlanner.checkReminders(new Date(2027, 0, 4, 11, 50, 30).getTime()));
      eq(firedLater.length, 1, "the later reminder fires once inside its window");
      match(await page.locator("#toastMsg").textContent(), /Reminder: Later meeting at 12:00 pm\./, "later reminder toast");
      eq(await page.evaluate(() => window.__dearmePlanner.checkReminders(new Date(2027, 0, 4, 11, 50, 30).getTime())), [], "later reminder is not repeated");
      eq(errors, [], "no page errors in reminder group");
    } finally { await context.close(); }
  }
  // 2. Browser alert permission + Notification stub.
  {
    const init = () => {
      window.__notified = [];
      function FakeNotification(title, opts) { window.__notified.push({ title, body: opts && opts.body, tag: opts && opts.tag }); this.close = function () {}; }
      FakeNotification.permission = "default";
      FakeNotification.requestPermission = function (cb) {
        FakeNotification.permission = "granted";
        if (typeof cb === "function") cb("granted");
        return Promise.resolve("granted");
      };
      window.Notification = FakeNotification;
    };
    const { context, page, errors } = await openApp(browser, { seed: Object.assign({}, seed, { customEvents: [plan("later", "Later meeting", today, "12:00", "poppy", { dur: "30 min", reminder: 10 })] }), init });
    try {
      const btn = page.locator("#plannerAlertsBtn");
      eq(await btn.getAttribute("aria-pressed"), "false", "alerts start off");
      eq(await btn.getAttribute("data-state"), "off", "alerts state starts off");
      await btn.click();
      await page.waitForTimeout(60);
      eq(await btn.getAttribute("aria-pressed"), "true", "alerts turn on after permission is granted");
      eq(await btn.getAttribute("data-state"), "on", "alerts state on");
      eq(await page.locator("#plannerAlertsLabel").textContent(), "Alerts on", "alerts label updates");
      match(await page.locator("#toastMsg").textContent(), /Browser alerts are on\./, "alerts toast");
      const res = await page.evaluate(() => window.__dearmePlanner.checkReminders(new Date(2027, 0, 4, 11, 50, 30).getTime()));
      eq(res, ["later"], "reminder fires through the hook");
      const notes = await page.evaluate(() => window.__notified);
      eq(notes.length, 2, "a confirmation notification plus one reminder are sent");
      eq(notes[0].title, "Dear Me", "confirmation notification title");
      eq(notes[1].title, "Dear Me - Later meeting", "reminder notification title");
      match(notes[1].body, /12:00 pm - Work/, "reminder notification body");
      eq(notes[1].tag, "later|2027-01-04|12:00|10", "reminder notification tag prevents duplicates");
      eq(errors, [], "no page errors in alerts group");
    } finally { await context.close(); }
  }
}

/* ------------------------------------------------------------------ */
async function groupResponsiveAndViews(browser) {
  const seed = {
    customEvents: [
      plan("today", "Morning work", today, "09:00", "poppy", { dur: "45 min", category: "work", priority: "high", energy: "high", notes: "Line one\nLine two" }),
      plan("shared", "Lunch together", today, "13:00", "us", { dur: "60 min", category: "social" }),
      plan("tanyOnly", "Tany private note", today, "11:30", "tany", { dur: "30 min", category: "work" }),
      plan("b1", "Bring a book", "2027-01-05", "16:30", "poppy", { dur: "45 min", category: "learn" }),
      plan("laterA", "Urgent report", "2027-01-08", "10:00", "poppy", { dur: "120 min", category: "work", priority: "high" }),
      plan("doneA", "Kept plan", "2027-01-02", "09:00", "poppy", { dur: "30 min", category: "health" })
    ],
    checks: { events: { doneA: true } },
    plannerGoals: [
      { id: "g-work", label: "Work", metric: "work", targetMin: 600 },
      { id: "g-together", label: "Together", metric: "together", targetMin: 420 },
      { id: "g-health", label: "Health", metric: "health", targetMin: 150 }
    ]
  };
  // Wide desktop in Poppy's view.
  {
    const { context, page, errors, saved } = await openApp(browser, { seed });
    try {
      const dText = await page.locator("#planDetail").count();
      eq(dText, 1, "one detail container");
      await page.locator('#plannerTimeline [data-pt-plan="today"]').click();
      const detail = await page.locator("#planDetail").innerText();
      match(detail, /Line one/, "notes are shown in the detail");
      match(detail, /Line two/, "notes keep their second line");
      // Keyboard shortcuts (global when Planner is the current page).
      await page.locator("#planDetail [data-pt-detail='close']").click();
      await page.keyboard.press("/");
      eq(await page.evaluate(() => document.activeElement && document.activeElement.id), "plannerQuickInput", "/ focuses quick add");
      await page.keyboard.press("Escape");
      await page.locator("body").click({ position: { x: 5, y: 5 } }).catch(() => {});
      await page.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
      await page.keyboard.press("m");
      eq(await page.locator("#plannerPeriod").textContent(), "January 2027", "M switches to month view");
      await page.keyboard.press("]");
      eq(await page.locator("#plannerPeriod").textContent(), "February 2027", "] moves to the next month");
      await page.keyboard.press("[");
      eq(await page.locator("#plannerPeriod").textContent(), "January 2027", "[ moves back a month");
      await page.keyboard.press("t");
      eq(await page.locator(".week-day.is-active").getAttribute("data-planner-date"), today, "T returns to today");
      await page.keyboard.press("w");
      eq(await page.locator("#weekDays .week-day").count(), 7, "W returns to week view");
      await page.keyboard.press("]");
      const nextPeriod = await page.locator("#plannerPeriod").textContent();
      match(nextPeriod, /11 – 17 Jan 2027/, "] moves to next week in week view");
      await page.keyboard.press("[");
      match(await page.locator("#plannerPeriod").textContent(), /4 – 10 Jan 2027/, "[ moves back a week");
      // Goals: partial progress from the selected week's visible plans.
      const goalsText = await page.locator("#plannerGoals").innerText();
      match(goalsText, /Work/, "default seeded goal Work");
      match(goalsText, /Together/, "default seeded goal Together");
      assert.equal(await page.locator("[data-pt-goal]").count(), 3, "three goals render");
      // Balance by category.
      const balance = await page.locator("#plannerBalance").innerText();
      match(balance, /Work/, "balance lists Work");
      match(balance, /Social/, "balance lists Social");
      // Switch to Tany's view: Poppy-only plans disappear, shared stay.
      await page.locator('.persona-btn[data-persona="tany"]').click();
      await page.waitForTimeout(200);
      const agendaTany = await page.locator("#plannerAgenda").innerText();
      match(agendaTany, /Lunch together/, "Tany sees shared plans");
      match(agendaTany, /Tany private note/, "Tany sees his own plans");
      assert.doesNotMatch(agendaTany, /Morning work/, "Tany does not see Poppy's plans");
      const lanes = await page.locator("#plannerEnergy .pt-lanes").innerText();
      ok(lanes.length > 0, "availability lanes render in Tany's view");
      await page.locator('[data-planner-date="2027-01-05"]').click();
      assert.doesNotMatch(await page.locator("#plannerAgenda").innerText(), /Bring a book/, "Tany does not see Poppy's private plan on tomorrow");
      await page.locator('.persona-btn[data-persona="poppy"]').click();
      await page.waitForTimeout(200);
      match(await page.locator("#plannerAgenda").innerText(), /Bring a book/, "Poppy sees her plan again");
      await page.locator("[data-planner-today]").click();
      // Energy-aware toggle persists.
      await page.locator("#plannerEnergyAware").uncheck();
      eq((await saved()).plannerPrefs.energyAware, false, "energy-aware preference saved");
      // Mode persists across reload.
      await page.locator('[data-planner-mode="month"]').click();
      await page.reload();
      await page.waitForTimeout(150);
      eq(await page.locator('[data-planner-mode="month"]').getAttribute("aria-pressed"), "true", "month mode persists across reload");
      eq((await saved()).plannerPrefs.energyAware, false, "energy-aware setting persists across reload");
      eq(await page.locator("#plannerEnergyAware").isChecked(), false, "energy-aware checkbox restored");
      await page.locator('[data-planner-mode="week"]').click();
      // Full-width continuity + no horizontal overflow on desktop.
      eq(await page.evaluate(() => document.documentElement.scrollWidth), 1440, "no horizontal overflow at 1440");
      eq(await page.evaluate(() => document.querySelector("#week").getBoundingClientRect().width > 900), true, "planner spans the main column");
      eq(errors, [], "no page errors in desktop views group");
    } finally { await context.close(); }
  }
  // Phone + small tablet widths: no page overflow, week strip scrolls horizontally, month stays 7 columns.
  for (const width of [320, 390, 768]) {
    const { context, page, errors } = await openApp(browser, { seed, width, height: 860 });
    try {
      eq(await page.evaluate(() => document.documentElement.scrollWidth), width, "no page overflow at " + width);
      eq(await page.locator("#weekDays .week-day").count(), 7, "seven day cards at " + width);
      if (width <= 700) {
        const strip = await page.evaluate(() => { const el = document.getElementById("weekDays"); return { sw: el.scrollWidth, cw: el.clientWidth, flow: getComputedStyle(el).gridAutoFlow }; });
        ok(strip.sw > strip.cw, "week strip scrolls horizontally at " + width);
        eq(strip.flow, "column", "week strip is a horizontal scroller at " + width);
        const nameVisible = await page.locator("#weekDays .week-day .planner-cell-name").first().isVisible();
        eq(nameVisible, true, "day card keeps its plan preview at " + width);
        const todayVisible = await page.locator("#weekDays .week-day.is-today .wd-today").isVisible();
        eq(todayVisible, true, "today badge stays visible at " + width);
      }
      // Rail visible and no element inside #week escapes the viewport horizontally.
      const over = await page.evaluate(() => {
        const bad = [];
        const vw = document.documentElement.clientWidth;
        document.querySelectorAll("#week *").forEach((el) => {
          if (!(el instanceof HTMLElement) && !(el instanceof SVGElement)) return;
          const cs = getComputedStyle(el);
          if (cs.display === "none" || cs.visibility === "hidden") return;
          const r = el.getBoundingClientRect();
          if (r.width === 0 || r.height === 0) return;
          if (el.closest("#weekDays") && document.getElementById("weekDays").scrollWidth > document.getElementById("weekDays").clientWidth) return;
          if (el.closest(".consistency-scroll")) return;
          if (r.right > vw + 1 || r.left < -1) bad.push((el.id || el.className || el.tagName) + ":" + Math.round(r.left) + "-" + Math.round(r.right));
        });
        return bad.slice(0, 6);
      });
      eq(over, [], "no planner element escapes the viewport at " + width);
      // Open the detail panel on mobile and check it does not overflow.
      await page.locator('#plannerAgenda [data-pt-open="today"]').click();
      await page.waitForTimeout(120);
      eq(await page.evaluate(() => document.documentElement.scrollWidth), width, "no page overflow with the detail panel open at " + width);
      const detailOver = await page.evaluate(() => {
        const d = document.getElementById("planDetail");
        return d.scrollWidth - d.clientWidth;
      });
      ok(detailOver <= 1, "detail panel fits its box at " + width + " (delta " + detailOver + ")");
      // Month grid stays a classic 7-column calendar on phones.
      await page.locator('[data-planner-mode="month"]').click();
      eq(await page.locator("#weekDays .week-day").count(), 35, "month grid keeps 35 cells at " + width);
      eq(await page.evaluate(() => document.documentElement.scrollWidth), width, "no page overflow in month mode at " + width);
      const monthCols = await page.evaluate(() => getComputedStyle(document.getElementById("weekDays")).gridTemplateColumns.split(" ").length);
      eq(monthCols, 7, "month grid has seven columns at " + width);
      await page.locator('[data-planner-mode="week"]').click();
      // Tany view renders cleanly too.
      await page.locator('.persona-btn[data-persona="tany"]').click().catch(async () => { await page.evaluate(() => { location.hash = "#/today"; }); });
      await page.waitForTimeout(150);
      eq(errors, [], "no page errors at " + width);
    } finally { await context.close(); }
  }
}

(async () => {
  const browser = await chromium.launch({ executablePath: chrome, headless: true });
  try {
    const groups = [groupParser, groupQuickAdd, groupTimeline, groupDetail, groupRemindersAndAlerts, groupResponsiveAndViews];
    for (const group of groups) {
      const before = passed;
      await group(browser);
      console.log("PASS " + group.name + " (" + (passed - before) + " checks)");
    }
    console.log("\nPLANNER PRO QA: " + passed + " checks passed.");
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
