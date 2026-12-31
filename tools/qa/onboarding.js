const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { chromium } = require("playwright-core");

const entry = pathToFileURL(path.resolve(__dirname, "../../index.html")).href;
const storageKey = "dearme-2027-v1";
const coupleSpace = "https://dear-me-couple.mintyhyssop256.chatgpt.site";
const visibility = { state: "visible" };
const january = new Date(2027, 0, 8, 23, 55);

async function verify(browser, { profile, width }) {
  const context = await browser.newContext({ viewport: { width, height: 850 }, reducedMotion: "reduce" });
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(7000);
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.clock.install({ time: january });
    await page.clock.pauseAt(new Date(2027, 0, 8, 23, 56));
    await page.goto(entry);
    const find = selector => page.locator(selector);
    const click = selector => find(selector).click();
    const text = selector => find(selector).innerText();
    const saved = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)), storageKey);
    const choose = role => click(`.setup-role[data-role="${role}"]`);
    const next = () => click("#onboardingNext");
    const partner = profile === "poppy" ? "tany" : "poppy";
    const name = profile === "poppy" ? "Poppy Rose" : "Tany";

    await find("#onboarding").waitFor(visibility);
    assert.equal(await page.getByRole("radio", { name: "Tany", exact: true }).count(), 1);
    const backdrop = await find("#onboarding").evaluate((element) => {
      const style = getComputedStyle(element, "::backdrop");
      return { image: style.backgroundImage, motion: style.animationName };
    });
    assert.match(backdrop.image, /repeating-linear-gradient/);
    assert.equal(backdrop.motion, "none");
    if (process.env.DEARME_SETUP_SHOTS && width > 1000) {
      await page.screenshot({ path: path.join(process.env.DEARME_SETUP_SHOTS, "dear-me-onboarding-desktop.png") });
    }
    assert.equal(await find("#main").isVisible(), false);
    assert.equal(await find(".persona-switch").count(), 0);
    await next();
    assert.match(await text("#onboardingIssue"), /Choose your profile/);
    await click("#onboardingInvite summary");
    await find("#onboardingLink").fill("https://example.org/join?code=bad");
    await click("#onboardingInviteForm button");
    assert.match(await text("#onboardingInviteIssue"), /complete Dear Me invite link/);
    await click("#onboardingInvite summary");
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    await choose(profile);
    if (profile === "poppy") await find("#onboardingName").fill(name);
    await next();
    await click("#onboardingSuggest");
    await find('[name="lunchTime"]').fill("13:15");
    await find('[name="weekendWake"]').fill("08:30");
    if (process.env.DEARME_SETUP_SHOTS && width === 390) {
      await page.screenshot({ path: path.join(process.env.DEARME_SETUP_SHOTS, "dear-me-onboarding-mobile.png") });
    }
    await next();
    await click('#onboardingAnchors label:has([value="read"]) span');
    await page.getByRole("textbox", { name: "Custom anchor 1" }).fill("Write a postcard");
    await click("#onboardingAddAnchor");
    await page.getByRole("textbox", { name: "Custom anchor 2" }).fill("Water the plants");
    await click("#onboardingAddAnchor");
    await page.getByRole("textbox", { name: "Custom anchor 3" }).fill("Remove me");
    await page.getByRole("button", { name: "Remove custom anchor 3" }).click();
    if (profile === "poppy") {
      await find('[name="weight"]').fill("4");
      await next();
      assert.match(await text("#onboardingIssue"), /between 20 and 500 kg/);
      assert.equal((await saved())?.profileSetup ?? null, null);
      await find('[name="weight"]').fill("138");
      await find('[name="weightUnit"]').selectOption("lb");
    }
    await next();
    await find('#timelineList [data-routine-row="wake"]').waitFor(visibility);
    assert.equal(await find("#onboarding").isHidden(), true);
    assert.equal(await find("html").getAttribute("data-theme"), profile);
    assert.equal(await text("#activeProfileName"), name);
    assert.equal(await find(".active-profile").count(), 1);
    assert.match(await text("#heroName"), new RegExp(name));
    const state = await saved();
    assert.equal(state.profileSetup.profile, profile);
    assert.equal(state.wellness[profile].logs.weight.length, profile === "poppy" ? 1 : 0);
    assert.equal(state.wellness[partner].logs.weight.length, 0);
    assert.equal(state.wellness[profile].logs.sleep.length, 0);
    assert.equal(state.rituals[profile].length, 3);
    assert.equal(state.rituals[partner].length, 0);
    assert.match(await text("#ritualList"), /Read 10 pages/);
    assert.match(await text("#ritualList"), /Write a postcard/);
    assert.match(await text("#ritualList"), /Water the plants/);
    assert.doesNotMatch(await text("#ritualList"), /Remove me/);
    assert.equal(await find('#ritualList [data-check="ritual"]').first().getAttribute("aria-pressed"), "false");

    await page.goto(entry + "#/planner");
    await find("#plannerQuickInput").fill("Rhythm order test today 9am");
    await click("#plannerQuickAdd");
    await page.goto(entry + "#/today");
    const titles = await find("#timelineList .tl-row h3").allTextContents();
    assert.equal(titles.length, 7);
    assert.match(titles[2], /Bath or shower/);
    assert.match(titles[3], /Rhythm order test/);
    assert.match(titles[4], /Lunch/);
    assert.equal(await find("#dailyRoutineList").count(), 0);
    await click('[data-routine-tick="wake"]');
    await find('#ritualList [data-check="ritual"]').first().click();
    assert.equal(await find('[data-routine-tick="wake"]').getAttribute("aria-pressed"), "true");
    await find("#dailyWakeToday").fill("09:00");
    await click("#dailyRoutineAdjust [type=submit]");
    assert.match(await text('[data-routine-row="brush"] time'), /9:10 am/i);
    assert.match(await text('[data-routine-row="lunch"] time'), /1:15 pm/i);
    const persisted = await saved();
    await page.goto(entry + "?view=" + partner + "#/today");
    assert.equal(await find("html").getAttribute("data-theme"), profile);
    assert.equal(await find("#onboarding").isHidden(), true);
    assert.deepEqual((await saved()).profileSetup, persisted.profileSetup);

    await page.clock.fastForward(5 * 60 * 1000);
    assert.equal(await find('[data-routine-tick="wake"]').getAttribute("aria-pressed"), "false");
    assert.match(await text('[data-routine-row="wake"] time'), /8:30 am/i);
    assert.match(await text('[data-routine-row="brush"] time'), /8:40 am/i);
    assert.equal((await saved()).profileSetup.completed["2027-01-08"][0], "wake");

    await click(".active-profile");
    assert.match(await text("#onboardingPartner"), profile === "poppy" ? /Invite Tany/ : /Invite Poppy/);
    assert.equal(await find("#onboardingPartner").getAttribute("href"), coupleSpace + "/app#/notes");
    await click("#editPersonalSetup");
    assert.equal(await find("#onboardingRoles").isHidden(), true);
    await next();
    await next();
    await click('#onboardingAnchors label:has([value="read"]) span');
    await find('[name="customAnchor"]').fill("Write a postcard");
    await next();
    assert.equal((await saved()).rituals[profile].length, 3);
    await click("#settingsModal [data-close]");
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    assert.deepEqual(errors, []);
    console.log(`Onboarding, single profile, routine, rollover and persistence verified for ${profile} at ${width}px.`);
  } finally {
    await context.close();
  }
}

async function inviteHandoff(browser) {
  const context = await browser.newContext();
  try {
    const page = await context.newPage();
    const valid = coupleSpace + "/join?code=" + "a".repeat(64);
    await context.route(valid, route => route.fulfill({ contentType: "text/html", body: "<h1>Invitation destination</h1>" }));
    await page.goto(entry);
    await page.locator("#onboardingInvite summary").click();
    await page.locator("#onboardingLink").fill(valid);
    await page.locator("#onboardingInviteForm button").click();
    await page.waitForURL(valid);
    assert.match(await page.locator("h1").innerText(), /Invitation destination/);
    console.log("Paste-in invitation opens the signed-in Couple Space destination.");
  } finally {
    await context.close();
  }
}

async function previousSave(browser) {
  const context = await browser.newContext({ reducedMotion: "reduce" });
  try {
    const page = await context.newPage();
    await page.clock.setFixedTime(new Date(2027, 0, 8, 11));
    await page.addInitScript(key => {
      if (localStorage.getItem(key)) return;
      localStorage.setItem(key, JSON.stringify({
        schema: 2, view: "tany",
        customEvents: [
          { id: "personal-plan", date: "2027-01-08", time: "12:00", dur: "30 min", owner: "tany", title: "Tany’s old plan" },
          { id: "other-plan", date: "2027-01-08", time: "13:00", dur: "30 min", owner: "poppy", title: "Poppy’s old plan" }
        ]
      }));
    }, storageKey);
    await page.goto(entry + "#/today");
    await page.locator("#onboarding").waitFor(visibility);
    assert.equal(await page.locator('input[name="profile"][value="tany"]').isChecked(), true);
    for (let i = 0; i < 3; i++) await page.locator("#onboardingNext").click();
    assert.match(await page.locator("#timelineList").innerText(), /Tany’s old plan/);
    assert.doesNotMatch(await page.locator("#timelineList").innerText(), /Poppy’s old plan/);
    const state = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), storageKey);
    assert.equal(state.customEvents.length, 2);
    const imported = {
      format: "dear-me-backup", version: 1, photos: [],
      state: { ...state, view: "poppy", profileSetup: { profile: "poppy", name: "Poppy" } }
    };
    await page.locator(".active-profile").click();
    page.once("dialog", dialog => dialog.accept());
    await page.locator("#backupFile").setInputFiles({
      name: "dear-me-backup.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(imported))
    });
    await page.waitForFunction(() => document.getElementById("backupStatus").textContent.startsWith("Backup restored."));
    const restored = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), storageKey);
    assert.equal(restored.view, "tany");
    assert.equal(restored.profileSetup.profile, "tany");
    assert.deepEqual(restored.customEvents, state.customEvents);
    console.log("Existing plans and profile binding preserved through onboarding and backup restore.");
  } finally {
    await context.close();
  }
}

(async function main() {
  const browser = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe" });
  try {
    await verify(browser, { profile: "poppy", width: 1440 });
    await verify(browser, { profile: "tany", width: 390 });
    await verify(browser, { profile: "poppy", width: 320 });
    await previousSave(browser);
    await inviteHandoff(browser);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
