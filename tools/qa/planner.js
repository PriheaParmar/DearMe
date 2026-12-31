const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { chromium } = require("playwright-core");

const url = pathToFileURL(path.resolve(__dirname, "../../index.html")).href;
const key = "dearme-2027-v1";
const chrome = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const today = "2027-01-04";
const tomorrow = "2027-01-05";

function plan(id, title, date, time, owner) {
  return { id, title, date, time, owner, dur: "30 min" };
}

async function checkPlanner(browser, width) {
  const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
  try {
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.clock.setFixedTime(new Date(2027, 0, 4, 10, 40));
    await page.addInitScript(({ key, plans }) => {
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ schema: 2, customEvents: plans }));
    }, { key, plans: [
      plan("archive", "Archived plan", undefined, "12:30", "poppy"),
      plan("today", "Morning work", today, "09:00", "poppy"),
      plan("unfinished", "Yesterday’s walk", "2027-01-03", "15:00", "poppy"),
      plan("shared", "Lunch", tomorrow, "12:00", "us"),
      plan("later", "Weekly meeting", "2027-01-12", "12:30", "us"),
      plan("partner", "Tany’s private focus time", tomorrow, "11:30", "tany"),
    ] });
    // The Planner lives on its own routed page; Today (timeline, hero art) stays a separate page.
    await page.goto(url + "?view=poppy#/planner");

    const agenda = page.locator("#plannerAgenda");
    const saved = () => page.evaluate((storageKey) => JSON.parse(localStorage.getItem(storageKey)), key);
    const chooseDate = (date) => page.locator(`[data-planner-date="${date}"]`).click();
    // Route changes by hash keep working at 320px where the sidebar is hidden behind the mobile tabs.
    const go = async (pg) => { await page.evaluate((name) => { location.hash = "#/" + name; }, pg); await page.waitForTimeout(480); };
    assert.equal(await page.locator("body").getAttribute("data-page"), "planner");
    assert.equal(await page.evaluate(() => location.hash), "#/planner");
    assert.equal(await page.locator("#week").isVisible(), true);
    assert.equal(await page.locator("#timeline").isVisible(), false);
    assert.equal(await page.locator("#weekDays button").count(), 7);
    assert.match(await page.locator("#timelineList").innerText(), /Morning work/);
    assert.match(await agenda.innerText(), /Morning work/);
    assert.doesNotMatch(await page.locator("#timelineList").innerText(), /Archived plan/);
    assert.match(await page.locator("#plannerCarryover").innerText(), /Yesterday/);

    // Weeks run Monday to Sunday: from Mon 4 Jan, 27 Dec sits two weeks back.
    await page.locator("[data-planner-step='-1']").click();
    await page.locator("[data-planner-step='-1']").click();
    await chooseDate("2026-12-27");
    assert.match(await agenda.innerText(), /Archived plan/);
    assert.equal((await saved()).customEvents.find((p) => p.id === "archive").date, "2026-12-27");

    await page.locator("[data-planner-today]").click();
    await chooseDate(tomorrow);
    assert.match(await agenda.innerText(), /Lunch/);
    assert.doesNotMatch(await agenda.innerText(), /private focus/);
    await page.locator("[data-planner-mode='month']").click();
    assert.equal(await page.locator("#plannerPeriod").textContent(), "January 2027");
    assert.equal(await page.locator("#weekDays button").count(), 35);
    await page.locator("[data-planner-step='1']").click();
    assert.equal(await page.locator("#plannerPeriod").textContent(), "February 2027");
    await page.locator("[data-planner-step='-1']").click();
    await chooseDate(tomorrow);
    await page.locator("[data-planner-add]").click();
    assert.equal(await page.locator("#addPlanDate").inputValue(), tomorrow);
    await page.locator("#addName").fill("Bring a book");
    await page.locator("[data-clock-time='12:00']").click();
    assert.match(await page.locator("#addPlanConflict").innerText(), /overlaps another plan/);
    await page.locator("#addFindTime").click();
    const firstSlot = page.locator("#addPlanSuggestions button").first();
    assert.notEqual(await firstSlot.textContent(), "12:00 pm");
    await firstSlot.click();
    assert.equal(await page.locator("#addPlanConflict").isVisible(), false);
    await page.locator("#addPlanRepeat").selectOption("4");
    await page.locator("#addTimeWindow").selectOption("afternoon");
    await page.locator("#addFindTime").click();
    assert.equal(await page.locator("#addSuggestionStatus").textContent(), "Open times for all selected dates");
    assert.equal(await firstSlot.textContent(), "1:00 pm");
    await firstSlot.click();
    await page.locator("#addForm button[type='submit']").click();
    assert.match(await agenda.innerText(), /Bring a book/);
    assert.doesNotMatch(await page.locator("#timelineList").innerText(), /Bring a book/);
    const occurrences = (await saved()).customEvents.filter((p) => p.title === "Bring a book");
    assert.deepEqual(occurrences.map((p) => p.date), ["2027-01-05", "2027-01-12", "2027-01-19", "2027-01-26"]);
    assert(occurrences.every((p) => p.owner === "poppy" && p.seriesId === occurrences[0].seriesId));

    await page.reload();
    assert.equal(await page.locator("body").getAttribute("data-page"), "planner");
    assert.equal(await page.evaluate(() => location.hash), "#/planner");
    assert.equal(await page.locator("[data-planner-mode='month']").getAttribute("aria-pressed"), "true");
    assert.match(await agenda.innerText(), /Bring a book/);
    await chooseDate("2027-01-12");
    await page.getByRole("button", { name: "Edit Bring a book" }).click();
    await page.locator("#addName").fill("Book club");
    await page.locator("#addEditFollowing").check();
    await page.locator("#addForm button[type='submit']").click();
    await chooseDate("2027-01-19");
    assert.match(await agenda.innerText(), /Book club/);
    await chooseDate(tomorrow);
    assert.match(await agenda.innerText(), /Bring a book/);

    await page.locator("[data-planner-today]").click();
    await page.getByRole("button", { name: "Move to today" }).click();
    assert.equal(await page.locator("#addPlanDate").inputValue(), today);
    await page.locator("#addForm button[type='submit']").click();
    assert.match(await page.locator("#timelineList").innerText(), /Yesterday/);
    assert.equal((await saved()).customEvents.find((p) => p.id === "unfinished").date, today);

    await page.locator('.persona-btn[data-persona="tany"]').click();
    // The hero art lives on Today; switching view on the Planner page keeps the Planner open.
    assert.equal(await page.locator("body").getAttribute("data-page"), "planner");
    assert.equal(await page.locator("html").getAttribute("data-theme"), "tany");
    await go("today");
    assert.equal(await page.locator("body").getAttribute("data-page"), "today");
    const hero = page.locator("#heroMain");
    const expectedPoses = ["tany-peace.png", "tany-laptop.png", "tany-coffee.webp", "tany-stretch.webp", "tany-headphones.webp", "tany-stand.png"];
    for (const pose of expectedPoses) {
      await hero.press("Enter");
      assert((await hero.getAttribute("src")).endsWith(pose));
      await hero.evaluate((image) => image.decode());
    }
    assert.equal(await page.locator("#poseCount").textContent(), "1 / 6");
    await go("planner");
    assert.equal(await page.locator("body").getAttribute("data-page"), "planner");
    await chooseDate(tomorrow);
    assert.doesNotMatch(await agenda.innerText(), /Bring a book/);
    await page.locator("[data-planner-add]").click();
    await page.locator("#addTime").fill("11:30");
    assert.match(await page.locator("#addPlanConflict").innerText(), /overlaps another plan/);
    await page.keyboard.press("Escape");
    // The quick-add modal on the Planner page returns to Today cleanly at the end.
    assert.equal(await page.locator("body").getAttribute("data-page"), "planner");
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
}

(async () => {
  const browser = await chromium.launch({ executablePath: chrome, headless: true });
  try {
    for (const width of [320, 390, 1440]) {
      await checkPlanner(browser, width);
      console.log(`Planner checks passed at ${width}px.`);
    }
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
