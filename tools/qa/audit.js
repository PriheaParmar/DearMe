/* Static-audit + redirect + reduced-motion checks. */
const path = require("path");
const fs = require("fs");
const { chromium } = require("playwright-core");

const ROOT = path.resolve(__dirname, "..", "..");
const BASE = "file:///" + ROOT.replace(/\\/g, "/") + "/";
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";

let passed = 0;
const failures = [];
function check(name, cond, detail) {
  if (cond) { passed += 1; console.log("  PASS  " + name); }
  else { failures.push(name + (detail ? " — " + detail : "")); console.log("  FAIL  " + name + (detail ? " — " + detail : "")); }
}

(async () => {
  const browser = await chromium.launch({ executablePath: CHROME, headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1024 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("pageerror", (e) => errors.push("PAGEERROR " + e.message));

  console.log("\n[A] Static audits (Poppy + Tany)");
  // Audited on the Little notes page: every section's markup is in the one shared
  // document, and the handwritten letter is visible there so its Caveat font loads.
  for (const view of ["poppy", "tany"]) {
    await page.goto(BASE + "index.html?view=" + view + "#/notes", { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(1000);
    const audit = await page.evaluate(() => {
      const ids = {};
      document.querySelectorAll("[id]").forEach((el) => { ids[el.id] = (ids[el.id] || 0) + 1; });
      const dupIds = Object.keys(ids).filter((k) => ids[k] > 1);
      // <use> may target a <symbol> (icons, mood faces) or a shared <g> (the mood faces' heads and features)
      const targetIds = new Set(Array.from(document.querySelectorAll("[id]")).map((s) => s.id));
      const badUses = Array.from(document.querySelectorAll("use")).map((u) => (u.getAttribute("href") || "")).filter((h) => !targetIds.has(h.slice(1)));
      const brokenImgs = Array.from(document.images).filter((i) => !i.complete || i.naturalWidth === 0).map((i) => i.getAttribute("src"));
      const unnamedBtns = Array.from(document.querySelectorAll("button")).filter((b) => !(b.textContent || "").trim() && !b.getAttribute("aria-label") && !b.getAttribute("aria-labelledby")).map((b) => b.outerHTML.slice(0, 80));
      const badAria = Array.from(document.querySelectorAll("[aria-labelledby]")).map((el) => el.getAttribute("aria-labelledby")).filter((id) => !document.getElementById(id));
      const fonts = new Set();
      document.querySelectorAll(".hero-title, .eyebrow, .note-script").forEach((el) => fonts.add(getComputedStyle(el).fontFamily.split(",")[0].replace(/"/g, "")));
      const fontsLoaded = Array.from(document.fonts).filter((f) => f.status === "loaded").map((f) => f.family.replace(/"/g, "") + " " + f.weight + " " + f.style + " " + f.unicodeRange.slice(0, 4));
      return { dupIds, badUses, brokenImgs, unnamedBtns, badAria, fonts: Array.from(fonts), fontCount: document.fonts.size, loadedFamilies: Array.from(new Set(Array.from(document.fonts).filter((f) => f.status === "loaded").map((f) => f.family.replace(/"/g, "")))) };
    });
    check(view + ": no duplicate ids", audit.dupIds.length === 0, audit.dupIds.join(","));
    check(view + ": every icon <use> resolves", audit.badUses.length === 0, audit.badUses.join(","));
    check(view + ": every image loads", audit.brokenImgs.length === 0, audit.brokenImgs.join(","));
    check(view + ": every button has an accessible name", audit.unnamedBtns.length === 0, audit.unnamedBtns.join(" | "));
    check(view + ": aria-labelledby targets exist", audit.badAria.length === 0, audit.badAria.join(","));
    const expectedFonts = ["Fraunces", "Manrope", "Caveat"];
    check(view + ": self-hosted theme fonts loaded", expectedFonts.every((f) => audit.loadedFamilies.includes(f)), audit.loadedFamilies.join(", "));
    console.log("        loaded families:", audit.loadedFamilies.join(", "), "| fonts in doc:", audit.fontCount, "| key fonts:", audit.fonts.join(", "));
  }

  console.log("\n[B] Entry pages");
  const entryOk = (search, hash) => { const u = new URL(page.url()); return u.pathname.endsWith("/index.html") && u.search === search && u.hash === hash; };
  await page.goto(BASE + "poppy.html", { waitUntil: "load" });
  await page.waitForTimeout(700);
  check("poppy.html forwards to ?view=poppy on Today (#/today)", entryOk("?view=poppy", "#/today"), page.url());
  check("poppy.html lands on poppy theme", (await page.locator("html").getAttribute("data-theme")) === "poppy" && (await page.locator("#heroName").innerText()).trim() === "Poppy." && (await page.locator("body").getAttribute("data-page")) === "today");
  await page.goto(BASE + "tany.html", { waitUntil: "load" });
  await page.waitForTimeout(700);
  check("tany.html forwards to ?view=tany on Today (#/today)", entryOk("?view=tany", "#/today"), page.url());
  check("tany.html lands on tany theme", (await page.locator("html").getAttribute("data-theme")) === "tany" && (await page.locator("#heroName").innerText()).trim() === "Tany." && (await page.locator("body").getAttribute("data-page")) === "today");

  console.log("\n[B2] Short-link pages (Planner, Everyday care, Money, Little notes)");
  const forwarders = [["planner.html", "planner", "Planner"], ["care.html", "care", "Everyday care"], ["money.html", "money", "Money"], ["notes.html", "notes", "Little notes"]];
  for (const [file, pg, label] of forwarders) {
    await page.goto(BASE + file + "?view=tany", { waitUntil: "load" });
    await page.waitForTimeout(700);
    const u = new URL(page.url());
    const landed = await page.evaluate(() => ({
      page: document.body.dataset.page,
      theme: document.documentElement.getAttribute("data-theme"),
      title: document.title,
      visible: Array.from(document.querySelectorAll("#main > [data-page]")).filter((el) => getComputedStyle(el).display !== "none").map((el) => el.id || el.className.split(" ")[0]),
      nav: Array.from(document.querySelectorAll(".nav-item.is-active")).map((el) => el.dataset.page).join(",")
    }));
    check(file + " forwards to #/" + pg + " keeping ?view=tany", u.pathname.endsWith("/index.html") && u.search === "?view=tany" && u.hash === "#/" + pg && landed.page === pg && landed.theme === "tany" && landed.visible.length === 1 && landed.nav === pg, JSON.stringify({ url: page.url(), landed }));
    check(file + ": " + label + " is the only visible section and its tab title follows", landed.title === "Dear Me \u2014 Tany\u2019s " + label, landed.title);
    const src = fs.readFileSync(path.join(ROOT, file), "utf8");
    check(file + ": holding page uses the Sparkle period lockup and a meta-refresh fallback", src.includes("public/brand/logo-mark.svg") && src.includes('class="wordmark"') && !src.includes(">2027<") && src.includes("Fraunces") && src.includes('http-equiv="refresh"') && src.includes('"#/' + pg + '"'));
  }
  // A bare short link uses whichever view is saved.
  await page.goto(BASE + "index.html?view=poppy#/today", { waitUntil: "load" });
  await page.waitForTimeout(500);
  await page.goto(BASE + "money.html", { waitUntil: "load" });
  await page.waitForTimeout(700);
  check("money.html without a query keeps the saved view and opens Money", entryOk("", "#/money") && (await page.locator("html").getAttribute("data-theme")) === "poppy" && (await page.locator("body").getAttribute("data-page")) === "money", page.url());
  const markSvg = fs.existsSync(path.join(ROOT, "public", "brand", "logo-mark.svg")) ? fs.readFileSync(path.join(ROOT, "public", "brand", "logo-mark.svg"), "utf8") : "";
  check("shared logo-mark.svg exists with tile gradient + sparkle", markSvg.includes("#8f66d9") && markSvg.includes("#f5a380") && markSvg.includes("<path"));
  for (const entry of ["poppy.html", "tany.html"]) {
    const src = fs.readFileSync(path.join(ROOT, entry), "utf8");
    check(entry + ": holding page uses the Sparkle period lockup", src.includes("public/brand/logo-mark.svg") && src.includes('class="wordmark"') && src.includes('class="spark"') && !src.includes(">2027<") && src.includes("Fraunces"));
  }

  console.log("\n[C] Reduced motion");
  const rmCtx = await browser.newContext({ viewport: { width: 1440, height: 1024 }, reducedMotion: "reduce" });
  const rmPage = await rmCtx.newPage();
  await rmPage.clock.setFixedTime(new Date(2026, 11, 27, 10, 40));
  // The app boots blank now; seed a schema-1 (sample day) save so there is a
  // plan for the hero button to tick off, exercising the migration path too.
  await rmPage.goto(BASE + "index.html?view=poppy", { waitUntil: "load" });
  await rmPage.evaluate(() => {
    localStorage.setItem("dearme-2027-v1", JSON.stringify({
      view: "poppy", day: "sun",
      checks: { events: { e1: true, e2: true, e3: true }, rituals: { poppy: { "p-stretch": true, "p-read": true, "p-water": true }, tany: {} }, us: { "us-hug": true } }
    }));
  });
  await rmPage.reload({ waitUntil: "load" });
  await rmPage.waitForTimeout(300);
  const dur = await rmPage.locator(".char-main").evaluate((el) => getComputedStyle(el).animationDuration);
  check("reduced motion quiets animations", parseFloat(dur) < 0.01, "duration=" + dur);
  await rmPage.locator('.tl-row[data-event="e4"] .tick').first().click();
  await rmPage.waitForTimeout(120);
  check("reduced motion suppresses sparkle burst", (await rmPage.locator(".burst-bit").count()) === 0);
  check("reduced motion still checks the plan off", (await rmPage.locator("#nextTitle").innerText()).trim() === "Lunch on the balcony");
  await rmCtx.close();

  console.log("\n[D] Gentle motion toggle");
  await page.goto(BASE + "index.html?view=poppy", { waitUntil: "load" });
  await page.waitForTimeout(400);
  await page.locator('.sidebar [data-action="settings"]').click();
  await page.waitForTimeout(300);
  await page.locator(".switch-row .switch").click();
  await page.waitForTimeout(200);
  const gentleDur = await page.locator("#heroMain").evaluate((el) => getComputedStyle(el).animationDuration);
  check("gentle motion toggle stops char animation", parseFloat(gentleDur) < 0.01, "duration=" + gentleDur);

  console.log("\n[E] Keyboard entry");
  await page.goto(BASE + "index.html?view=poppy", { waitUntil: "load" });
  await page.waitForTimeout(400);
  await page.keyboard.press("Tab");
  const firstFocus = await page.evaluate(() => document.activeElement && document.activeElement.className);
  check("first Tab reaches skip link", String(firstFocus).includes("skip-link"), String(firstFocus));

  console.log("\n[F] Logo — Sparkle period");
  for (const v of ["poppy", "tany"]) {
    for (const [w, h] of [[1440, 1024], [1280, 900]]) {
      await page.setViewportSize({ width: w, height: h });
      await page.goto(BASE + "index.html?view=" + v, { waitUntil: "load" });
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(700);
      const b = await page.evaluate(() => {
        const $ = (s) => document.querySelector(s);
        const $$ = (s) => Array.from(document.querySelectorAll(s));
        const sb = $(".sidebar").getBoundingClientRect();
        const brand = $(".brand");
        const br = brand.getBoundingClientRect();
        const visible = (k) => { const r = k.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(k).display !== "none" && getComputedStyle(k).visibility !== "hidden"; };
        const kids = Array.from(brand.querySelectorAll(".brand-compact, .brand-word, .brand-spark, .brand-year, .brand-swash, .brand-sub")).filter(visible);
        const maxRight = Math.max(...kids.map((k) => k.getBoundingClientRect().right));
        const minLeft = Math.min(...kids.map((k) => k.getBoundingClientRect().left));
        const name = $(".brand-name");
        const footBrand = $(".page-foot-brand");
        return {
          tile: !!$(".brand-mark"),
          compactShown: visible($(".brand-compact")),
          compactSpark: ($(".brand-compact-spark use") || {}).getAttribute ? $(".brand-compact-spark use").getAttribute("href") : "",
          firstVisibleClass: (kids[0] || {}).className || "",
          brandBg: getComputedStyle(brand).backgroundImage,
          word: ($(".brand-word") || {}).textContent,
          sparkUse: ($(".brand-spark use") || {}).getAttribute ? $(".brand-spark use").getAttribute("href") : "",
          year: ($(".brand-year") || {}).textContent,
          nameFont: getComputedStyle(name).fontFamily,
          nameWeight: getComputedStyle(name).fontWeight,
          swashColor: getComputedStyle($(".brand-swash")).color,
          swashPaths: $$(".brand-swash path").length,
          gradStops: $$("#brand-grad-spark stop").map((s) => s.getAttribute("stop-color")),
          footWord: footBrand.textContent.replace(/\s+/g, " ").trim(),
          footSparkUse: ($(".page-foot-brand .foot-spark use") || {}).getAttribute ? $(".page-foot-brand .foot-spark use").getAttribute("href") : "",
          footYear: ($(".page-foot-brand .foot-year") || {}).textContent,
          favicon: ($('link[rel="icon"]') || {}).getAttribute ? $('link[rel="icon"]').getAttribute("href") : "",
          maxRight, minLeft, sbLeft: sb.left, sbRight: sb.right, brTop: br.top,
          brandH: Math.round(br.height),
          footBottom: Math.round(($(".sidebar-bottom") || $(".nav-settings")).getBoundingClientRect().bottom), sbBottom: sb.bottom
        };
      });
      const tag = v + " " + w + "px";
      check(tag + ": no tile beside the wordmark", !b.tile && !b.compactShown && b.brandBg === "none" && b.firstVisibleClass === "brand-word", `tile=${b.tile} compact=${b.compactShown} bg=${b.brandBg} first=${b.firstVisibleClass}`);
      check(tag + ": wordmark is \"Dear Me\" with a gradient sparkle", b.word === "Dear Me" && b.sparkUse === "#i-spark-grad" && !b.year, `${b.word} | ${b.sparkUse} | ${b.year}`);
      check(tag + ": wordmark stays Fraunces 560 in both themes", b.nameFont.startsWith("Fraunces") && b.nameWeight === "560", b.nameFont + " " + b.nameWeight);
      check(tag + ": peach hand-drawn swash", b.swashColor === "rgb(247, 168, 134)" && b.swashPaths === 2, b.swashColor + " paths=" + b.swashPaths);
      check(tag + ": sparkle gradient stops", b.gradStops.join(",") === "#9b78ee,#c78ae6,#ffb590", b.gradStops.join(","));
      check(tag + ": brand fits inside the sidebar", b.minLeft >= b.sbLeft + 8 && b.maxRight <= b.sbRight - 8, `left ${b.minLeft.toFixed(1)} right ${b.maxRight.toFixed(1)} sidebar ${b.sbLeft}–${b.sbRight}`);
      check(tag + ": sidebar foot still fits at this height", b.footBottom <= b.sbBottom, `${b.footBottom} <= ${b.sbBottom}`);
      check(tag + ": footer lockup", b.footWord === "Dear Me" && b.footSparkUse === "#i-spark-grad" && !b.footYear, b.footWord + " | " + b.footSparkUse);
      if (w === 1440) check(v + ": favicon uses the plum Sparkle Period PNG", b.favicon === "public/brand/favicon.png", b.favicon);
    }
    // collapsed sidebar: the gradient sparkle alone stands in as the app icon
    await page.setViewportSize({ width: 1100, height: 900 });
    await page.goto(BASE + "index.html?view=" + v, { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(700);
    const c = await page.evaluate(() => {
      const el = document.querySelector(".brand-compact");
      const text = document.querySelector(".brand-text");
      const sb = document.querySelector(".sidebar").getBoundingClientRect();
      const r = el.getBoundingClientRect();
      return {
        compact: getComputedStyle(el).display, text: getComputedStyle(text).display,
        use: document.querySelector(".brand-compact-spark use").getAttribute("href"),
        w: Math.round(r.width), h: Math.round(r.height),
        inside: r.left >= sb.left && r.right <= sb.right
      };
    });
    check(v + " collapsed sidebar: gradient sparkle alone is the icon", c.compact !== "none" && c.text === "none" && c.use === "#i-spark-grad" && c.w >= 38 && c.h >= 38 && c.inside, JSON.stringify(c));
  }
  await page.setViewportSize({ width: 1440, height: 1024 });

  check("no console errors in audit", errors.length === 0, errors.slice(0, 3).join(" | "));
  console.log("\n============================================");
  console.log(`AUDIT RESULT: ${passed} passed, ${failures.length} failed`);
  if (failures.length) console.log("FAILURES:\n - " + failures.join("\n - "));
  await browser.close();
  process.exit(failures.length ? 1 : 0);
})().catch((e) => { console.error("AUDIT CRASH:", e); process.exit(2); });
