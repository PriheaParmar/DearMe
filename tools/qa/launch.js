const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { chromium } = require("playwright-core");

const root = process.env.DEARME_QA_ROOT || path.resolve(__dirname, "../..");
const entry = pathToFileURL(path.join(root, "index.html")).href;
const key = "dearme-2027-v1";
const routes = ["today","planner","care","movement","mood","body","money","sleep","notes"];
const text = (page, selector) => page.locator(selector).textContent();
const saved = (page) => page.evaluate((name) => JSON.parse(localStorage.getItem(name)), key);
const open = (page, route, profile = "poppy") => page.goto(entry + "?view=" + profile + "#/" + route);
const click = (page, selector) => page.locator(selector).first().click();

async function rollover(browser, timezoneId, offset) {
  const context = await browser.newContext({timezoneId,offline:true,viewport:{width:390,height:850},reducedMotion:"reduce"});
  try {
    const page = await context.newPage();
    const at = (value) => new Date(value + offset);
    await page.clock.install({time:at("2026-12-31T23:56:00")});
    await open(page,"today");
    await click(page,"[data-add-ritual]");
    await page.locator('#ritualAdd [name="title"]').fill("Evening walk");
    await click(page,"#ritualAdd button[type=submit]");
    await click(page,'[data-check="ritual"]');
    await open(page,"care");
    await click(page,"#waterGlass");
    await click(page,"#proteinQuick button");
    await click(page,"#basicsList button");
    await click(page,"#checkinSave");
    await page.locator("#sleepBedInput").fill("22:55");
    await page.locator("#sleepBedInput").dispatchEvent("change");
    await page.locator("#sleepBedInput").fill("23:00");
    await page.locator("#sleepBedInput").dispatchEvent("change");
    await click(page,"#periodCard summary");
    await click(page,"#periodSave");
    await open(page,"care","tany");
    await click(page,"#waterGlass");
    await click(page,"#basicsList button");
    await open(page,"planner");
    await page.locator("#plannerQuickInput").fill("Dinner with Tany tomorrow at 7pm every week");
    await click(page,"#plannerQuickAdd");
    const before = await saved(page);
    const future = before.customEvents.filter((plan) => plan.date >= "2027-01-01");
    assert.ok(future.length > 1);
    assert.ok(future.every((plan) => plan.owner === "us" && plan.seriesId));
    assert.equal(before.wellness.poppy.logs.sleep.length,1);
    assert.equal(before.wellness.poppy.logs.sleep[0].actual,480);
    assert.equal(before.wellness.poppy.logs.checkin[0].date,"2026-12-31");
    await open(page,"care");
    await page.clock.fastForward(5*60*1000);
    assert.match(await text(page,".topbar-day"),/Friday,? 1 January/);
    assert.equal(await text(page,"#waterValue"),"0");
    assert.equal(await text(page,"#proteinValue"),"0");
    assert.equal(await text(page,"#basicsCount"),"0/4");
    assert.equal(await page.locator("#sleepDate").inputValue(),"2027-01-01");
    assert.equal(await page.locator("#periodDate").inputValue(),"2027-01-01");
    await page.reload();
    assert.equal(await text(page,"#waterValue"),"0");
    const after = await saved(page);
    assert.deepEqual(after.wellness.poppy.logs, before.wellness.poppy.logs);
    assert.deepEqual(after.wellness.tany.logs, before.wellness.tany.logs);
    assert.equal(after.wellness.tany.water,0);
    assert.equal(Object.keys(after.wellness.tany.checkedBasics.ids).length,0);
    assert.deepEqual(after.customEvents, before.customEvents);
    assert.deepEqual(after.rituals, before.rituals);
    assert.deepEqual(after.wellness.poppy.config, before.wellness.poppy.config);
    assert.deepEqual(after.dashboard, before.dashboard);
    assert.deepEqual(after.period, before.period);
    assert.equal(after.wellness.poppy.basicsHistory["2026-12-31"].vitamins,true);
    await open(page,"today");
    assert.equal(await page.locator('[data-check="ritual"]').getAttribute("aria-pressed"),"false");
    assert.equal(await page.locator(".anchor-week .is-on").count(),1);
    await open(page,"movement");
    await page.locator("#movementPhrase").fill("Walked 2.5 km in 30 minutes");
    await click(page,"#movementParseForm button");
    await click(page,"#movementSave");
    assert.equal((await saved(page)).wellness.poppy.logs.move[0].date,"2027-01-01");
    await open(page,"care","tany");
    assert.equal(await page.locator("#periodCard").isVisible(),false);
    assert.equal((await saved(page)).wellness.tany.logs.move.length,0);
    await open(page,"planner","tany");
    assert.match(await text(page,"#plannerAgenda"),/Dinner/);
  } finally { await context.close(); }
}

async function reminders(browser) {
  const context = await browser.newContext({timezoneId:"America/Los_Angeles",reducedMotion:"reduce"});
  try {
    const page = await context.newPage();
    await page.clock.setFixedTime(new Date("2027-03-14T07:00:00-07:00"));
    await open(page,"planner");
    await page.evaluate((name) => {
      const state = JSON.parse(localStorage.getItem(name));
      state.customEvents.push(
        {id:"dst",date:"2027-03-14",time:"09:00",title:"DST reminder",dur:"30 min",owner:"poppy",reminder:0},
        {id:"overnight",date:"2027-03-15",time:"00:05",title:"Shared overnight reminder",dur:"30 min",owner:"us",reminder:10}
      );
      localStorage.setItem(name,JSON.stringify(state));
    }, key);
    await page.reload();
    const fire = (time) => page.evaluate((time) => window.__dearmePlanner.checkReminders(Date.parse(time)), time);
    assert.deepEqual(await fire("2027-03-14T09:00:00-07:00"),["dst"]);
    assert.deepEqual(await fire("2027-03-14T09:00:20-07:00"),[]);
    assert.deepEqual(await fire("2027-03-14T23:56:00-07:00"),["overnight"]);
    await page.reload();
    assert.deepEqual(await fire("2027-03-14T09:00:30-07:00"),[]);
    await click(page,'[data-action="notifications"]');
    assert.match(await text(page,"#notificationList"),/DST reminder/);
    await open(page,"today","tany");
    await click(page,'[data-action="notifications"]');
    assert.doesNotMatch(await text(page,"#notificationList"),/DST reminder/);
    assert.match(await text(page,"#notificationList"),/Shared overnight reminder/);
    await click(page,'[data-action="read-all"]');
    assert.equal(await page.locator('[data-action="read-all"]').isDisabled(),true);
    await open(page,"today","poppy");
    await click(page,'[data-action="notifications"]');
    assert.equal(await page.locator('[data-action="read-all"]').isDisabled(),false);
  } finally { await context.close(); }
}

async function recovery(browser) {
  const context = await browser.newContext({viewport:{width:1440,height:900},reducedMotion:"reduce"});
  try {
    const page = await context.newPage();
    const second = await context.newPage();
    await page.clock.setFixedTime(new Date(2027,0,1,10));
    await second.clock.setFixedTime(new Date(2027,0,1,10));
    await open(page,"care");
    await open(second,"care");
    await click(page,"#waterGlass");
    await click(second,"#waterGlass");
    assert.match(await text(second,"#storageStatus"),/newer save.*unsaved/i);
    assert.equal((await saved(page)).wellness.poppy.logs.water.length,1);
    await second.close();
    await page.evaluate(() => {
      Storage.prototype.setItem = function () { throw new DOMException("test storage full","QuotaExceededError"); };
    });
    await click(page,"#waterGlass");
    assert.match(await text(page,"#toastMsg"),/unsaved/i);
    assert.equal((await saved(page)).wellness.poppy.logs.water.length,1);
    await page.reload();
    for (const profile of ["poppy","tany"]) {
      await open(page,"body",profile);
      await page.locator("#bpPhoto").setInputFiles(path.join(root,"public/brand/favicon.png"));
      await page.locator("#bpCaption").fill(profile+" private photo");
      await click(page,"#bpPhotoSave");
      await page.locator("#bpPhotos figure").waitFor();
    }
    await open(page,"money","poppy");
    await page.locator("#moneyAmount").fill("12.34");
    await page.locator("#moneyTitleInput").fill("Shared test expense");
    await click(page,"#moneySubmit");
    await click(page,'.profile-btn[data-action="settings"]');
    const pending = page.waitForEvent("download");
    await click(page,"#backupExport");
    const download = await pending;
    const original = await fs.readFile(await download.path());
    const payload = JSON.parse(original);
    assert.equal(payload.photos.length,2);
    assert.equal(payload.state.finance.entries.length,1);
    assert.equal(payload.state.wellness.poppy.logs.water.length,1);
    await click(page,'#settingsModal [data-action="reset"]');
    await click(page,"#resetCancelBtn");
    assert.equal((await saved(page)).finance.entries.length,1);
    await click(page,'#settingsModal [data-action="reset"]');
    await click(page,"#resetConfirmBtn");
    await page.waitForFunction(() => document.querySelector("#toastMsg").textContent === "Everything cleared.");
    assert.equal((await saved(page)).finance.entries.length,0);
    await click(page,'.profile-btn[data-action="settings"]');
    await page.locator("#backupFile").setInputFiles({name:"bad.json",mimeType:"application/json",buffer:Buffer.from("{}")});
    await page.waitForFunction(() => document.querySelector("#backupStatus").textContent.includes("valid"));
    page.once("dialog",(dialog) => dialog.accept());
    await page.locator("#backupFile").setInputFiles({name:"backup.json",mimeType:"application/json",buffer:original});
    await page.waitForFunction(() => document.querySelector("#backupStatus").textContent === "Backup restored.");
    await page.reload();
    assert.equal((await saved(page)).finance.entries.length,1);
    await click(page,'.profile-btn[data-action="settings"]');
    await page.evaluate(() => {
      Storage.prototype.setItem = function () { throw new DOMException("test storage full","QuotaExceededError"); };
    });
    page.once("dialog",(dialog) => dialog.accept());
    await page.locator("#backupFile").setInputFiles({name:"backup.json",mimeType:"application/json",buffer:original});
    await page.waitForFunction(() => document.querySelector("#backupStatus").textContent.includes("unsaved"));
    await page.reload();
    assert.equal((await saved(page)).finance.entries.length,1);
    for (const profile of ["poppy","tany"]) {
      await open(page,"body",profile);
      const albums = page.locator("#bpPhotos figure");
      await albums.first().waitFor();
      assert.equal(await albums.count(),1);
      assert.match(await albums.first().textContent(),new RegExp(profile+" private photo"));
    }
  } finally { await context.close(); }
}

async function layout(browser) {
  for (const width of [320,390,1440]) {
    const context = await browser.newContext({viewport:{width,height:900},offline:true,reducedMotion:"reduce"});
    try {
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror",(error) => errors.push(error.message));
      for (const profile of ["poppy","tany"]) {
        for (const route of routes) {
          await open(page,route,profile);
          assert.equal(await page.locator("body").getAttribute("data-page"),route);
          assert.equal(await page.locator("html").getAttribute("data-theme"),profile);
          assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),true,profile+" "+route+" "+width);
          assert.doesNotMatch(await page.title(),/2027/);
          assert.equal(await page.locator(".brand-year,.foot-year,.env-stamp i").count(),0);
          if (route === "today") {
            const sections = await page.locator("#main > [data-page]:visible").evaluateAll((items) => items.map((item) => item.dataset.page));
            assert.deepEqual(sections,["today","today"]);
            for (const selector of [".hero","#timeline","#rituals"]) assert.equal(await page.locator(selector).isVisible(),true);
            assert.match(await text(page,"#timelineList"),/Nothing here/);
            assert.match(await text(page,"#ritualList"),/No anchors yet/);
          }
        }
      }
      assert.deepEqual(errors,[]);
    } finally { await context.close(); }
  }
}

async function trackerEditing(browser) {
  const context = await browser.newContext({offline:true,viewport:{width:390,height:900},reducedMotion:"reduce"});
  try {
    const page = await context.newPage();
    await page.clock.setFixedTime(new Date(2027,0,1,12));
    for (const profile of ["poppy","tany"]) {
      await open(page,"care",profile);
      await click(page,"#waterGlass");
      await click(page,"#waterReset");
      assert.equal(await text(page,"#waterValue"),"0");
      await click(page,"#toastUndo");
      assert.equal(await text(page,"#waterValue"),"250");
      await click(page,"#proteinQuick button");
      await click(page,"#proteinReset");
      assert.equal(await text(page,"#proteinValue"),"0");
      await click(page,"#toastUndo");
      await click(page,"#careCustomizeBtn");
      await page.locator("#careCustomName").fill("Stretch breaks");
      await page.locator("#careCustomType").selectOption("counter");
      await page.locator("#careCustomTarget").fill("3");
      await click(page,'#careCustomForm button[type="submit"]');
      await page.keyboard.press("Escape");
      await click(page,"[data-custom-add]");
      assert.equal(await text(page,"[data-custom-figure]"),"1");
      await click(page,"#careCustomizeBtn");
      page.once("dialog",(dialog) => dialog.accept());
      await click(page,"[data-care-custom-del]");
      assert.equal((await saved(page)).wellness[profile].config.custom.length,0);
      await page.keyboard.press("Escape");
      if (profile === "poppy") {
        await click(page,"#periodCard summary");
        await click(page,"#periodSave");
        await page.locator("#periodFlow").selectOption("Medium");
        await click(page,"#periodSave");
        assert.equal((await saved(page)).period[0].flow,"Medium");
        await click(page,"#periodRemove");
        assert.equal((await saved(page)).period.length,0);
        await click(page,"#toastUndo");
        assert.equal((await saved(page)).period.length,1);
      }
      await open(page,"movement",profile);
      await page.locator("#movementKm").fill("2.5");
      await page.locator("#movementMinutes").fill("30");
      await click(page,"#movementSave");
      await page.locator("#movementHistory").getByRole("button",{name:"Edit"}).click();
      await page.locator("#movementKm").fill("3");
      await click(page,"#movementSave");
      assert.match(await text(page,"#movementHistory"),/3 km/);
      await page.locator("#movementHistory").getByRole("button",{name:"Remove"}).click();
      assert.equal((await saved(page)).wellness[profile].logs.move.length,0);
      await click(page,"#movementUndo");
      assert.equal((await saved(page)).wellness[profile].logs.move.length,1);
      await page.reload();
      assert.match(await text(page,"#movementHistory"),/3 km/);
      await open(page,"notes",profile);
      await click(page,"#noteToggle");
      assert.equal(await page.locator("#noteToggle").getAttribute("aria-expanded"),"false");
      await click(page,"#noteToggle");
      assert.equal(await page.locator("#noteToggle").getAttribute("aria-expanded"),"true");
    }
    const records = await saved(page);
    assert.notEqual(records.wellness.poppy.logs.move[0].id, records.wellness.tany.logs.move[0].id);
  } finally { await context.close(); }
}

async function dashboard(browser) {
  const context = await browser.newContext({offline:true,viewport:{width:390,height:900},reducedMotion:"reduce"});
  try {
    const page = await context.newPage();
    await page.clock.setFixedTime(new Date(2027,0,1,12));
    const order = () => page.locator("#todayWidgets > [data-dash-widget]").evaluateAll((nodes) => nodes.map((node) => node.dataset.dashWidget));
    const defaults = ["rhythm-anchors","care","upcoming","shared"];
    await open(page,"today","poppy");
    assert.deepEqual(await order(),defaults);
    await click(page,'[data-dash-care-quick="water"]');
    await click(page,'[data-dash-care-quick="protein"]');
    await click(page,'[data-dash-care-quick="move"]');
    await click(page,'[data-dash-mood-pick="4"]');
    await click(page,'[data-dash-care-quick="basics"]');
    const logged = (await saved(page)).wellness.poppy;
    assert.equal(logged.water,250);
    assert.ok(logged.protein > 0);
    assert.equal(logged.logs.move[0].km,0.5);
    assert.equal(logged.logs.move[0].min,0);
    assert.equal(logged.logs.mood[0].mood,4);
    assert.equal(logged.checkedBasics.ids.vitamins,true);
    await click(page,"#dashCustomizeBtn");
    await page.locator('[data-dash-vis="care"]').uncheck();
    await click(page,'[data-dash-up="shared"]');
    await page.keyboard.press("Escape");
    assert.equal(await page.locator("#todayCare").isHidden(),true);
    await page.reload();
    assert.deepEqual(await order(),["rhythm-anchors","care","shared","upcoming"]);
    assert.equal(await page.locator("#todayCare").isHidden(),true);
    await open(page,"today","tany");
    assert.deepEqual(await order(),defaults);
    assert.equal(await page.locator("#todayCare").isVisible(),true);
    assert.equal((await saved(page)).wellness.tany.water,0);
    await click(page,'[data-dash-care-quick="water"]');
    assert.equal((await saved(page)).wellness.tany.water,250);
    await open(page,"today","poppy");
    await click(page,"#dashCustomizeBtn");
    await click(page,"#dashResetBtn");
    await page.keyboard.press("Escape");
    assert.deepEqual(await order(),defaults);
    assert.equal(await page.locator("#todayCare").isVisible(),true);
  } finally { await context.close(); }
}

(async () => {
  const browser = await chromium.launch({headless:true,executablePath:"C:/Program Files/Google/Chrome/Application/chrome.exe"});
  try {
    for (const [timezone,offset] of [["Asia/Kolkata","+05:30"],["America/Los_Angeles","-08:00"]]) {
      await rollover(browser,timezone,offset);
      console.log("New Year rollover passed in "+timezone);
    }
    await reminders(browser);
    console.log("DST, overnight reminder, deduplication and profile visibility passed");
    await recovery(browser);
    console.log("Storage conflict, quota error, confirmations and backup round trip passed");
    await trackerEditing(browser);
    console.log("Care, Cycle, Movement and letter flows passed for the applicable profiles");
    await dashboard(browser);
    console.log("Dashboard quick logs and per-profile organization passed");
    await layout(browser);
    console.log("48 offline route/profile/viewport combinations passed");
  } finally { await browser.close(); }
})().catch((error) => { console.error(error); process.exitCode=1; });
