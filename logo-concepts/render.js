/* Render the six logo concept cards to 1200x1200 PNGs, plus a contact sheet. */
const path = require("path");
const fs = require("fs");
const { chromium } = require(path.join(__dirname, "..", "tools", "qa", "node_modules", "playwright-core"));

const ROOT = path.resolve(__dirname, "..");
const OUT = __dirname;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const SRC = "file:///" + path.join(OUT, "src", "concepts.html").replace(/\\/g, "/");

const NAMES = [
  "concept-01-seal",
  "concept-02-sparkle-wordmark",
  "concept-03-together-mark",
  "concept-04-postmark",
  "concept-05-signature",
  "concept-06-envelope-bloom"
];

(async () => {
  const browser = await chromium.launch({ executablePath: CHROME, headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 1200 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("pageerror", (e) => errors.push("PAGEERROR " + e.message));
  await page.goto(SRC, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(900);

  const probe = await page.evaluate(() => {
    const fonts = Array.from(new Set(Array.from(document.fonts).filter((f) => f.status === "loaded").map((f) => f.family.replace(/"/g, ""))));
    const cards = Array.from(document.querySelectorAll(".card")).map((c) => {
      const r = c.getBoundingClientRect();
      return { id: c.id, w: Math.round(r.width), h: Math.round(r.height), scrollW: c.scrollWidth };
    });
    const over = [];
    document.querySelectorAll(".card").forEach((card) => {
      const cr = card.getBoundingClientRect();
      card.querySelectorAll(".tag, .stage *, .kit, .kit *").forEach((el) => {
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height) return;
        if (r.left < cr.left + 30 || r.right > cr.right - 30 || r.top < cr.top + 20 || r.bottom > cr.bottom - 20) {
          over.push(card.id + " " + (el.getAttribute("class") || el.tagName) + " → " + [Math.round(r.left), Math.round(r.right), Math.round(r.top), Math.round(r.bottom)].join(","));
        }
      });
    });
    return { fonts, cards, over: over.slice(0, 14) };
  });
  console.log("fonts:", probe.fonts.join(", "));
  console.log("cards:", JSON.stringify(probe.cards));
  console.log("edge-overflow:", probe.over.length ? probe.over.join(" | ") : "none");
  if (errors.length) console.log("ERRORS:", errors.join(" | "));

  for (let i = 0; i < NAMES.length; i++) {
    const el = page.locator("#c" + (i + 1));
    await el.scrollIntoViewIfNeeded();
    await page.waitForTimeout(120);
    await el.screenshot({ path: path.join(OUT, NAMES[i] + ".png") });
    console.log("saved", NAMES[i] + ".png");
  }

  // Contact sheet with all six at half size
  const cells = NAMES.map((n, i) => `
    <figure class="cell">
      <img src="../${n}.png" alt="Concept ${i + 1}" />
      <figcaption><span>${String(i + 1).padStart(2, "0")}</span>${["Wax seal", "Sparkle period", "Together mark", "Postmark", "Signature", "Envelope bloom"][i]}</figcaption>
    </figure>`).join("");
  const sheet = `<!doctype html><html><head><meta charset="utf-8"><style>
    @page { margin: 0; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { width: 1920px; background: #f4efe8; font-family: "Segoe UI", system-ui, sans-serif; padding: 44px 48px 52px; }
    header { display: flex; align-items: baseline; justify-content: space-between; padding: 0 6px 28px; }
    header h1 { font-size: 30px; letter-spacing: -.02em; color: #2f1c46; font-weight: 700; }
    header p { font-size: 15px; color: #7c6b8f; letter-spacing: .02em; }
    .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 30px; }
    .cell { background: #fff; border-radius: 22px; overflow: hidden; box-shadow: 0 24px 48px -30px rgba(40, 20, 70, .45), 0 0 0 1px rgba(50, 30, 80, .07); }
    .cell img { display: block; width: 100%; height: auto; }
    .cell figcaption { display: flex; align-items: center; gap: 12px; padding: 16px 22px 17px; font-size: 18px; font-weight: 600; color: #33204a; letter-spacing: -.01em; background: #fff; }
    .cell figcaption span { font-family: "Consolas", monospace; font-size: 13px; font-weight: 700; color: #fff; background: #4a2a75; border-radius: 999px; padding: 4px 10px 4px; letter-spacing: .04em; }
  </style></head><body>
    <header><h1>Dear Me. 2027 — logo concepts</h1><p>Pick a number · 01–06</p></header>
    <div class="grid">${cells}</div>
  </body></html>`;
  const sheetPath = path.join(OUT, "src", "contact-sheet.html");
  fs.writeFileSync(sheetPath, sheet, "utf8");
  const sctx = await browser.newContext({ viewport: { width: 1920, height: 1400 }, deviceScaleFactor: 1 });
  const spage = await sctx.newPage();
  await spage.goto("file:///" + sheetPath.replace(/\\/g, "/"), { waitUntil: "load" });
  await spage.waitForTimeout(700);
  const height = await spage.evaluate(() => Math.ceil(document.documentElement.scrollHeight));
  await spage.setViewportSize({ width: 1920, height });
  await spage.waitForTimeout(250);
  await spage.screenshot({ path: path.join(OUT, "contact-sheet.png") });
  console.log("saved contact-sheet.png", 1920, "x", height);

  await browser.close();
})().catch((e) => { console.error("RENDER CRASH:", e); process.exit(1); });
