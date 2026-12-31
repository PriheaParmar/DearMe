/* Responsive screenshots + overflow report for both personas, on every routed page.
 * Today keeps its original file names (`<view>-<tag>.png`); the other four pages are saved as
 * `<view>-<tag>-<page>.png` (full page) and logged with their doc height, section height and overflow. */
const path = require("path");
const { chromium } = require("playwright-core");

const ROOT = path.resolve(__dirname, "..", "..");
const URL = "file:///" + ROOT.replace(/\\/g, "/") + "/index.html";
const OUT = path.join(ROOT, "screenshots", "responsive");
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const fs = require("fs");
fs.mkdirSync(OUT, { recursive: true });

const SIZES = [
  { w: 1180, h: 900, tag: "1180" },
  { w: 1024, h: 900, tag: "1024" },
  { w: 900, h: 900, tag: "900" },
  { w: 768, h: 1024, tag: "768" },
  { w: 430, h: 932, tag: "430" }
];
const PAGES = [
  ["planner", "#week"],
  ["care", "#wellness"],
  ["money", "#money"],
  ["notes", "#note"]
];

(async () => {
  const browser = await chromium.launch({ executablePath: CHROME, headless: true });
  try {
    for (const view of ["poppy", "tany"]) {
      for (const s of SIZES) {
        const ctx = await browser.newContext({ viewport: { width: s.w, height: s.h }, deviceScaleFactor: 1 });
        const page = await ctx.newPage();
        const errors = [];
        page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
        page.on("pageerror", (e) => errors.push("PAGEERROR " + e.message));
        await page.goto(URL + "?view=" + view, { waitUntil: "load" });
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(1700);

        const measure = () => {
          const de = document.documentElement;
          const over = [];
          document.querySelectorAll("body *").forEach((el) => {
            const r = el.getBoundingClientRect();
            if (r.width > 0 && r.height > 0 && (r.right > window.innerWidth + 1) && getComputedStyle(el).position !== "fixed" && getComputedStyle(el).visibility !== "hidden") {
              over.push((el.id ? "#" + el.id : "." + String(el.className.baseVal != null ? el.className.baseVal : el.className).split(" ").join(".")) + " \u2192 " + Math.round(r.right));
            }
          });
          return {
            theme: de.getAttribute("data-theme"), page: document.body.dataset.page, hash: location.hash,
            scrollW: de.scrollWidth, innerW: window.innerWidth, docH: de.scrollHeight,
            over: over.slice(0, 6)
          };
        };

        // Today (original metrics + screenshots)
        const info = await page.evaluate(() => {
          const de = document.documentElement;
          const over = [];
          document.querySelectorAll("body *").forEach((el) => {
            const r = el.getBoundingClientRect();
            if (r.width > 0 && (r.right > window.innerWidth + 1) && getComputedStyle(el).position !== "fixed") {
              over.push((el.id ? "#" + el.id : "." + String(el.className.baseVal != null ? el.className.baseVal : el.className).split(" ").join(".")) + " \u2192 " + Math.round(r.right));
            }
          });
          const t = document.querySelector(".hero-title");
          const tr = t.getBoundingClientRect();
          const stage = document.querySelector(".hero-art").getBoundingClientRect();
          const chars = Array.from(document.querySelectorAll(".hero-art .char")).map((el) => el.getBoundingClientRect());
          const main = chars[0];
          return {
            theme: de.getAttribute("data-theme"), page: document.body.dataset.page, hash: location.hash,
            scrollW: de.scrollWidth, innerW: window.innerWidth, docH: de.scrollHeight,
            over: over.slice(0, 6),
            titleH: Math.round(tr.height), titleW: Math.round(tr.width),
            stageTop: Math.round(stage.top), stageH: Math.round(stage.height),
            chars: chars.length,
            main: [Math.round(main.left), Math.round(main.right), Math.round(main.top), Math.round(main.bottom)]
          };
        });
        console.log(view, s.tag, "today", JSON.stringify(info), errors.length ? "ERRORS " + errors.join(" | ") : "ok");
        await page.screenshot({ path: path.join(OUT, `${view}-${s.tag}.png`), fullPage: false });
        if (s.w <= 900) await page.screenshot({ path: path.join(OUT, `${view}-${s.tag}-full.png`), fullPage: true });

        for (const [pg, sel] of PAGES) {
          await page.evaluate((p) => { location.hash = "#/" + p; }, pg);
          await page.waitForTimeout(750);
          const m = await page.evaluate(measure);
          const sec = await page.evaluate((q) => { const el = document.querySelector(q); const r = el.getBoundingClientRect(); return { top: Math.round(r.top), h: Math.round(r.height), w: Math.round(r.width) }; }, sel);
          console.log(view, s.tag, pg, JSON.stringify({ ...m, sec }), errors.length ? "ERRORS " + errors.join(" | ") : "ok");
          await page.screenshot({ path: path.join(OUT, `${view}-${s.tag}-${pg}.png`), fullPage: true });
        }
        await ctx.close();
      }
    }
  } finally {
    await browser.close();
  }
})().catch((e) => { console.error("RESPONSIVE CRASH:", e); process.exit(1); });
