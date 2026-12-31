/* Money ledger checks for Dear Me. 2027 (Playwright + local Chrome). */
const path = require("node:path");
const fs = require("node:fs");
const { pathToFileURL } = require("node:url");
const { chromium } = require("playwright-core");

const ROOT = path.resolve(__dirname, "..", "..");
const URL = pathToFileURL(path.join(ROOT, "index.html")).href;
const SHOTS = path.join(ROOT, "screenshots", "money-review");
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const KEY = "dearme-2027-v1";

let passed = 0;
const failures = [];
function check(name, cond, detail) {
  if (cond) { passed += 1; console.log("  PASS  " + name); }
  else { failures.push(name + (detail ? " - " + detail : "")); console.log("  FAIL  " + name + (detail ? " - " + detail : "")); }
}

(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  const browser = await chromium.launch({ executablePath: CHROME, headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 1024 }, reducedMotion: "reduce" });
  const page = await context.newPage();
  await page.clock.setFixedTime(new Date(2026, 11, 27, 10, 40));
  const errors = [];
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("pageerror", (e) => errors.push("PAGEERROR " + e.message));

  const txt = (sel) => page.locator(sel).first().evaluate((el) => el.textContent.replace(/\s+/g, " ").trim());
  const count = (sel) => page.locator(sel).count();
  const attr = (sel, name) => page.locator(sel).first().getAttribute(name);
  const visible = (sel) => page.locator(sel).first().isVisible();
  const stored = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || "{}"), KEY);
  const settle = () => page.waitForTimeout(90);
  // Money lives on its own routed page (#/money) and its ledger is open by default.
  const boot = async (query) => {
    const q = query || "";
    await page.goto("about:blank");
    await page.goto(URL + q + (q.includes("#") ? "" : "#/money"), { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(300);
  };
  const addEntry = async ({ type, amount, title, category, who }) => {
    if (type) { await page.locator(`[data-money-type="${type}"]`).click(); await settle(); }
    await page.locator("#moneyAmount").fill(String(amount));
    await page.locator("#moneyTitleInput").fill(title);
    if (category) { await page.locator(`[data-money-category="${category}"]`).click(); }
    if (who) { await page.locator(`[data-money-who="${who}"]`).click(); }
    await page.locator("#moneyForm button[type='submit']").click();
    await settle();
  };

  console.log("\n[money] Blank ledger");
  await boot("?view=poppy");
  await page.evaluate((k) => localStorage.removeItem(k), KEY);
  await boot("?view=poppy");
  check("Money nav item exists and is the active page", (await count('.nav-item[data-page="money"]')) === 1 && (await attr('.nav-item[data-page="money"]', "class")).includes("is-active") && (await attr("body", "data-page")) === "money" && (await page.evaluate(() => location.hash)) === "#/money");
  check("money section is inside the content flow on its own page", (await count(".content > .money-section#money")) === 1 && (await count("#main > [data-page]:not([data-page='money'])") > 0) && (await page.locator("#money").boundingBox()) !== null && (await page.locator("#timeline").boundingBox()) === null && (await count("#money summary, #money .dashboard-disclosure")) === 0);
  check("wallet icon is defined", (await count('symbol#i-wallet')) === 1);
  check("blank month label", (await txt("#moneyMonth")) === "December 2026", await txt("#moneyMonth"));
  check("blank totals", (await txt("#moneySpent")) === "\u20b90" && (await txt("#moneyIncome")) === "\u20b90" && (await txt("#moneyBudgetValue")) === "\u2014");
  check("blank budget note", (await txt("#moneyBudgetNote")) === "No monthly budget set.");
  check("blank list state", (await visible("#moneyEmpty")) && (await txt("#moneyEmpty")) === "No entries this month." && (await count("#moneyList .money-row")) === 0);
  check("blank count is hidden", (await txt("#moneyCount")) === "");
  check("expense is the default type", (await attr('[data-money-type="expense"]', "aria-pressed")) === "true" && (await txt("#moneySubmitLabel")) === "Add expense");
  const chipLabels = (sel) => page.locator(sel + " .money-chip").evaluateAll((els) => els.map((el) => el.textContent.trim()));
  check("default chips", (await chipLabels("#moneyCategories")).join("|") === "Groceries|Eating out|Transport|Home|Health|Fun|Gifts|Other" && (await chipLabels("#moneyWho")).join("|") === "Poppy|Tany|Together");
  check("Together is the default payer", (await attr('[data-money-who="us"]', "aria-pressed")) === "true");

  console.log("\n[money] Validation and adding entries");
  await page.locator("#moneyForm button[type='submit']").click();
  await settle();
  check("empty amount shows error", (await visible("#moneyError")) && (await txt("#moneyError")) === "Enter an amount above 0.");
  check("amount is marked invalid and focused", (await attr("#moneyAmount", "aria-invalid")) === "true" && (await page.evaluate(() => document.activeElement.id)) === "moneyAmount");
  await page.locator("#moneyAmount").fill("100");
  check("typing clears the error", !(await visible("#moneyError")) && (await attr("#moneyAmount", "aria-invalid")) === null);
  await page.locator("#moneyTitleInput").fill("");
  await page.locator("#moneyForm button[type='submit']").click();
  await settle();
  check("empty title shows error", (await txt("#moneyError")) === "Give this entry a name." && (await attr("#moneyTitleInput", "aria-invalid")) === "true");
  await page.locator("#moneyAmount").fill("2500.50");
  await page.locator("#moneyTitleInput").fill("Weekly groceries");
  await page.locator("#moneyForm button[type='submit']").click();
  await settle();
  check("expense total formatted", (await txt("#moneySpent")) === "\u20b92,500.5", await txt("#moneySpent"));
  check("expense leaves income at zero", (await txt("#moneyIncome")) === "\u20b90");
  check("entry count shown", (await txt("#moneyCount")) === "1 entry", await txt("#moneyCount"));
  check("one row rendered and empty state hidden", (await count("#moneyList .money-row")) === 1 && !(await visible("#moneyEmpty")));
  check("row shows date, title, category, payer and amount", (await txt("#moneyList .money-row-date")) === "27 Dec" && (await txt("#moneyList .money-row-info strong")) === "Weekly groceries" && (await txt("#moneyList .money-row-info small")) === "Groceries \u00b7 Together" && (await txt("#moneyList .money-row-amount")) === "\u2212\u20b92,500.5");
  check("expense toast", (await txt("#toastMsg")) === "Expense added: \u20b92,500.5." && (await visible("#toastUndo")), await txt("#toastMsg"));
  check("form resets amount/title and returns focus", (await page.locator("#moneyAmount").inputValue()) === "" && (await page.locator("#moneyTitleInput").inputValue()) === "" && (await page.evaluate(() => document.activeElement.id)) === "moneyAmount");
  const savedOne = (await stored()).finance;
  check("entry saved with date, type, category and owner", savedOne.entries.length === 1 && savedOne.entries[0].date === "2026-12-27" && savedOne.entries[0].type === "expense" && savedOne.entries[0].category === "Groceries" && savedOne.entries[0].who === "us" && savedOne.entries[0].amount === 2500.5, JSON.stringify(savedOne.entries[0]));

  console.log("\n[money] Budget");
  await page.locator("#moneyBudgetInput").fill("-5");
  await page.locator("#moneyBudgetForm button[type='submit']").click();
  await settle();
  check("negative budget rejected", (await txt("#moneyBudgetError")) === "Enter a budget of 0 or more." && (await txt("#moneyBudgetValue")) === "\u2014");
  await page.locator("#moneyBudgetInput").fill("3000");
  await page.locator("#moneyBudgetForm button[type='submit']").click();
  await settle();
  check("budget stored and shown", (await txt("#moneyBudgetValue")) === "\u20b93,000" && (await stored()).finance.budget === 3000);
  check("under-budget note and meter", (await txt("#moneyBudgetNote")) === "\u20b9499.5 left this month." && (await attr("#moneyBudgetMeter", "aria-valuenow")) === "83" && !(await attr("#moneyBudgetFill", "class") || "").includes("is-over"), await txt("#moneyBudgetNote"));
  await page.locator("#moneyBudgetInput").fill("2000");
  await page.locator("#moneyBudgetForm button[type='submit']").click();
  await settle();
  check("over-budget note", (await txt("#moneyBudgetNote")) === "Over budget by \u20b9500.5." && (await attr("#moneyBudgetNote", "class")).includes("is-over"), await txt("#moneyBudgetNote"));
  check("over-budget meter is full and flagged", (await attr("#moneyBudgetMeter", "aria-valuenow")) === "100" && (await attr("#moneyBudgetFill", "class")).includes("is-over"));
  await page.locator("#moneyBudgetInput").fill("5000");
  await page.locator("#moneyBudgetForm button[type='submit']").click();
  await settle();
  check("budget updated", (await txt("#moneyBudgetValue")) === "\u20b95,000" && (await txt("#moneyBudgetNote")) === "\u20b92,499.5 left this month." && (await attr("#moneyBudgetMeter", "aria-valuenow")) === "50", await txt("#moneyBudgetNote"));
  check("budget toast", (await txt("#toastMsg")) === "Monthly budget set to \u20b95,000.", await txt("#toastMsg"));

  console.log("\n[money] Income, undo and safety");
  await page.locator('[data-money-type="income"]').click();
  await settle();
  check("income switches label, categories and submit", (await txt("#moneyWhoLabel")) === "Received by" && (await txt("#moneySubmitLabel")) === "Add income" && (await chipLabels("#moneyCategories")).join("|") === "Salary|Freelance|Gift|Refund|Other");
  await addEntry({ amount: "10000", title: "Salary", who: "poppy" });
  check("income total formatted", (await txt("#moneyIncome")) === "\u20b910,000", await txt("#moneyIncome"));
  check("income does not change spending", (await txt("#moneySpent")) === "\u20b92,500.5");
  check("two entries listed", (await txt("#moneyCount")) === "2 entries" && (await count("#moneyList .money-row")) === 2);
  const incomeRow = page.locator("#moneyList .money-row", { hasText: "Salary" });
  check("income row marks plus and owner", (await incomeRow.locator(".money-row-amount").innerText()) === "+\u20b910,000" && (await incomeRow.locator(".money-row-amount").getAttribute("class")).includes("is-income") && (await incomeRow.innerText()).includes("Salary \u00b7 Poppy"));
  check("income toast", (await txt("#toastMsg")) === "Income added: \u20b910,000." && (await visible("#toastUndo")), await txt("#toastMsg"));
  await page.locator('[data-money-type="expense"]').click();
  await settle();
  check("expense restores labels and default category", (await txt("#moneyWhoLabel")) === "Paid by" && (await txt("#moneySubmitLabel")) === "Add expense" && (await attr('[data-money-category="Groceries"]', "aria-pressed")) === "true");

  await page.locator('[data-money-remove][aria-label="Remove Weekly groceries"]').click();
  await settle();
  check("removing an entry updates totals", (await txt("#moneySpent")) === "\u20b90" && (await txt("#moneyCount")) === "1 entry" && (await txt("#moneyBudgetNote")) === "\u20b95,000 left this month.");
  check("remove toast offers undo", (await txt("#toastMsg")) === "Entry removed." && (await visible("#toastUndo")));
  await page.locator("#toastUndo").click();
  await settle();
  check("undo restores the entry", (await txt("#moneySpent")) === "\u20b92,500.5" && (await txt("#moneyCount")) === "2 entries" && (await count("#moneyList .money-row")) === 2);

  await addEntry({ type: "expense", amount: "5", title: "<img src=x onerror=\"window.__xss=1\">", category: "Fun", who: "tany" });
  check("entry name is rendered as text, not markup", (await count("#moneyList img")) === 0 && (await txt("#moneyList")).includes("<img src=x") && (await page.evaluate(() => window.__xss)) === undefined);
  check("custom category and owner are saved", (await txt("#moneyList")).includes("Fun \u00b7 Tany") && (await txt("#moneySpent")) === "\u20b92,505.5", await txt("#moneySpent"));
  await page.locator("#toastUndo").click();
  await settle();
  check("undo also removes the test entry", (await txt("#moneySpent")) === "\u20b92,500.5" && (await count("#moneyList .money-row")) === 2);

  console.log("\n[money] Currency, months and persistence");
  await page.locator("#moneyCurrency").selectOption("USD");
  await settle();
  check("currency switches every figure and sign", (await txt("#moneySpent")) === "$2,500.5" && (await txt("#moneyIncome")) === "$10,000" && (await txt("#moneyBudgetValue")) === "$5,000" && (await page.locator("#money [data-fin-sign]").evaluateAll((els) => els.every((el) => el.textContent === "$"))));
  check("currency toast", (await txt("#toastMsg")) === "Currency set to USD.", await txt("#toastMsg"));
  await page.locator('[data-money-step="-1"]').click();
  await settle();
  check("previous month is empty", (await txt("#moneyMonth")) === "November 2026" && (await txt("#moneySpent")) === "$0" && (await txt("#moneyIncome")) === "$0" && (await visible("#moneyEmpty")) && (await count("#moneyList .money-row")) === 0);
  check("back-to-this-month control appears", await visible("#moneyThisMonth"));
  await page.locator("#moneyThisMonth").click();
  await settle();
  check("back to this month returns to December", (await txt("#moneyMonth")) === "December 2026" && !(await visible("#moneyThisMonth")) && (await txt("#moneySpent")) === "$2,500.5");
  await page.locator('[data-money-step="-1"]').click();
  await settle();
  await addEntry({ amount: "120", title: "Train pass", category: "Transport", who: "tany" });
  check("new entry always lands in the real current month", (await txt("#moneyMonth")) === "December 2026" && (await txt("#moneySpent")) === "$2,620.5" && (await txt("#moneyCount")) === "3 entries", await txt("#moneyMonth") + " / " + await txt("#moneySpent") + " / " + await txt("#moneyCount"));
  check("new entry row is complete", (await page.locator("#moneyList .money-row", { hasText: "Train pass" }).innerText()).replace(/\s+/g, " ").includes("Transport \u00b7 Tany") && (await txt("#moneyList")).includes("\u2212$120"));
  const savedAfterAdd = (await stored()).finance;
  check("new entry saved in current month sorted newest first", savedAfterAdd.entries[0].title === "Train pass" && savedAfterAdd.entries[0].date === "2026-12-27" && savedAfterAdd.currency === "USD" && savedAfterAdd.budget === 5000, JSON.stringify(savedAfterAdd.entries.map((e) => [e.title, e.date, e.at])));

  await boot("?view=poppy");
  check("ledger survives reload", (await txt("#moneyMonth")) === "December 2026" && (await txt("#moneySpent")) === "$2,620.5" && (await txt("#moneyIncome")) === "$10,000" && (await txt("#moneyBudgetValue")) === "$5,000" && (await count("#moneyList .money-row")) === 3 && (await page.locator("#moneyCurrency").inputValue()) === "USD");
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(200);
  await page.screenshot({ path: path.join(SHOTS, "money-desktop-poppy.png"), fullPage: true });

  console.log("\n[money] Shared ledger and navigation");
  await page.locator('.persona-btn[data-persona="tany"]').click();
  await page.waitForTimeout(500);
  check("Tany sees the same shared ledger", (await attr("html", "data-theme")) === "tany" && (await txt("#moneySpent")) === "$2,620.5" && (await txt("#moneyIncome")) === "$10,000" && (await count("#moneyList .money-row")) === 3);
  await page.evaluate(() => window.scrollTo(0, 300));
  await page.waitForTimeout(120);
  await page.locator('.nav-item[data-page="money"]').click();
  await page.waitForTimeout(500);
  const moneyNav = await page.evaluate(() => ({ y: Math.round(window.scrollY), page: document.body.dataset.page, hash: location.hash, top: Math.round(document.querySelector("#money").getBoundingClientRect().top) }));
  check("Money nav keeps its page active and returns to the top of the ledger", (await attr('.nav-item[data-page="money"]', "class")).includes("is-active") && moneyNav.page === "money" && moneyNav.hash === "#/money" && moneyNav.y < 5 && moneyNav.top > 0 && moneyNav.top < 250, JSON.stringify(moneyNav));
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(200);
  await page.screenshot({ path: path.join(SHOTS, "money-desktop-tany.png"), fullPage: true });

  console.log("\n[money] Corrupt and legacy saves");
  await page.evaluate((k) => {
    const s = JSON.parse(localStorage.getItem(k));
    s.finance = {
      currency: "XXX", month: "2026-99", budget: -50,
      entries: [
        { id: "ok1", title: "Valid snack", amount: 50, type: "expense", category: "Nope", who: "ghost", date: "2026-12-10", at: "09:00" },
        { id: "bad1", title: "Negative", amount: -5, type: "expense", category: "Fun", who: "us", date: "2026-12-10", at: "09:00" },
        { id: "bad2", title: "Zero", amount: 0, type: "expense", category: "Fun", who: "us", date: "2026-12-10", at: "09:00" },
        { id: "bad3", title: "   ", amount: 10, type: "expense", category: "Fun", who: "us", date: "2026-12-10", at: "09:00" },
        { id: "ok1", title: "Duplicate", amount: 999, type: "expense", category: "Fun", who: "us", date: "2026-12-10", at: "09:00" },
        { id: "ok2", title: "Refund", amount: 10, type: "income", category: "Refund", who: "poppy", date: "2026-12-11", at: "10:00" },
        "nonsense",
        null
      ]
    };
    localStorage.setItem(k, JSON.stringify(s));
  }, KEY);
  await boot("?view=tany");
  check("opening the ledger leaves the original save available", (await stored()).finance.currency === "XXX");
  await page.locator("#moneyCurrency").dispatchEvent("change");
  const cleaned = (await stored()).finance;
  check("bad finance data is sanitised", cleaned.currency === "INR" && cleaned.month === null && cleaned.budget === 0 && cleaned.entries.length === 2, JSON.stringify(cleaned));
  check("unknown category and owner fall back safely", cleaned.entries[1].title === "Valid snack" && cleaned.entries[1].category === "Other" && cleaned.entries[1].who === "us");
  check("valid rows sorted newest first", cleaned.entries[0].title === "Refund" && cleaned.entries[0].type === "income");
  check("cleaned ledger is what the page shows", (await txt("#moneyMonth")) === "December 2026" && (await page.locator("#moneyCurrency").inputValue()) === "INR" && (await txt("#moneySpent")) === "\u20b950" && (await txt("#moneyIncome")) === "\u20b910" && (await txt("#moneyBudgetValue")) === "\u2014" && (await count("#moneyList .money-row")) === 2 && (await txt("#moneyCount")) === "2 entries");
  await page.evaluate((k) => {
    const s = JSON.parse(localStorage.getItem(k));
    delete s.finance;
    localStorage.setItem(k, JSON.stringify(s));
  }, KEY);
  await boot("?view=poppy");
  check("older saves without finance load an empty ledger", (await txt("#moneySpent")) === "\u20b90" && (await txt("#moneyIncome")) === "\u20b90" && (await count("#moneyList .money-row")) === 0 && (await visible("#moneyEmpty")));

  console.log("\n[money] Mobile layout");
  await page.setViewportSize({ width: 390, height: 844 });
  await addEntry({ type: "expense", amount: "250", title: "Dinner with Poppy's parents at the new place", category: "Eating out", who: "us" });
  await addEntry({ type: "income", amount: "999999999999", title: "Big shared deposit for the new flat", category: "Gift", who: "poppy" });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(250);
  const mobile = await page.evaluate(() => {
    const root = document.querySelector("#money");
    const vw = document.documentElement.clientWidth;
    const offenders = [];
    root.querySelectorAll("*").forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && (r.right > vw + 0.5 || r.left < -0.5)) offenders.push((el.id || el.className || el.tagName) + ":" + Math.round(r.left) + "-" + Math.round(r.right));
    });
    return { scrollW: document.documentElement.scrollWidth, innerW: window.innerWidth, vw, offenders: offenders.slice(0, 8), sectionH: Math.round(root.getBoundingClientRect().height) };
  });
  check("no horizontal overflow at 390px", mobile.scrollW === mobile.innerW && mobile.offenders.length === 0, JSON.stringify(mobile));
  check("compact mobile totals remain readable", (await txt("#moneySpent")) === "\u20b9250" && (await txt("#moneyCount")) === "2 entries" && (await count("#moneyList .money-row")) === 2);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(200);
  await page.screenshot({ path: path.join(SHOTS, "money-mobile-poppy.png"), fullPage: true });
  check("no console or page errors during money run", errors.length === 0, errors.join(" | "));

  await context.close();
  await browser.close();
  console.log("\n============================================");
  console.log("MONEY RESULT: " + passed + " passed, " + failures.length + " failed");
  if (failures.length) { console.log(failures.join("\n")); process.exit(1); }
})().catch((error) => { console.error(error); process.exit(1); });
