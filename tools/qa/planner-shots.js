/* Planner Pro visual snapshots + overflow report.
 * Seeds a realistic week (shared, Poppy and Tany plans, a clash, steps, notes,
 * goals and focus history), then captures desktop, month, tablet and phone views
 * into screenshots/planner-*.png and prints a compact overflow table.
 *   node tools/qa/planner-shots.js
 */
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { chromium } = require("playwright-core");

const ROOT = path.resolve(__dirname, "..", "..");
const url = pathToFileURL(path.join(ROOT, "index.html")).href;
const OUT = path.join(ROOT, "screenshots");
const key = "dearme-2027-v1";
const chrome = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const TODAY = "2027-01-04"; // Monday

const plan = (id, title, date, time, dur, owner, extra) => Object.assign({ id, title, date, time, dur, owner, custom: true }, extra || {});
const SEED = {
  schema: 2,
  plannerDate: TODAY,
  views: { poppy: "poppy" },
  customEvents: [
    plan("p-run", "Morning run", TODAY, "06:45", "45 min", "poppy", { category: "health", priority: "normal", energy: "medium" }),
    plan("p-deep", "Deep work: planner launch", TODAY, "09:00", "120 min", "poppy", {
      category: "work", priority: "high", energy: "high", reminder: 10,
      notes: "Finish the timeline, then send the preview to Tany before lunch.",
      subtasks: [
        { id: "s1", title: "Draft the layout", done: true },
        { id: "s2", title: "Polish drag and resize", done: true },
        { id: "s3", title: "Write release notes", done: false }
      ]
    }),
    plan("p-standup", "Team stand-up", TODAY, "11:00", "30 min", "poppy", { category: "work", priority: "normal", energy: "medium" }),
    plan("us-lunch", "Lunch together", TODAY, "13:00", "60 min", "us", { category: "social", priority: "normal", energy: "medium" }),
    plan("us-walk", "Evening walk", TODAY, "18:30", "45 min", "us", { category: "health", priority: "normal", energy: "low" }),
    plan("p-call", "Call the bank", TODAY, "15:00", "30 min", "poppy", { category: "home", priority: "low", energy: "low" }),
    plan("t-gym", "Gym session", TODAY, "07:00", "60 min", "tany", { category: "health", priority: "normal", energy: "high" }),
    plan("t-review", "Code review", TODAY, "10:00", "90 min", "tany", { category: "work", priority: "high", energy: "high" }),
    plan("t-cook", "Cook dinner", TODAY, "19:00", "45 min", "tany", { category: "home", priority: "normal", energy: "low" }),
    plan("p-tue", "Read two chapters", "2027-01-05", "20:00", "45 min", "poppy", { category: "learn", priority: "low" }),
    plan("p-wed", "Dentist", "2027-01-06", "09:30", "45 min", "poppy", { category: "health", priority: "high" }),
    plan("us-fri", "Dinner with Tany's parents", "2027-01-08", "19:00", "120 min", "us", { category: "social", priority: "normal" }),
    plan("p-sat", "Weekly reset", "2027-01-09", "10:00", "90 min", "poppy", { category: "home", priority: "normal" }),
    plan("p-sun", "Meal prep", "2027-01-10", "16:00", "60 min", "poppy", { category: "home", priority: "low" }),
    plan("p-old", "Return library books", "2027-01-02", "11:00", "20 min", "poppy", { category: "home", priority: "low" }),
    plan("p-done", "Stretch", "2027-01-03", "08:00", "20 min", "poppy", { category: "health", priority: "normal" })
  ],
  checks: { events: { "p-done": true }, rituals: {} },
  rituals: {
    poppy: [
      { id: "p-stretch", title: "Sunrise stretch", icon: "i-sun" },
      { id: "p-water", title: "Big glass of water", icon: "i-drop" },
      { id: "p-read", title: "Ten pages", icon: "i-book" }
    ],
    tany: [
      { id: "t-walk", title: "Morning walk", icon: "i-leaf" },
      { id: "t-stretch", title: "Desk stretches", icon: "i-sun" }
    ]
  },
  plannerStats: { durations: { work: [90, 120, 105, 60], health: [45, 40, 30], home: [30, 45], social: [60, 90], learn: [40], rest: [30], personal: [25] } },
  plannerGoals: [
    { id: "goal-work", label: "Work", metric: "work", targetMin: 600 },
    { id: "goal-health", label: "Health", metric: "health", targetMin: 240 },
    { id: "goal-together", label: "Together", metric: "together", targetMin: 420 }
  ],
  plannerFocus: { planId: "p-deep", accumulated: 12 * 60000 + 34000, startedAt: 0, running: false, notified: false }
};

async function open(browser, { width, height, view, mode, focus, at }) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("pageerror", (e) => errors.push("PAGEERROR " + e.message));
  await page.clock.setFixedTime(at || new Date(2027, 0, 4, 10, 40, 0));
  await page.addInitScript(({ k, seed, v, m }) => {
    const st = JSON.parse(JSON.stringify(seed));
    st.view = v;
    if (m) st.plannerMode = m;
    localStorage.setItem(k, JSON.stringify(st));
  }, { k: key, seed: SEED, v: view, m: mode || null });
  await page.goto(url + "?view=" + view + "#/planner", { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(1400);
  if (focus) {
    await page.locator('#plannerAgenda [data-pt-open="' + focus + '"]').click();
    await page.waitForTimeout(260);
  }
  // Full-page shots look cleaner from the top (the sticky sidebar would
  // otherwise be painted at the scrolled offset).
  await page.evaluate(() => { window.scrollTo(0, 0); const a = document.activeElement; if (a && a.blur) a.blur(); });
  await page.waitForTimeout(160);
  return { ctx, page, errors };
}

async function metrics(page) {
  return page.evaluate(() => {
    const de = document.documentElement;
    const bad = [];
    const vw = de.clientWidth;
    document.querySelectorAll("#week *").forEach((el) => {
      const cs = getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden") return;
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      if (el.closest("#weekDays") && el.closest("#weekDays").scrollWidth > el.closest("#weekDays").clientWidth) return;
      if (el.closest(".consistency-scroll")) return;
      if (el.closest("details:not([open])")) return;
      if (r.right > vw + 1 || r.left < -1) bad.push((el.id || el.className || el.tagName) + ":" + Math.round(r.left) + "-" + Math.round(r.right));
    });
    const t = document.querySelector("#plannerTimeline");
    const blocks = [...document.querySelectorAll("#plannerTimeline [data-pt-plan]")].map((b) => {
      const r = b.getBoundingClientRect();
      return { id: b.dataset.ptPlan, w: Math.round(r.width), h: Math.round(r.height), overX: b.scrollWidth - b.clientWidth, overY: b.scrollHeight - b.clientHeight };
    });
    return {
      page: document.body.dataset.page, scrollW: de.scrollWidth, innerW: vw, docH: de.scrollHeight,
      weekH: Math.round((document.querySelector("#week .planner-weekdays:not([hidden])") || {}).getBoundingClientRect ? 0 : 0),
      dayH: Math.round((document.querySelector("#weekDays .week-day") || {}).getBoundingClientRect ? document.querySelector("#weekDays .week-day").getBoundingClientRect().height : 0),
      timeline: t ? { h: Math.round(t.getBoundingClientRect().height), w: Math.round(t.getBoundingClientRect().width) } : null,
      blocks, overflow: bad.slice(0, 8), detailVisible: !document.getElementById("planDetail").hidden
    };
  });
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ executablePath: chrome, headless: true });
  const rows = [];
  try {
    const shots = [
      { file: "planner-poppy-1440.png", width: 1440, height: 1024, view: "poppy", focus: "p-deep" },
      { file: "planner-poppy-1440-month.png", width: 1440, height: 1024, view: "poppy", mode: "month" },
      { file: "planner-tany-1024.png", width: 1024, height: 900, view: "tany", focus: "t-review" },
      { file: "planner-poppy-768.png", width: 768, height: 1024, view: "poppy", focus: "p-deep" },
      { file: "planner-poppy-390.png", width: 390, height: 844, view: "poppy", focus: "p-deep" },
      { file: "planner-poppy-390-month.png", width: 390, height: 844, view: "poppy", mode: "month" },
      { file: "planner-poppy-320.png", width: 320, height: 720, view: "poppy", focus: "p-deep" }
    ];
    for (const s of shots) {
      const { ctx, page, errors } = await open(browser, s);
      const m = await metrics(page);
      await page.screenshot({ path: path.join(OUT, s.file), fullPage: true });
      rows.push({ file: s.file, ...m, errors });
      await ctx.close();
    }
    for (const r of rows) {
      console.log(r.file.padEnd(30), r.page, "scrollW", r.scrollW + "/" + r.innerW, "docH", r.docH, "dayH", r.dayH, "blocks", r.blocks.length, "detail", r.detailVisible, "overflow", JSON.stringify(r.overflow), r.errors.length ? "ERRORS " + r.errors.join(" | ") : "no console errors");
    }
    const bad = rows.filter((r) => r.scrollW > r.innerW + 1 || r.overflow.length || r.errors.length || r.blocks.some((b) => b.overX > 1 || b.overY > 1));
    console.log(bad.length ? "PLANNER SHOTS: " + bad.length + " view(s) need attention" : "PLANNER SHOTS: " + rows.length + " views clean");
    if (bad.length) process.exitCode = 1;
  } finally {
    await browser.close();
  }
})().catch((error) => { console.error(error); process.exitCode = 1; });
