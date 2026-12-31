/* Layout QA for Dear Me. 2027 with routed pages.
 *   node layout-qa.js            -> screenshots/layout-qa/  (390x844, 768x1024, 1366x768, 1440x900, 1920x1080, 2560x1440)
 *   node layout-qa.js --extra    -> screenshots/extra/      (breakpoint sweep 320..1366 incl. short heights)
 *   node layout-qa.js 390 full-poppy   -> only keys containing the given text
 * Every viewport is loaded for both personas in a fresh (blank) and a populated state. Each of the
 * five routed pages (Today, Planner, Everyday care, Money, Little notes) is opened in turn, measured
 * for overflow / overlaps / order / grid geometry / full width, and the key pages are saved as
 * full-page screenshots (`<key>--<page>.png`).
 */
const path = require("path");
const fs = require("fs");
const ROOT = path.resolve(__dirname, "..", "..");
const { chromium } = require("playwright-core");
const URL = "file:///" + ROOT.replace(/\\/g, "/") + "/index.html";
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";

const EXTRA = process.argv.includes("--extra");
const SIZES = EXTRA ? [
  { w: 320, h: 700 },
  { w: 430, h: 932 },
  { w: 600, h: 900 },
  { w: 700, h: 900 },
  { w: 800, h: 1000 },
  { w: 900, h: 900 },
  { w: 1024, h: 768 },
  { w: 1024, h: 600 },
  { w: 1180, h: 800 },
  { w: 1180, h: 620 },
  { w: 1280, h: 720 },
  { w: 1366, h: 600 }
] : [
  { w: 390, h: 844 },
  { w: 768, h: 1024 },
  { w: 1366, h: 768 },
  { w: 1440, h: 900 },
  { w: 1920, h: 1080 },
  { w: 2560, h: 1440 }
];
const TAG = EXTRA ? "extra" : "layout-qa";
const OUTDIR = path.join(ROOT, "screenshots", TAG);
fs.mkdirSync(OUTDIR, { recursive: true });
const VIEWS = ["poppy", "tany"];
const STATES = ["blank", "full"];
const PAGES = ["today", "planner", "care", "money", "notes"];

const sampleSave = (view) => ({
  view, day: "sun",
  checks: {
    events: { e1: true, e2: true, e3: true, e4: false, e5: false, e6: false, e7: false, e8: false },
    rituals: {
      poppy: { "p-stretch": true, "p-read": true, "p-water": true, "p-phone": false, "p-gratitude": false },
      tany: { "t-walk": true, "t-deep": true, "t-inbox": true, "t-move": false, "t-sleep": false }
    }
  },
  customEvents: [], edits: {}, bellRead: false, reduceMotion: false
});

const wellnessSeed = {
  poppy: { water: 1500, protein: 60, sleep: 420, move: 20, mood: 4, energy: 3, basics: { vitamins: true, meds: false, daylight: true, stretch: false } },
  tany: { water: 1000, protein: 90, sleep: 480, move: 30, mood: 5, energy: 4, basics: { vitamins: true, meds: true, daylight: true, stretch: false } }
};

async function seed(page, view, stateName) {
  await page.goto("about:blank");
  await page.goto(URL + "?view=" + view, { waitUntil: "load" });
  if (stateName === "blank") {
    await page.evaluate(() => { try { localStorage.removeItem("dearme-2027-v1"); } catch (e) {} });
    await page.goto("about:blank");
    await page.goto(URL + "?view=" + view, { waitUntil: "load" });
  } else {
    // Seed the old sample-day save, let the app migrate it to schema 2, then add a full wellness log.
    await page.evaluate((save) => { try { localStorage.setItem("dearme-2027-v1", JSON.stringify(save)); } catch (e) {} }, sampleSave(view));
    await page.goto("about:blank");
    await page.goto(URL + "?view=" + view, { waitUntil: "load" });
    await page.waitForTimeout(250);
    await page.evaluate((args) => {
      const s = JSON.parse(localStorage.getItem("dearme-2027-v1") || "{}");
      s.wellness = s.wellness || {};
      s.wellness[args.view] = args.well;
      s.view = args.view;
      localStorage.setItem("dearme-2027-v1", JSON.stringify(s));
    }, { view, well: wellnessSeed[view] });
    await page.goto("about:blank");
    await page.goto(URL + "?view=" + view, { waitUntil: "load" });
  }
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(1400);
}

/* Measures the page that is currently open. `pg` is the routed page name. */
function measurePage(pg) {
  const R = (el) => { const r = el.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width, h: r.height }; };
  const round = (n) => Math.round(n * 100) / 100;
  const sel = (s) => document.querySelector(s);
  const rect = (s) => { const el = sel(s); return el ? R(el) : null; };
  const clip = (a, b) => ({ l: Math.max(a.l, b.l), r: Math.min(a.r, b.r), t: Math.max(a.t, b.t), b: Math.min(a.b, b.b) });
  const overlap = (a, b) => { if (!a || !b) return 0; const c = clip(a, b); return Math.max(0, c.r - c.l) * Math.max(0, c.b - c.t); };
  const contentEl = sel(".content");
  const cBox = R(contentEl);
  const ccs = getComputedStyle(contentEl);
  const content = { l: cBox.l + parseFloat(ccs.paddingLeft), r: cBox.r - parseFloat(ccs.paddingRight), t: cBox.t, b: cBox.b, w: 0 };
  content.w = content.r - content.l;
  const de = document.documentElement;
  const nameOf = (el) => (el.id ? "#" + el.id : "." + String(el.className.baseVal != null ? el.className.baseVal : el.className).trim().split(/\s+/).join("."));
  const visible = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden"; };

  // horizontal overflow (hidden pages have zero-size rects, so they never count)
  const over = [];
  document.querySelectorAll("body *").forEach((el) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    if (r.width > 0 && r.height > 0 && r.right > window.innerWidth + 1 && cs.position !== "fixed" && cs.visibility !== "hidden") over.push(nameOf(el) + "→" + Math.round(r.right));
  });

  // sidebar geometry (shared by every page)
  const sb = sel(".sidebar");
  const sbVisible = sb && getComputedStyle(sb).display !== "none";
  let sidebar = null;
  if (sbVisible) {
    const scroll = sel(".sidebar-scroll");
    const sr = R(scroll);
    const promise = sel(".promise");
    const pr = promise && getComputedStyle(promise).display !== "none" ? R(promise) : null;
    const nav = R(sel(".nav"));
    const bottom = sel(".sidebar-bottom");
    const br = R(bottom);
    const settings = R(sel(".nav-settings"));
    const footEl = sel(".sidebar-foot");
    const hasFoot = !!footEl && getComputedStyle(footEl).display !== "none";
    const foot = hasFoot ? R(footEl) : null;
    const clippedP = pr ? clip(pr, sr) : null;
    const visibleP = clippedP && clippedP.r > clippedP.l && clippedP.b > clippedP.t ? clippedP : null;
    const navItems = Array.from(document.querySelectorAll(".sidebar .nav-item")).filter((e) => getComputedStyle(e).display !== "none").map((e) => ({ t: e.dataset.page || e.dataset.action, r: R(e) }));
    let navOverlap = 0;
    for (let i = 0; i < navItems.length; i++) for (let j = i + 1; j < navItems.length; j++) navOverlap += overlap(navItems[i].r, navItems[j].r);
    sidebar = {
      w: round(R(sb).w),
      scrollable: scroll.scrollHeight > scroll.clientHeight + 1,
      scrollOverflow: scroll.scrollHeight - scroll.clientHeight,
      promiseVisible: !!visibleP,
      promiseClipped: !!pr && !visibleP,
      navVsPromise: visibleP ? round(overlap(nav, visibleP)) : 0,
      promiseVsSettings: visibleP ? round(overlap(visibleP, settings)) : 0,
      promiseVsFoot: visibleP && hasFoot ? round(overlap(visibleP, foot)) : 0,
      scrollVsBottom: round(overlap(sr, br)),
      settingsVsFoot: hasFoot ? round(overlap(settings, foot)) : 0,
      navItemOverlap: round(navOverlap),
      footInside: hasFoot ? R(footEl).b <= R(sb).b + 1 : settings.b <= R(sb).b + 1
    };
  }

  const footEl = sel(".page-foot");
  const fr = R(footEl);
  const footer = { y: round(fr.t), after: round(de.scrollHeight - fr.b), w: round(fr.w), l: round(fr.l) };
  const fullWidth = (s) => { const r = rect(s); return !!r && Math.abs(r.w - content.w) <= 2 && Math.abs(r.l - content.l) <= 2; };
  const footerFull = Math.abs(footer.w - content.w) <= 2 && Math.abs(footer.l - content.l) <= 2;

  const out = { pg, page: document.body.dataset.page, hash: location.hash, vw: window.innerWidth, vh: window.innerHeight, scrollW: de.scrollWidth, docH: de.scrollHeight, content: { l: round(content.l), r: round(content.r), w: round(content.w) }, over: over.slice(0, 6), sidebar, footer, footerFull };

  if (pg === "today") {
    const heroR = rect(".hero");
    const copyR = rect(".hero-copy-col"), briefR = rect(".hero-brief"), artR = rect(".hero-art");
    const mainR = rect("#heroMain");
    const img = sel("#heroMain");
    out.hero = {
      h: round(heroR.h),
      copyH: round(copyR.h), briefH: round(briefR.h), artH: round(artR.h),
      copyVsBrief: round(overlap(copyR, briefR)), copyVsArt: round(overlap(copyR, artR)), briefVsArt: round(overlap(briefR, artR)),
      mainW: round(mainR.w), mainH: round(mainR.h),
      mainInsideX: mainR.l >= content.l - 2 && mainR.r <= content.r + 2,
      mainInsideY: mainR.t >= heroR.t - 2 && mainR.b <= heroR.b + 2,
      mainLoaded: img.complete && img.naturalWidth > 0
    };
    const tlR = rect("#timeline"), anR = rect("#rituals");
    const twoCol = anR.l >= tlR.r - 2;
    out.plan = {
      twoCol,
      leftX: round(tlR.l), leftW: round(tlR.w), rightX: round(anR.l), rightW: round(anR.w),
      ratio: twoCol ? round(tlR.w / (tlR.w + anR.w)) : null,
      topDiff: round(Math.abs(tlR.t - anR.t)),
      hDiff: round(Math.abs(tlR.h - anR.h)),
      tlH: round(tlR.h), anH: round(anR.h),
      emptyH: sel(".tl-empty") ? round(R(sel(".tl-empty")).h) : null,
      gapBelow: round(tlR.t - heroR.b)
    };
    const planBottom = Math.max(tlR.b, anR.b);
    out.orderOK = heroR.t < Math.min(tlR.t, anR.t) && heroR.b <= Math.min(tlR.t, anR.t) + 1 && footer.y >= planBottom - 1 && footer.after >= -1;
    // Care, Planner, Money and Little notes must be completely out of the Today flow.
    out.hidden = { week: round(rect("#week").h), wellness: round(rect("#wellness").h), money: round(rect("#money").h), note: round(rect("#note").h) };
    out.hiddenOK = Object.keys(out.hidden).every((k) => out.hidden[k] === 0);
    out.fullWidth = { hero: fullWidth(".hero"), footer: footerFull };
  } else if (pg === "care") {
    const wlR = rect("#wellness");
    const cards = {};
    document.querySelectorAll(".wellness-grid > .well-card").forEach((c) => {
      if (!visible(c)) return;
      const key = c.dataset.well || "basics";
      const r = R(c);
      const head = c.querySelector(".well-card-head");
      cards[key] = { x: round(r.l), y: round(r.t), w: round(r.w), h: round(r.h), b: round(r.b), sw: c.scrollWidth - c.clientWidth, sh: c.scrollHeight - c.clientHeight, headH: head ? round(R(head).h) : 0 };
    });
    const keys = Object.keys(cards);
    let careOverlap = 0;
    for (let i = 0; i < keys.length; i++) for (let j = i + 1; j < keys.length; j++) {
      const a = cards[keys[i]], b = cards[keys[j]];
      careOverlap += overlap({ l: a.x, r: a.x + a.w, t: a.y, b: a.b }, { l: b.x, r: b.x + b.w, t: b.y, b: b.b });
    }
    const cardOver = Array.from(document.querySelectorAll(".wellness-grid > .well-card *")).filter((e) => {
      if (e instanceof SVGElement || e.closest("svg")) return false;
      const r = e.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) return false;
      const c = e.closest(".well-card").getBoundingClientRect();
      return r.right > c.right + 1 || r.left < c.left - 1 || r.bottom > c.bottom + 1;
    }).slice(0, 4).map(nameOf);
    const overallOver = Array.from(document.querySelectorAll("#wellness .section-head, #wellness .well-foot, #wellness .well-card, .page-foot")).filter((e) => visible(e) && e.scrollWidth > e.clientWidth + 1).slice(0, 6).map(nameOf);
    out.care = {
      cols: new Set(keys.map((k) => Math.round(cards[k].x))).size,
      rows: new Set(keys.map((k) => Math.round(cards[k].y))).size,
      cards, overlap: round(careOverlap), overflowEls: cardOver, overallOver,
      sleepClock: round(R(sel("#sleepClock")).w),
      glass: round(R(sel("#waterGlass svg, #waterGlass .glass-svg")).w),
      body: round(R(sel("#proteinBody")).h)
    };
    out.section = { l: round(wlR.l), w: round(wlR.w), t: round(wlR.t), b: round(wlR.b), h: round(wlR.h) };
    out.fullWidth = { care: fullWidth("#wellness"), footer: footerFull };
    out.footAfter = footer.y >= wlR.b - 1 && footer.after >= -1;
    out.topOK = wlR.t > 30 && wlR.t < 340;
  } else if (pg === "planner") {
    const weekEls = Array.from(document.querySelectorAll(".week-day"));
    const wR = rect("#week");
    out.week = {
      n: weekEls.length,
      xs: weekEls.map((e) => Math.round(e.getBoundingClientRect().left)),
      ws: weekEls.map((e) => Math.round(e.getBoundingClientRect().width)),
      h: round(R(sel(".week-days")).h),
      labelVisible: !!sel(".planner-cell-name") && getComputedStyle(sel(".planner-cell-name")).display !== "none",
      todayVisible: !!sel(".wd-today") && getComputedStyle(sel(".wd-today")).display !== "none",
      activeH: weekEls[6] ? round(weekEls[6].getBoundingClientRect().height) : 0,
      over: weekEls.filter((e) => e.getBoundingClientRect().width > 0 && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1)).length
    };
    out.overallOver = Array.from(document.querySelectorAll("#week .section-head, #week .week-day, #week .planner-plan, #week .planner-plan button, .page-foot")).filter((e) => visible(e) && e.scrollWidth > e.clientWidth + 1).slice(0, 6).map(nameOf);
    out.section = { l: round(wR.l), w: round(wR.w), t: round(wR.t), b: round(wR.b), h: round(wR.h) };
    out.fullWidth = { planner: fullWidth("#week"), footer: footerFull };
    out.footAfter = footer.y >= wR.b - 1 && footer.after >= -1;
    out.topOK = wR.t > 30 && wR.t < 340;
  } else if (pg === "notes") {
    const nR = rect("#note");
    const note = {
      paperW: round(rect("#notePaper").w), paperH: round(rect("#notePaper").h), letterH: round(rect("#noteLetter").h),
      envW: round(rect(".note-envelope").w), envH: round(rect(".note-envelope").h),
      stageW: round(rect("#noteBody").w),
      paperLeft: round(rect("#notePaper").l), paperRight: round(rect("#notePaper").r), envRight: round(rect(".note-envelope").r),
      stampVisible: getComputedStyle(sel(".env-stamp")).display !== "none",
      sealed: sel("#note").classList.contains("is-sealed")
    };
    out.note = note;
    out.noteInside = note.paperW > 150 && note.paperLeft >= content.l - 2 && note.paperRight <= content.r + 2 && note.envRight <= content.r + 2;
    out.overallOver = Array.from(document.querySelectorAll("#note .note-head, #note .note-paper, #note .note-script, #note .note-sign, #note .note-daisy, .page-foot")).filter((e) => visible(e) && e.scrollWidth > e.clientWidth + 1).slice(0, 6).map(nameOf);
    out.section = { l: round(nR.l), w: round(nR.w), t: round(nR.t), b: round(nR.b), h: round(nR.h) };
    out.fullWidth = { notes: fullWidth("#note"), footer: footerFull };
    out.footAfter = footer.y >= nR.b - 1 && footer.after >= -1;
    out.topOK = nR.t > 30 && nR.t < 340;
  } else if (pg === "money") {
    const mR = rect("#money");
    const grid = rect(".money-grid");
    const cards = Array.from(document.querySelectorAll("#money .money-card")).filter(visible).map((c) => { const r = R(c); return { l: round(r.l), r: round(r.r), t: round(r.t), b: round(r.b), w: round(r.w), h: round(r.h), over: c.scrollWidth - c.clientWidth }; });
    out.money = {
      cols: new Set(cards.map((c) => Math.round(c.l))).size,
      rows: new Set(cards.map((c) => Math.round(c.t))).size,
      cards,
      gridW: round(grid.w), gridL: round(grid.l),
      listRows: document.querySelectorAll("#moneyList .money-row").length,
      cardOver: cards.filter((c) => c.over > 0).length
    };
    out.overallOver = Array.from(document.querySelectorAll("#money .section-head, #money .money-card, #money .money-row, #money .money-summary-head, #money .money-form, .page-foot")).filter((e) => visible(e) && e.scrollWidth > e.clientWidth + 1).slice(0, 6).map(nameOf);
    out.section = { l: round(mR.l), w: round(mR.w), t: round(mR.t), b: round(mR.b), h: round(mR.h) };
    out.fullWidth = { money: fullWidth("#money"), footer: footerFull, grid: Math.abs(grid.w - content.w) <= 2 && Math.abs(grid.l - content.l) <= 2 };
    out.footAfter = footer.y >= mR.b - 1 && footer.after >= -1;
    out.topOK = mR.t > 30 && mR.t < 340;
  }
  return out;
}

function flagsFor(key, pg, m, errors) {
  const flags = [];
  if (errors.length) flags.push("ERR:" + errors.join("|"));
  if (m.evalError) flags.push("EVAL:" + m.evalError);
  if (m.page !== pg || m.hash !== "#/" + pg) flags.push("ROUTE:" + m.page + "/" + m.hash);
  if (m.scrollW > m.vw + 1) flags.push(`HOVER:${m.scrollW}>${m.vw}`);
  if (m.over && m.over.length) flags.push("OVER:" + m.over.join(","));
  if (m.sidebar) {
    const sb = m.sidebar;
    if (sb.navVsPromise || sb.promiseVsSettings || sb.promiseVsFoot || sb.scrollVsBottom || sb.settingsVsFoot || sb.navItemOverlap || !sb.footInside) flags.push("SIDEBAR:" + JSON.stringify(sb));
  }
  if (m.fullWidth && Object.values(m.fullWidth).some((v) => !v)) flags.push("WIDTH:" + JSON.stringify(m.fullWidth));
  if (m.footAfter === false) flags.push("FOOT:" + JSON.stringify(m.footer));
  if (m.topOK === false) flags.push("TOP:" + JSON.stringify(m.section));
  if (m.overallOver && m.overallOver.length) flags.push("CLIPPED:" + m.overallOver.join(","));
  if (pg === "today") {
    const h = m.hero;
    if (h.copyVsBrief || h.copyVsArt || h.briefVsArt) flags.push("HERO-OVERLAP");
    if (!h.mainInsideX || !h.mainInsideY) flags.push("HERO-CLIP");
    if (!h.mainLoaded) flags.push("HERO-IMG");
    if (m.orderOK === false) flags.push("ORDER");
    if (m.hiddenOK === false) flags.push("HIDDEN-SECTIONS:" + JSON.stringify(m.hidden));
    if (m.plan.twoCol && (Math.abs(m.plan.topDiff) > 1 || Math.abs(m.plan.ratio - 0.655) > 0.02)) flags.push("PLAN-GEOM:" + JSON.stringify({ topDiff: m.plan.topDiff, ratio: m.plan.ratio }));
  }
  if (pg === "care" && m.care) {
    if (m.care.overlap) flags.push("CARE-OVERLAP");
    if (m.care.overflowEls.length) flags.push("CARD-OVER:" + m.care.overflowEls.join(","));
  }
  if (pg === "planner" && m.week) {
    if (m.week.over) flags.push("WEEK-OVER:" + m.week.over);
  }
  if (pg === "notes" && m.note && m.noteInside === false) flags.push("NOTE-INSIDE");
  if (pg === "money" && m.money && m.money.cardOver) flags.push("MONEY-CARD-OVER");
  return flags;
}

function logLine(key, pg, flags, m) {
  let extra = "";
  if (pg === "today") extra = `heroH=${m.hero && m.hero.h} plan=${m.plan && (m.plan.twoCol ? "2col" : "1col")} emptyH=${m.plan && m.plan.emptyH} hidden=${JSON.stringify(m.hidden)}`;
  if (pg === "planner") extra = `weekN=${m.week && m.week.n} weekH=${m.week && m.week.h} secH=${m.section && m.section.h}`;
  if (pg === "care") extra = `cards=${m.care ? Object.keys(m.care.cards).length : 0} cols=${m.care && m.care.cols} rows=${m.care && m.care.rows} secH=${m.section && m.section.h}`;
  if (pg === "money") extra = `cards=${m.money && m.money.cards.length} cols=${m.money && m.money.cols} rows=${m.money && m.money.rows} rowsListed=${m.money && m.money.listRows} secH=${m.section && m.section.h}`;
  if (pg === "notes") extra = `paperW=${m.note && m.note.paperW} letterH=${m.note && m.note.letterH} envW=${m.note && m.note.envW} secH=${m.section && m.section.h}`;
  console.log(`${key} ${pg.padEnd(7)} ${flags.length ? "❌ " + flags.join(" ; ") : "✅"} H=${m.docH} ${extra}`);
}

(async () => {
  const browser = await chromium.launch({ executablePath: CHROME, headless: true });
  const report = {};
  const only = process.argv.slice(2).filter((a) => !a.startsWith("--"));
  let rows = 0, bad = 0;
  try {
    for (const stateName of EXTRA ? ["blank", "full"] : STATES) {
      for (const s of SIZES) {
        for (const view of VIEWS) {
          const key = `${stateName}-${view}-${s.w}x${s.h}`;
          if (only.length && !only.some((o) => key.includes(o))) continue;
          const ctx = await browser.newContext({ viewport: { width: s.w, height: s.h }, deviceScaleFactor: 1 });
          const page = await ctx.newPage();
          await page.clock.setFixedTime(new Date(2026, 11, 27, 10, 40));
          const errors = [];
          page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
          page.on("pageerror", (e) => errors.push("PAGEERROR " + e.message));
          await seed(page, view, stateName);
          const row = { errors: [], pages: {} };
          for (const pg of PAGES) {
            if (pg !== "today") {
              // Hash routing works at every width (the sidebar is hidden under 760px).
              await page.evaluate((name) => { location.hash = "#/" + name; }, pg);
              await page.waitForTimeout(480);
            }
            const m = await page.evaluate(measurePage, pg).catch((e) => ({ evalError: String(e), page: pg, hash: "" }));
            const flags = flagsFor(key, pg, m, []);
            rows += 1;
            if (flags.length) bad += 1;
            logLine(key, pg, flags, m);
            if (flags.length) {
              if (pg === "care") console.log("   care:", JSON.stringify(m.care));
              if (pg === "planner") console.log("   week:", JSON.stringify(m.week));
              if (pg === "notes") console.log("   note:", JSON.stringify(m.note));
              if (pg === "money") console.log("   money:", JSON.stringify(m.money));
              console.log("   section:", JSON.stringify(m.section), "footer:", JSON.stringify(m.footer), "sidebar:", JSON.stringify(m.sidebar), "overallOver:", JSON.stringify(m.overallOver));
            }
            // Reload before capture so the sticky topbar composites cleanly in full-page shots.
            if (!EXTRA || pg === "today") {
              await page.reload({ waitUntil: "load" });
              await page.evaluate(() => document.fonts.ready);
              await page.waitForTimeout(EXTRA ? 700 : 520);
              const stay = await page.evaluate(() => ({ page: document.body.dataset.page, hash: location.hash }));
              if (stay.page !== pg || stay.hash !== "#/" + pg) { errors.push("RELOAD-LOST-PAGE:" + JSON.stringify(stay)); }
              await page.screenshot({ path: path.join(OUTDIR, `${key}--${pg}.png`), fullPage: true });
              if (!EXTRA && pg === "today" && (s.w === 1440 || s.w === 390 || s.w === 768 || s.w === 1366 || s.w === 1920 || s.w === 2560)) {
                await page.evaluate(() => window.scrollTo(0, 0));
                await page.waitForTimeout(120);
                await page.screenshot({ path: path.join(OUTDIR, `view-${key}.png`), fullPage: false });
              }
            }
            if (errors.length) { bad += 1; console.log(`   ${key} ${pg} ERRORS: ${errors.join(" | ")}`); }
            row.pages[pg] = m;
          }
          row.errors = errors.slice();
          report[key] = row;
          // After reloading on the last page, reset to Today for the next key's seed.
          await ctx.close();
        }
      }
    }
  } finally {
    fs.writeFileSync(path.join(OUTDIR, "report.json"), JSON.stringify(report, null, 2));
    await browser.close();
  }
  console.log(`\nLAYOUT QA RESULT: ${rows} page-rows measured, ${bad} flagged`);
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error("LAYOUT QA CRASH:", e); process.exit(2); });
