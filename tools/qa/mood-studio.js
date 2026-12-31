const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs");
const { pathToFileURL } = require("node:url");
const { chromium } = require("playwright-core");

const entry = pathToFileURL(path.resolve(__dirname, "../../index.html")).href;

async function checkView(browser, width) {
  const context = await browser.newContext({ viewport: { width, height: 950 }, reducedMotion: "reduce" });
  try {
    const page = await context.newPage();
    const errors = [];
    let ollamaCalls = 0;
    page.on("pageerror", (error) => errors.push(error.message));
    await page.clock.install({ time: new Date(2027, 0, 5, 10) });
    // Exercise the browser integration without requiring the developer's local model.
    await page.route("http://127.0.0.1:11434/api/tags", (route) => route.fulfill({ json: { models: [{ name: "test-model", size: 2000000 }] } }));
    await page.route("http://127.0.0.1:11434/api/generate", async (route) => {
      ollamaCalls++;
      assert.match(route.request().postData(), /Another private entry/);
      await route.fulfill({ json: { response: JSON.stringify({ tags: ["Tender", "Made up tag"] }) } });
    });
    await page.goto(entry + "?view=poppy#/mood");
    assert.deepEqual(errors, []);
    await page.locator("#msFaces button").nth(3).click();
    await page.locator("#msEnergy").selectOption("4");
    await page.locator("#msScreen").fill("35");
    await page.locator("#msJournal").fill("I felt anxious but also grateful.");
    await page.locator("#msAnalyze").click();
    await page.getByRole("button", { name: "Add Anxious", exact: true }).click();
    await page.getByRole("button", { name: "Work", exact: true }).click();
    await page.locator("#msSave").click();
    assert.match(await page.locator("#msHistory").innerText(), /Good.*energy 4\/5/);
    assert.match(await page.locator("#msHistory").innerText(), /Anxious.*Work/);
    assert.equal(ollamaCalls, 0);

    await page.locator("#msJournal").fill("Another private entry");
    await page.getByText("Optional Ollama analysis", { exact: true }).click();
    await page.locator("#msModel").fill("test-model");
    await page.locator("#msOllama").click();
    await page.getByRole("button", { name: "Add Tender", exact: true }).click();
    assert.equal(ollamaCalls, 1);
    assert.equal(await page.getByRole("button", { name: "Add Made up tag" }).count(), 0);
    await page.locator("#msSave").click();
    assert.match(await page.locator("#msRecap").innerText(), /2 check-ins across 1/);
    assert.match(await page.locator("#msCorrelations").innerText(), /Screen time · 1 matched days/);
    assert.equal(await page.locator("#msGraph > div").count(), 7);
    assert.equal(await page.locator("#msMosaic button").count(), 31);
    await page.locator("#msPrevious").click();
    assert.equal(await page.locator("#msMonth").innerText(), "December 2026");
    await page.locator("#msNext").click();

    await page.locator("#msComfort").fill("Sit by the window");
    await page.locator("#msToolkitForm button").click();
    await page.locator("#msShare").check();
    await page.locator("#msSupport").selectOption("Company");
    await page.locator("#msBreathe").click();
    assert.match(await page.locator("#msBreathGuide").innerText(), /in gently/);
    await page.clock.fastForward(4100);
    assert.match(await page.locator("#msBreathGuide").innerText(), /out gently/);
    await page.locator("#msBreathe").click();
    await page.locator("#msPlan").click();
    assert.equal(await page.locator("#addName").inputValue(), "A reset break");
    assert.equal(await page.locator("#addPlanDuration").inputValue(), "20 min");
    await page.keyboard.press("Escape");
    await page.reload();
    assert.match(await page.locator("#msToolkit").innerText(), /Sit by the window/);
    await page.locator("#msHistory .ms-history-row button").first().click();
    assert.equal(await page.locator("#msJournal").inputValue(), "Another private entry");
    await page.locator("#msCancel").click();
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);

    if (process.env.DEARMEE_MOOD_PREVIEWS) {
      const output = process.env.DEARMEE_MOOD_PREVIEWS;
      fs.mkdirSync(output, { recursive: true });
      await page.locator("#moodStudio").screenshot({ path: path.join(output, width < 600 ? "mobile.png" : "desktop.png") });
    }

    await page.locator('.persona-btn[data-persona="tany"]').click();
    assert.match(await page.locator("#msPartner").innerText(), /Company/);
    assert.doesNotMatch(await page.locator("#msPartner").innerText(), /private entry|anxious/i);
    assert.equal(await page.locator("#msJournal").inputValue(), "");
    assert.equal(await page.locator("#msHistory .ms-history-row").count(), 0);
    await page.locator("#msBack").click();
    await page.locator('[data-well-mood="4"]').click();
    await page.locator("#moodQuickEnergy").evaluate((input) => {
      input.value = "2"; input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await page.locator("#moodSave").click();
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("dearme-2027-v1")));
    assert.equal(saved.wellness.tany.logs.mood[0].energy, 2);
    assert.equal(saved.wellness.poppy.logs.mood.length, 2);
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
}

(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe" });
  try {
    for (const width of [390, 1440]) {
      await checkView(browser, width);
      console.log(`Mood Studio checks passed at ${width}px.`);
    }
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
