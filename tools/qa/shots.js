/* Screenshots both personas at desktop widths on every routed page and reports layout overflow.
 * Today keeps the original names (`<view>-<tag>.png`, `<view>-full.png`); the other four pages
 * are saved as `<view>-<tag>-<page>.png` (full page). */
const path = require("path");
const { chromium } = require("playwright-core");

const ROOT = path.resolve(__dirname, "..", "..");
const URL = "file:///" + ROOT.replace(/\\/g, "/") + "/index.html";
const OUT = path.join(ROOT, "screenshots");
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const PAGES = [["planner", "#week"], ["care", "#wellness"], ["money", "#money"], ["notes", "#note"]];

(async () => {
  const browser = await chromium.launch({ executablePath: CHROME, headless: true });
  try {
    for (const view of ["poppy", "tany"]) {
      for (const s of [{ w: 1440, h: 1024, tag: "1440" }, { w: 1280, h: 900, tag: "1280" }]) {
        const ctx = await browser.newContext({ viewport: { width: s.w, height: s.h }, deviceScaleFactor: 1 });
        const page = await ctx.newPage();
        const errors = [];
        page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
        page.on("pageerror", (e) => errors.push("PAGEERROR " + e.message));
        await page.goto(URL + "?view=" + view, { waitUntil: "load" });
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(1900);
        const info = await page.evaluate(() => {
          const de = document.documentElement;
          const heroTitle = document.querySelector(".hero-title");
          const tr = heroTitle.getBoundingClientRect();
          const art = document.querySelector(".hero-art").getBoundingClientRect();
          const cols = document.querySelectorAll(".tl-col");
          const rows = Array.from(document.querySelectorAll(".tl-row"));
          const clipped = rows.filter((r) => r.scrollWidth > r.clientWidth + 1).length;
          return {
            theme: de.getAttribute("data-theme"), page: document.body.dataset.page, hash: location.hash,
            scrollW: de.scrollWidth, innerW: window.innerWidth,
            docH: de.scrollHeight,
            title: heroTitle.textContent.trim(),
            titleW: Math.round(tr.width), titleH: Math.round(tr.height),
            titleRight: Math.round(tr.right), artLeft: Math.round(art.left),
            heroH: Math.round(document.querySelector(".hero").getBoundingClientRect().height),
            rows: rows.length,
            clippedRows: clipped,
            titleFont: getComputedStyle(heroTitle).fontFamily.split(",")[0]
          };
        });
        console.log(view, s.tag, "today", JSON.stringify(info), errors.length ? "ERRORS: " + errors.join(" | ") : "no console errors");
        await page.screenshot({ path: path.join(OUT, `${view}-${s.tag}.png`) });
        if (s.tag === "1440") {
          await page.screenshot({ path: path.join(OUT, `${view}-full.png`), fullPage: true });
        }
        for (const [pg, sel] of PAGES) {
          await page.evaluate((p) => { location.hash = "#/" + p; }, pg);
          await page.waitForTimeout(850);
          const m = await page.evaluate((q) => {
            const de = document.documentElement;
            const sec = document.querySelector(q).getBoundingClientRect();
            const ft = document.querySelector(".page-foot").getBoundingClientRect();
            const over = [];
            document.querySelectorAll("body *").forEach((el) => {
              const r = el.getBoundingClientRect();
              if (r.width > 0 && r.height > 0 && r.right > window.innerWidth + 1 && getComputedStyle(el).position !== "fixed" && getComputedStyle(el).visibility !== "hidden") over.push(el.id ? "#" + el.id : "." + String(el.className.baseVal != null ? el.className.baseVal : el.className).split(" ").join("."));
            });
            return { theme: de.getAttribute("data-theme"), page: document.body.dataset.page, hash: location.hash, title: document.title, scrollW: de.scrollWidth, innerW: window.innerWidth, docH: de.scrollHeight, secW: Math.round(sec.width), secTop: Math.round(sec.top), footAfterSec: Math.round(ft.top) >= Math.round(sec.bottom) - 1, over: over.slice(0, 5) };
          }, sel);
          console.log(view, s.tag, pg, JSON.stringify(m), errors.length ? "ERRORS: " + errors.join(" | ") : "no console errors");
          await page.screenshot({ path: path.join(OUT, `${view}-${s.tag}-${pg}.png`), fullPage: true });
        }
        await ctx.close();
      }
    }
  } finally {
    await browser.close();
  }
})().catch((e) => { console.error("SHOTS CRASH:", e); process.exit(1); });
