const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { chromium } = require("playwright-core");

const entry = pathToFileURL(path.resolve(__dirname, "../../index.html")).href;
const storageKey = "dearme-2027-v1";
const previews = process.env.DEARME_FOCUS_SHOTS;

async function verify(browser, profile, width, reducedMotion) {
  const context = await browser.newContext({ offline: true, reducedMotion, viewport: { width, height: 900 } });
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(7000);
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    const at = new Date(2027, 0, 4, 10);
    await page.clock.install({ time: at });
    await page.clock.pauseAt(new Date(at.getTime() + 1000));
    await page.addInitScript(({ profile, key }) => {
      if (!localStorage.getItem(key)) {
        localStorage.setItem(key, JSON.stringify({ schema: 2, view: profile, profileSetup: { profile } }));
      }
      window.focusAudioTest = [];
      const start = AudioBufferSourceNode.prototype.start;
      const stop = AudioBufferSourceNode.prototype.stop;
      AudioBufferSourceNode.prototype.start = function (...args) {
        window.focusAudioTest.push({ action: "start", loop: this.loop, duration: this.buffer.duration });
        return start.apply(this, args);
      };
      AudioBufferSourceNode.prototype.stop = function (...args) {
        window.focusAudioTest.push({ action: "stop" });
        return stop.apply(this, args);
      };
    }, { profile, key: storageKey });
    await page.goto(entry + "#/focus");
    const find = selector => page.locator(selector);
    const click = selector => find(selector).click();
    const text = selector => find(selector).textContent();
    const color = selector => find(selector).evaluate(el => Number(el.style.getPropertyValue("--focus-color")));
    const saved = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)), storageKey);
    const clock = "#focusGardenClock";
    const scene = "#focusGardenScene";
    const full = "#focusFullscreen";
    const checkDesk = async (place, mode) => {
      const image = find(place + " .focus-room");
      assert.equal(await find(place + " [data-focus-world]").getAttribute("data-scene"), mode);
      assert.equal(await image.getAttribute("src"), `public/art/focus-desk-${mode}.webp`);
      await image.evaluate(image => image.decode());
    };
    const wind = find(scene + " .focus-vine-near");
    const tick = async ms => { await page.clock.fastForward(ms); await page.clock.fastForward(500); };
    const recordedAudio = () => page.evaluate(() => window.focusAudioTest);
    const weather = place => find(place + " [data-focus-weather]");
    const sound = place => find(place + " [data-focus-sound]");

    await checkDesk(scene, profile);
    assert.equal(await color(scene), 0);
    assert.equal(await text(clock), "25:00");
    assert.equal(await wind.evaluate(el => getComputedStyle(el).animationName), reducedMotion === "reduce" ? "none" : "focus-breeze");
    const controlPanel = "#focusGarden";
    await weather(controlPanel).selectOption("rain");
    assert.equal(await find(scene + " [data-focus-world]").getAttribute("data-weather"), "rain");
    assert.equal(await find(scene + " .focus-window-weather i").first().evaluate(el => getComputedStyle(el).animationName),
      reducedMotion === "reduce" ? "none" : "window-rain");
    assert.deepEqual(await recordedAudio(), []);
    await find("#focusGardenCompany").selectOption("together");
    await checkDesk(scene, "together");
    await find("#focusGardenMinutes").selectOption("15");
    await click("#focusOpenFull");
    await checkDesk(full, "together");
    const focusControls = find("#focusFullSetup select");
    const fieldRects = await focusControls.evaluateAll(fields => fields.map(field => {
      const {left,top,width} = field.getBoundingClientRect();
      return {left,top,width};
    }));
    assert.equal(fieldRects.length, 3);
    assert.ok(fieldRects.every((field,index) => field.left === fieldRects[0].left && field.width === fieldRects[0].width &&
      (!index || field.top > fieldRects[index - 1].top)));
    assert.equal(await weather(full).inputValue(), "rain");
    await weather(full).selectOption("snow");
    assert.equal(await weather(controlPanel).inputValue(), "snow");
    await weather(full).selectOption("wind");
    assert.equal(await find(full + " .focus-vine-near").evaluate(el => getComputedStyle(el).animationName),
      reducedMotion === "reduce" ? "none" : "focus-wind");
    await weather(full).selectOption("rain");
    await sound(full).selectOption("pink");
    await page.waitForFunction(() => window.focusAudioTest.length > 0, null, { polling: 100 });
    assert.deepEqual((await recordedAudio())[0], { action: "start", loop: true, duration: 12 });
    assert.equal(await sound(controlPanel).inputValue(), "pink");
    await sound(full).selectOption("brown");
    assert.deepEqual((await recordedAudio()).map(item => item.action), ["start","stop","start"]);
    assert.equal(await find("#focusFullCompany").inputValue(), "together");
    assert.equal(await find("#focusFullMinutes").inputValue(), "15");
    await checkDesk(full, "together");
    await click('#focusFullSetup button[type="submit"]');
    assert.equal((await saved()).plannerFocus.company, "together");
    await tick(450000);
    assert.ok(Math.abs(await color(full) - 0.5) < 0.01);
    await click("#focusFullPause");
    assert.equal((await recordedAudio()).at(-1).action, "stop");
    assert.equal(await wind.evaluate(el => getComputedStyle(el).animationPlayState), "paused");
    const paused = await color(full);
    const pausedClock = await text("#focusFullClock");
    await tick(120000);
    assert.equal(await color(full), paused);
    assert.equal(await text("#focusFullClock"), pausedClock);
    if (previews) {
      await find(full + " img").evaluateAll(images => Promise.all(images.map(image => image.decode())));
      await find(full).screenshot({ path: path.join(previews, "dear-me-focus-full-" + width + ".png") });
    }

    await click("#focusFullExit");
    assert.equal(await find(full).isHidden(), true);
    await page.reload();
    assert.equal(await color(scene), paused);
    assert.equal(await weather(controlPanel).inputValue(), "rain");
    assert.equal(await sound(controlPanel).inputValue(), "off");
    await checkDesk(scene, "together");
    assert.equal(await text("#focusGardenPause"), "Resume");
    await find(scene + " img").evaluateAll(async images => {
      await Promise.all(images.map(image => image.decode()));
    });
    if (previews) await find(scene).screenshot({ path: path.join(previews, "dear-me-focus-" + width + ".png") });
    await click("#focusGardenPause");
    await tick(450000);
    assert.equal((await saved()).plannerFocus, null);
    const history = (await saved()).littleHome.focus;
    assert.equal(history.length, 1);
    assert.equal(history[0].who, profile);
    assert.equal(history[0].ms, 900000);
    assert.equal(history[0].target, 900000);
    assert.equal(await color(scene), 1);
    assert.match(await text("#focusGardenStage"), /Full colour/);
    await find("#focusGardenCompany").selectOption("solo");
    await click('#focusGardenSetup button[type="submit"]');
    assert.equal(await color(scene), 0);
    await checkDesk(scene, profile);
    assert.equal((await saved()).plannerFocus.company, "solo");
    await click("#focusGardenStop");
    await page.goto(entry + "#/planner");
    await find("#plannerQuickInput").fill("Read chapter today at 2 pm for 45 minutes");
    await click("#plannerQuickAdd");
    const linked = (await saved()).customEvents.find(plan => plan.title === "Read chapter");
    assert.ok(linked);
    await page.goto(entry + "#/focus");
    await find("#focusGardenPlan").selectOption(linked.id);
    await find("#focusGardenCompany").selectOption("together");
    assert.equal(await text(clock), "45:00");
    await click('#focusGardenSetup button[type="submit"]');
    assert.equal((await saved()).plannerFocus.planId, linked.id);
    assert.equal((await saved()).plannerFocus.company, "together");
    assert.equal(await text("#focusGardenSession"), linked.title);
    await page.goto(entry + "#/today");
    const pose = find("#heroPose");
    const poseImage = find("#heroMain");
    const original = await poseImage.getAttribute("src");
    const poses = new Set([original]);
    for (let i = 0; i < 5; i++) {
      if (i === 2) await pose.press("Enter");
      else if (i === 3) await pose.press("Space");
      else await pose.click();
      await poseImage.evaluate(image => image.decode());
      poses.add(await poseImage.getAttribute("src"));
    }
    assert.equal(poses.size, 6);
    assert.equal(await text("#poseCount"), "6 / 6");
    await pose.click();
    assert.equal(await poseImage.getAttribute("src"), original);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    assert.deepEqual(errors, []);
    console.log(`Focus weather, audio, timer and all six greeting poses passed for ${profile} at ${width}px.`);
  } finally {
    await context.close();
  }
}

(async () => {
  const browser = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe" });
  try {
    await verify(browser, "poppy", 1440, "no-preference");
    await verify(browser, "tany", 390, "reduce");
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
