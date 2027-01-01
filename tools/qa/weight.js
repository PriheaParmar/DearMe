const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { chromium } = require("playwright-core");

const entry = pathToFileURL(path.resolve(__dirname, "../../index.html")).href;
const image = fs.readFileSync(path.resolve(__dirname, "../../public/brand/favicon.png"));
const key = "dearme-2027-v1";

async function check(browser, width) {
  const context = await browser.newContext({viewport:{width,height:950},reducedMotion:"reduce"});
  try {
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror",(error) => errors.push(error.message));
    await page.clock.setFixedTime(new Date(2027,0,20,10,40));
    await page.addInitScript((name) => {
      if (!localStorage.getItem(name)) localStorage.setItem(name, JSON.stringify({
        schema:2, view:"poppy", profileSetup:{profile:"poppy"}, wellness:{poppy:{logs:{}}}
      }));
    },key);
    const node = (selector) => page.locator(selector);
    const text = (selector) => node(selector).textContent();
    const click = (selector) => node(selector).click();
    const fill = (selector,value) => node(selector).fill(value);
    const state = () => page.evaluate((name) => JSON.parse(localStorage.getItem(name)),key);
    const openTestProfile = async (profile) => {
      await page.evaluate(({name,profile}) => {
        const saved = JSON.parse(localStorage.getItem(name));
        saved.view = profile;
        saved.profileSetup = {profile};
        localStorage.setItem(name,JSON.stringify(saved));
      },{name:key,profile});
      await page.goto(entry+"?view="+profile+"#/body");
    };
    const reading = async (phrase) => {
      await fill("#bpEntry",phrase);
      await click("#bpSave");
    };
    await page.goto(entry+"?view=poppy#/care");
    await node("#bpQuickValue").waitFor();
    await page.evaluate((name) => {
      const state = JSON.parse(localStorage.getItem(name));
      const logs = state.wellness.poppy.logs;
      logs.weight = [10,11,12,13,14,15,16,17,18].map((day) => ({id:"w"+day,kind:"weight",kg:60+day/10,date:"2027-01-"+day,at:"07:00"}));
      const date = (day) => "2027-01-"+day;
      logs.sleep = logs.weight.map((_,i) => ({id:"sleep"+i,date:date(i+10),bed:1380,wake:330+i*10,awake:0,actual:390+i*10}));
      logs.protein = logs.weight.map((_,i) => ({id:"protein"+i,date:date(i+10),amount:60+i}));
      logs.move = logs.weight.map((_,i) => ({id:"run"+i,date:date(i+10),km:2+i/10}));
      logs.water = logs.weight.map((_,i) => ({id:"water"+i,date:date(i+10),ml:400+i*50}));
      state.period = logs.weight.map((item,i) => ({date:item.date,flow:["Light","Medium","Heavy"][i%3]}));
      localStorage.setItem(name,JSON.stringify(state));
    },key);
    await page.reload();
    await page.goto(entry+"?view=poppy#/today");
    await node("#bpDashboardLog").waitFor();
    assert.match(await text("#bpQuickValue"),/61.8 kg/);
    await click("#bpDashboardLog");
    assert.equal(await node("#todayCareLog").isVisible(),true);
    assert.equal(await page.evaluate(() => document.activeElement.id),"bpQuickInput");
    await fill("#bpQuickInput","62.4 kg today at 9 am");
    await click("#bpQuickForm button");
    assert.equal(await node("#todayCareLog").isHidden(),true);
    assert.match(page.url(),/#\/today$/);
    assert.match(await text("#bpQuickValue"),/62.4 kg/);
    await click('.bp-card [data-care-open="body"]');
    await page.waitForURL(/#\/body$/);
    await node("#bpHistory li").first().waitFor();
    assert.match(await text("#bpValue"),/62.4 kg/);
    await click('[data-bp-days="7"]');
    assert.equal(await node("#bpTrend circle").count(),6);
    await click('[data-bp-days="90"]');
    assert.equal(await node("#bpTrend circle").count(),10);
    await node("#bpTrend circle").first().focus();
    assert.match(await text("#bpTrendDetail"),/daily average/);
    for (const metric of ["sleep","protein","water","move"]) {
      await node("#bpMetric").selectOption(metric);
      assert.match(await text("#bpCorrelationCopy"),/9 matched days.*1.00/);
    }
    await node("#bpMetric").selectOption("cycle");
    assert.match(await text("#bpCorrelationCopy"),/9 matched days.*flow intensity/);
    assert.equal(await node("#bpRings .bp-ring").count(),3);
    assert.match(await text("#bpReport"),/Weekly average/);

    await click('.bp-main-scale');
    assert.equal(await page.evaluate(() => document.activeElement.id),"bpEntry");
    await reading("19 kg");
    assert.match(await text("#bpStatus"),/between/);
    await reading("62.4 kg today at 9 am");
    assert.match(await text("#bpStatus"),/already exists/);
    await reading("Weighed 136.5 lb yesterday at 8:25 am");
    assert.match(await text("#bpStatus"),/saved/);
    assert.equal((await state()).wellness.poppy.logs.weight.find((item) => item.date === "2027-01-19").at,"08:25");
    await node("#bpUnits").selectOption("lb");
    assert.match(await text("#bpValue"),/137.6 lb/);
    await node('#bpHistory [data-bp-action="edit-weight"]').first().click();
    assert.equal(await node("#bpHistory #bpWeightForm").count(),1);
    await fill("#bpClothing","Sweater");
    await fill("#bpNote","After breakfast");
    await click("#bpSave");
    assert.match(await text("#bpHistory"),/Sweater.*After breakfast/);
    await node('#bpHistory [data-bp-action="delete-weight"]').first().click();
    assert.equal(await node("#bpHistory > li").count(),10);
    await click("#toastUndo");
    assert.equal(await node("#bpHistory > li").count(),11);

    await click('[data-bp-site="waist"]');
    await fill("#bpCm","74.5");
    await fill("#bpMeasureNote","Measured at home");
    await click("#bpMeasureSave");
    assert.match(await text("#bpMeasurements"),/74.5 cm/);
    await click('[data-bp-action="edit-measure"]');
    await fill("#bpCm","74.6");
    await click("#bpMeasureSave");
    assert.match(await text("#bpMeasurements"),/74.6 cm/);
    await click('[data-bp-action="delete-measure"]');
    await click("#toastUndo");
    assert.match(await text("#bpMeasurements"),/74.6 cm/);
    await node("#bpCompareB").selectOption("2027-01-20");
    assert.match(await text("#bpCompare"),/Waist · 74.6 cm/);
    await node("#bpGoal").selectOption("gain");
    await fill("#bpTarget","142");
    await node("#bpReminder").selectOption("7");
    await click("#bpGoalSave");
    assert.match(await text("#bpGoalProgress"),/142.0 lb reference/);
    await fill("#bpVictory","Walked with more energy");
    await click("#bpVictorySave");
    assert.match(await text("#bpVictories"),/more energy/);

    await page.route("http://127.0.0.1:11434/api/tags",(route) => route.fulfill({json:{models:[{name:"test-model",size:2000000}]}}));
    await page.route("http://127.0.0.1:11434/api/generate",(route) => {
      assert.doesNotMatch(route.request().postData(),/After breakfast|Sweater|Walked with/);
      return route.fulfill({json:{response:'{"question":"What helped you feel supported this week?"}'}});
    });
    await node(".bp-ollama summary").click();
    await fill("#bpModel","test-model");
    await click('[data-bp-action="reflect"]');
    await page.waitForFunction(() => document.querySelector("#bpReflection").textContent.includes("feel supported"));
    await fill("#bpModel","cloud-test-model");
    await click('[data-bp-action="reflect"]');
    assert.match(await text("#bpReflection"),/installed local model/);
    for (const [i,caption] of ["January check-in","Second check-in"].entries()) {
      await node("#bpPhoto").setInputFiles({name:"test.png",mimeType:"image/png",buffer:image});
      await fill("#bpCaption",caption);
      await fill("#bpPhotoDate","2027-01-"+(19+i));
      await click("#bpPhotoSave");
      await node("#bpPhotos figure").nth(i).waitFor();
    }
    assert.equal(await node("#bpPhotoCompare figure").count(),2);
    await node('#bpPhotos [data-bp-action="delete-photo"]').first().click();
    await page.waitForFunction(() => document.querySelectorAll("#bpPhotos figure").length === 1);
    await click("#toastUndo");
    await node("#bpPhotos figure").nth(1).waitFor();
    await page.reload();
    await node("#bpPhotos figure").nth(1).waitFor();
    assert.match(await text("#bpHistory"),/Sweater.*After breakfast/);
    assert.match(await text("#bpVictories"),/more energy/);
    assert.match(await text("#bpGoalProgress"),/142.0 lb/);
    assert.equal(await node("#bpReminder").inputValue(),"7");
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),true);
    const previews = process.env.DEARMEE_BODY_PREVIEWS;
    if (previews) {
      fs.mkdirSync(previews,{recursive:true});
      await page.evaluate(() => window.scrollTo({top:0,behavior:"instant"}));
      await page.screenshot({path:path.join(previews,width < 500 ? "mobile.png" : "desktop.png"),fullPage:true});
    }
    await node("#bpPrivacy").check();
    assert.equal(await node("#bpContent").isHidden(),true);
    await page.reload();
    assert.equal(await node("#bpContent").isHidden(),true);
    await openTestProfile("tany");
    assert.equal(await node("#bpPrivacy").isChecked(),false);
    assert.equal(await text("#bpValue"),"—");
    assert.equal(await node('#bpMetric option[value="cycle"]').evaluate((option) => option.hidden),true);
    assert.equal(await node("#bpPhotos figure").count(),0);
    await openTestProfile("poppy");
    await node("#bpPrivacy").uncheck();
    await node("#bpPhotos figure").nth(1).waitFor();
    await page.clock.setFixedTime(new Date(2027,0,28,11));
    await page.reload();
    assert.match(await text("#bpReminderCopy"),/If it’s useful/);
    await page.locator('.profile-btn[data-action="settings"]').click();
    await page.locator("#resetStartBtn").click();
    await page.locator("#resetConfirmBtn").click();
    await page.waitForFunction(() => document.querySelector("#toastMsg").textContent === "Everything cleared.");
    await page.reload();
    await page.waitForFunction(() => document.querySelector("#bpPhotos").textContent.includes("Add a photo"));
    assert.equal(await text("#bpValue"),"—");
    assert.deepEqual(errors,[]);
  } finally {
    await context.close();
  }
}

(async () => {
  const browser = await chromium.launch({headless:true,executablePath:"C:/Program Files/Google/Chrome/Application/chrome.exe"});
  try {
    for (const width of [390,1440]) {
      await check(browser,width);
      console.log(`Body Progress checks passed at ${width}px.`);
    }
  } finally { await browser.close(); }
})().catch((error) => { console.error(error); process.exitCode = 1; });
