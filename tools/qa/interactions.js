/* End-to-end interaction checks for Dear Me (Playwright + local Chrome). */
const path = require("path");
const { chromium } = require("playwright-core");

const ROOT = path.resolve(__dirname, "..", "..");
const URL = "file:///" + ROOT.replace(/\\/g, "/") + "/index.html";
const OUT = path.join(ROOT, "screenshots");
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";

let passed = 0;
const failures = [];
function check(name, cond, detail) {
  if (cond) { passed += 1; console.log("  PASS  " + name); }
  else { failures.push(name + (detail ? " — " + detail : "")); console.log("  FAIL  " + name + (detail ? " — " + detail : "")); }
}

(async () => {
  const browser = await chromium.launch({ executablePath: CHROME, headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1024 } });
  const page = await ctx.newPage();
  await page.clock.setFixedTime(new Date(2026, 11, 27, 10, 40));
  const errors = [];
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("pageerror", (e) => errors.push("PAGEERROR " + e.message));

  const txt = (sel) => page.locator(sel).first().evaluate((el) => el.textContent.replace(/\s+/g, " ").trim());
  const allTxt = (sel) => page.locator(sel).evaluateAll((els) => els.map((el) => el.textContent).join(" ").replace(/\s+/g, " ").trim());
  const count = (sel) => page.locator(sel).count();
  const attr = (sel, name) => page.locator(sel).first().getAttribute(name);
  const stored = () => page.evaluate(() => JSON.parse(localStorage.getItem("dearme-2027-v1") || "{}"));
  // A brand-new install now boots to a blank day: no plans or anchors. Sections 1–16 exercise the full sample day, so they seed a save in
  // the old sample-day format (schema 1) and let the app's migration load it.
  const fresh = async (query) => {
    const q = new URLSearchParams(String(query || "").replace(/^\?/, "")).get("view");
    const view = q === "tany" ? "tany" : "poppy";
    await page.goto("about:blank");
    await page.goto(URL + (query || ""), { waitUntil: "load" });
    await page.evaluate((v) => {
      try {
        localStorage.setItem("dearme-2027-v1", JSON.stringify({
          view: v, day: "sun",
          checks: {
            events: { e1: true, e2: true, e3: true, e4: false, e5: false, e6: false, e7: false, e8: false },
            rituals: {
              poppy: { "p-stretch": true, "p-read": true, "p-water": true, "p-phone": false, "p-gratitude": false },
              tany: { "t-walk": true, "t-deep": true, "t-inbox": true, "t-move": false, "t-sleep": false }
            }
          },
          customEvents: [], edits: {}, bellRead: false, reduceMotion: false
        }));
      } catch (e) {}
    }, view);
    await page.goto("about:blank");
    await page.goto(URL + (query || ""), { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(350);
  };
  // A truly blank install: clears everything the way a new browser would see it.
  const freshBlank = async (query) => {
    await page.goto("about:blank");
    await page.goto(URL + (query || ""), { waitUntil: "load" });
    await page.evaluate(() => { try { localStorage.removeItem("dearme-2027-v1"); } catch (e) {} });
    await page.goto("about:blank");
    await page.goto(URL + (query || ""), { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(350);
  };

  /* ---------------- 1. Initial Poppy view ---------------- */
  console.log("\n[1] Initial Poppy view");
  await fresh("?view=poppy");
  check("theme is poppy", (await attr("html", "data-theme")) === "poppy");
  check("hero name Poppy.", (await txt("#heroName")).trim() === "Poppy.");
  check("hero art is poppy-twirl", (await attr("#heroMain", "src")).includes("poppy-twirl.png"));
  check("only Poppy is drawn on Poppy's page (no Tany cut-out)", (await count(".hero-art .char")) === 1 && (await count("#heroMini")) === 0 && (await attr("#heroMain", "data-who")) === "poppy");
  check("hero copy is just the greeting (no note, message or subtitle)", (await count("#heroNote, #heroMsg, .note-arrow, #heroSub, .hero-sub")) === 0 && (await allTxt(".hero-copy-col")) === "Good morning, Poppy.");
  check("timeline rows have no subtitles (plain, split or custom)", (await count(".tl-text > p")) === 0 && (await count(".split-line em")) === 0 && !(await allTxt(".tl-row .tl-text")).includes("Poppy makes pancakes") && !(await allTxt(".tl-row .tl-text")).includes("The Midnight Library"));
  check("8 timeline rows", (await count(".tl-row")) === 8);
  check("no filter tabs, no timeline footer, no shared-rituals panel", (await count("[data-filter], .filter-tabs, .timeline-foot, #eventsDone, #eventsTotal, #sharedTotal, #usCard, .shared")) === 0);
  check("Poppy timeline eyebrow says Poppy's day", (await txt("#timelineEyebrow")).trim() === "Poppy’s day");
  const p3 = await txt('.tl-row[data-event="e3"]');
  check("Poppy page shows only Poppy's half of split plans", p3.includes("Read & journal") && !p3.includes("Inbox zero") && (await txt('.tl-row[data-event="e6"]')).includes("Watercolour in the park") && !(await txt("#timelineList")).includes("Build the side project"));
  check("Poppy page rows carry only Poppy's avatar", (await count(".tl-row .avatar-stack img")) === 8 && (await page.locator(".tl-row .avatar-stack img").evaluateAll((imgs) => imgs.every((i) => i.getAttribute("src").includes("avatar-poppy.jpg")))));
  check("Poppy timeline never mentions Tany", !(await allTxt(".tl-row .tl-main")).toLowerCase().includes("tany"));
  check("9 shared nodes incl. now line", (await count("#timelineList > *")) === 9);
  const order = await page.locator("#timelineList > *").evaluateAll((els) => els.map((el) => el.classList.contains("tl-now") ? "NOW" : el.dataset.event));
  check("now line sits between 09:30 and 11:00", order.join(",") === "e1,e2,e3,NOW,e4,e5,e6,e7,e8", order.join(","));
  check("next row is e4 highlighted", (await attr('.tl-row[data-event="e4"]', "class")).includes("is-next"));
  check("nav badge 3/8", (await txt("#navDone")).trim() === "3/8");
  check("hero primary label (always an invite to add)", (await txt("#heroPrimaryLabel")).trim() === "Add a plan");
  check("next card time/title", (await txt("#nextTime")).trim() === "11:00" && (await txt("#nextTitle")).trim() === "Sunday reset");
  check("ritual ring 3/5", (await txt("#ringCount")).trim() === "3/5");
  check("5 personal rituals", (await count("#ritualList .check-row")) === 5);
  check("poppy ritual present", (await txt("#ritualList")).includes("No phone until 9"));
  check("ritual foot text", (await txt("#ritualFoot")).trim() === "Two anchors to go.");
  check("shared-rituals panel is absent on the sample day too", (await count("#usCard, #usList, #usCount, #usFoot, #usConnect, [data-check=\"us\"]")) === 0);
  check("the active calendar date is today", (await attr(".week-day.is-active", "data-planner-date")) === "2026-12-27");
  check("week has 7 days", (await count(".week-day")) === 7);
  check("today's agenda is populated from dated plans", (await count("#plannerAgenda .planner-plan")) === 8);
  check("note eyebrow/title", (await txt("#noteEyebrow")).trim() === "A little note from Tany" && (await txt("#noteTitle")).trim() === "For you, Poppy");
  check("note sign", (await txt("#noteSign")).trim() === "all my love, T.");
  check("note avatar is Tany", (await attr("#noteAvatar", "src")).includes("avatar-tany.jpg"));
  check("profile avatar is Poppy", (await attr("#profileAvatar", "src")).includes("avatar-poppy.jpg"));
  await page.screenshot({ path: path.join(OUT, "poppy-1440.png") });

  /* ---------------- 2. Persona switch ---------------- */
  console.log("\n[2] Persona switch");
  await page.locator('.persona-btn[data-persona="tany"]').click();
  await page.waitForTimeout(750);
  check("theme switches to tany", (await attr("html", "data-theme")) === "tany");
  check("hero name Tany.", (await txt("#heroName")).trim() === "Tany.");
  check("hero art is tany-stand", (await attr("#heroMain", "src")).includes("tany-stand.png"));
  check("only Tany is drawn on Tany's page (no Poppy cut-out)", (await count(".hero-art .char")) === 1 && (await count("#heroMini")) === 0 && (await attr("#heroMain", "data-who")) === "tany" && (await attr("#heroMain", "src")).includes("tany-stand.png"));
  check("Tany hero copy is just the greeting too", (await count("#heroNote, #heroMsg, .note-arrow, #heroSub, .hero-sub")) === 0 && (await allTxt(".hero-copy-col")) === "Good morning, Tany.");
  check("Tany timeline rows have no subtitles", (await count(".tl-text > p")) === 0 && (await count(".split-line em")) === 0 && !(await allTxt(".tl-row .tl-text")).includes("Clear the week") && !(await allTxt(".tl-row .tl-text")).includes("Groceries"));
  check("tany rituals rendered", (await txt("#ritualList")).includes("Deep work block") && (await count("#ritualList .check-row")) === 5);
  check("tany ring 3/5", (await txt("#ringCount")).trim() === "3/5");
  check("tany note", (await txt("#noteTitle")).trim() === "For you, Tany" && (await txt("#noteText")).includes("Save me a seat at lunch"));
  check("tany note eyebrow", (await txt("#noteEyebrow")).trim() === "A little note from Poppy");
  check("tany sign", (await txt("#noteSign")).trim() === "yours, always. P.");
  check("tany note avatar Poppy", (await attr("#noteAvatar", "src")).includes("avatar-poppy.jpg"));
  check("profile avatar Tany", (await attr("#profileAvatar", "src")).includes("avatar-tany.jpg"));
  check("tany tab active", (await attr('.persona-btn[data-persona="tany"]', "class")).includes("is-active"));
  check("rituals section has no decorative subtitle", (await count("#ritualsSub, .section-sub")) === 0);
  check("localStorage view tany", (await stored()).view === "tany");
  check("URL carries view=tany", page.url().includes("view=tany"), page.url());
  check("document title updated", (await page.title()).includes("Tany"));
  check("timeline still 8 rows after switch", (await count(".tl-row")) === 8);
  check("Tany timeline eyebrow says Tany's day", (await txt("#timelineEyebrow")).trim() === "Tany’s day");
  check("Tany page shows only Tany's half of focus & journal", (await txt('.tl-row[data-event="e3"]')).includes("Inbox zero") && !(await txt('.tl-row[data-event="e3"]')).includes("Read & journal"));
  check("Tany page shows only Tany's half of creative hour", (await txt('.tl-row[data-event="e6"]')).includes("Build the side project") && !(await txt("#timelineList")).includes("Watercolour"));
  check("Tany page rows carry only Tany's avatar", (await count(".tl-row .avatar-stack img")) === 8 && (await page.locator(".tl-row .avatar-stack img").evaluateAll((imgs) => imgs.every((i) => i.getAttribute("src").includes("avatar-tany.jpg")))));
  check("Tany timeline never mentions Poppy", !(await allTxt(".tl-row .tl-main")).toLowerCase().includes("poppy"));
  await page.waitForTimeout(1500);
  await page.screenshot({ path: path.join(OUT, "tany-1440.png") });

  /* ---------------- 3. Personal timelines ---------------- */
  console.log("\n[3] Personal timelines (no filters)");
  check("Tany timeline has no filter tabs or footer", (await count(".filter-tabs, [data-filter], .timeline-foot")) === 0);
  check("Tany timeline has 8 rows and one now line", (await count(".tl-row")) === 8 && (await count(".tl-now")) === 1);
  check("next badge only on e4", (await txt('.tl-row[data-event="e4"]')).includes("Up next") && (await count(".tl-badge")) === 1 && !(await txt("#timelineList")).includes("Side by side"));
  check("no filter stored in state", (await stored()).filter === undefined);

  /* ---------------- 4. Timeline checks + hero next ---------------- */
  console.log("\n[4] Checking plans off");
  await page.locator("#heroPrimary").click();
  await page.waitForTimeout(300);
  check("hero primary opens the add form instead of ticking a plan", !(await page.locator("#addModal").evaluate((el) => el.hidden)) && !(await attr('.tl-row[data-event="e4"]', "class")).includes("is-done") && (await txt("#navDone")).trim() === "3/8");
  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);
  check("Esc closes the add form opened from the hero", await page.locator("#addModal").evaluate((el) => el.hidden));
  await page.locator('.tl-row[data-event="e4"] .tick').click();
  await page.waitForTimeout(150);
  check("ticking e4 marks it done", (await attr('.tl-row[data-event="e4"]', "class")).includes("is-done"));
  check("nav badge becomes 4/8", (await txt("#navDone")).trim() === "4/8");
  check("toast announces check-off", (await txt("#toast")).includes("Sunday reset") && (await attr("#toast", "class")).includes("is-on"));
  check("next moves to e5 Lunch", (await txt("#nextTitle")).trim() === "Lunch on the balcony" && (await txt("#nextTime")).trim() === "13:00");
  check("hero label stays an invite to add", (await txt("#heroPrimaryLabel")).trim() === "Add a plan");
  check("e5 marked is-next", (await attr('.tl-row[data-event="e5"]', "class")).includes("is-next"));
  await page.waitForTimeout(900);
  await page.screenshot({ path: path.join(OUT, "qa-after-primary.png") });

  // Toggle an event row tick directly (e2 -> off)
  await page.locator('.tl-row[data-event="e2"] .tick').click();
  await page.waitForTimeout(120);
  check("tick toggles e2 off", !(await attr('.tl-row[data-event="e2"]', "class")).includes("is-done"));
  check("nav badge 3/8 after unchecking", (await txt("#navDone")).trim() === "3/8");
  await page.locator('.tl-row[data-event="e2"] .tick').click();
  await page.waitForTimeout(120);
  check("tick toggles e2 back on", (await attr('.tl-row[data-event="e2"]', "class")).includes("is-done"));

  // Finish all
  for (const id of ["e5", "e6", "e7", "e8"]) {
    await page.locator(`.tl-row[data-event="${id}"] .tick`).click();
    await page.waitForTimeout(70);
  }
  check("all done: nav badge 8/8", (await txt("#navDone")).trim() === "8/8");
  check("all done: hero primary stays enabled as an invite to add", !(await page.locator("#heroPrimary").isDisabled()));
  check("all done: label", (await txt("#heroPrimaryLabel")).trim() === "Add a plan");
  check("all done: next card", (await txt("#nextTitle")).trim() === "All done for today" && (await txt("#nextKicker")).trim() === "Done");
  check("all done: toast copy", (await txt("#toast")).includes("All plans done."));
  await page.waitForTimeout(1100);
  await page.screenshot({ path: path.join(OUT, "qa-all-done.png") });

  /* ---------------- 5. Rituals ---------------- */
  console.log("\n[5] Rituals");
  check("tany ritual state starts at 3/5", (await txt("#ringCount")).trim() === "3/5");
  await page.locator('[data-check="ritual"][data-id="t-move"]').click();
  await page.waitForTimeout(150);
  check("tany ritual toggled on", (await attr('[data-check="ritual"][data-id="t-move"]', "aria-pressed")) === "true");
  check("tany ring 4/5", (await txt("#ringCount")).trim() === "4/5");
  check("tany foot one to go", (await txt("#ritualFoot")).trim() === "One anchor to go.");
  await page.locator('[data-check="ritual"][data-id="t-sleep"]').click();
  await page.waitForTimeout(200);
  check("tany ring 5/5", (await txt("#ringCount")).trim() === "5/5");
  check("tany all done foot", (await txt("#ritualFoot")).trim() === "All anchors kept.");
  const ringOffset = await page.locator("#ringFill").evaluate((el) => el.style.strokeDashoffset);
  check("ring offset 0 at full", Math.abs(parseFloat(ringOffset)) < 0.01, "offset=" + ringOffset);
  await page.locator('.persona-btn[data-persona="poppy"]').click();
  await page.waitForTimeout(500);
  check("poppy ritual independent (3/5)", (await txt("#ringCount")).trim() === "3/5");
  await page.locator('[data-check="ritual"][data-id="p-phone"]').click();
  await page.locator('[data-check="ritual"][data-id="p-gratitude"]').click();
  await page.waitForTimeout(200);
  check("poppy all rituals done", (await txt("#ringCount")).trim() === "5/5" && (await txt("#ritualFoot")).trim() === "All anchors kept.");

  /* ---------------- 6. Week strip (Planner page) ---------------- */
  console.log("\n[6] Week strip");
  await page.locator('.nav-item[data-page="planner"]').click();
  await page.waitForTimeout(450);
  check("Planner nav opens the Planner page with the week strip", (await attr("body", "data-page")) === "planner" && (await page.evaluate(() => location.hash)) === "#/planner" && (await page.locator("#week").isVisible()));
  await page.locator('[data-planner-date="2026-12-23"]').click();
  await page.waitForTimeout(150);
  check("Wednesday becomes active", (await attr(".week-day.is-active", "data-planner-date")) === "2026-12-23");
  check("an unplanned day has an empty agenda", (await allTxt("#plannerAgenda")) === "No plans for this day.");
  await page.locator("[data-planner-today]").click();
  await page.waitForTimeout(150);
  check("Planner today button returns to today's agenda", (await attr(".week-day.is-active", "data-planner-date")) === "2026-12-27" && (await count("#plannerAgenda .planner-plan")) === 8);
  await page.locator('.nav-item[data-page="today"]').click();
  await page.waitForTimeout(450);

  /* ---------------- 7. Add modal ---------------- */
  console.log("\n[7] Add to our day");
  await page.locator("#heroPrimary").click();
  await page.waitForTimeout(300);
  check("add modal opens", !(await page.locator("#addModal").evaluate((el) => el.hidden)) && !(await page.locator("#addModal").getAttribute("hidden")));
  check("name input focused", await page.evaluate(() => document.activeElement && document.activeElement.id === "addName"));
  check("default time 16:30", (await page.locator("#addExactTime").inputValue()) === "16:30");
  check("add modal has no note/subtitle field", (await count("#addMeta")) === 0 && !(await page.locator("#addForm").innerText()).includes("Little note"));
  check("Poppy gets the clock picker without an owner field", (await page.locator("#addDial").isVisible()) && !(await page.locator("#addSharedFields").isVisible()));
  await page.locator('#addForm button[type="submit"]').click();
  await page.waitForTimeout(120);
  check("empty name shows validation", !(await page.locator("#addError").evaluate((el) => el.hidden || el.hasAttribute("hidden"))), await page.locator("#addError").textContent());
  check("name input flagged invalid", (await attr("#addName", "class") || "").includes("is-invalid"));
  await page.screenshot({ path: path.join(OUT, "qa-add-modal-error.png") });
  await page.locator('[data-plan-idea="Walk for gelato"]').click();
  check("activity idea fills the plan name", (await page.locator("#addName").inputValue()) === "Walk for gelato");
  await page.locator("#addName").fill("Gelato walk");
  await page.getByRole("button", { name: "Hour 4", exact: true }).click();
  await page.getByRole("button", { name: "45 minutes", exact: true }).click();
  check("the clock updates the preview as you pick a time", (await txt("#addPreviewTime")) === "4:45 pm");
  check("error clears on input", await page.locator("#addError").evaluate((el) => el.hidden || el.hasAttribute("hidden")));
  await page.locator('#addForm button[type="submit"]').click();
  await page.waitForTimeout(500);
  check("add modal closes after submit", await page.locator("#addModal").evaluate((el) => el.hidden || el.hasAttribute("hidden")));
  check("custom event appears", (await count(".tl-row")) === 9);
  const customRow = page.locator(".tl-row", { hasText: "Gelato walk" });
  check("custom event row content is title + time only", (await customRow.count()) === 1 && (await customRow.innerText()).includes("16:45") && (await customRow.innerText()).includes("Gelato walk") && (await customRow.locator(".tl-text > p, .tl-text em").count()) === 0);
  const ids = await page.locator("#timelineList .tl-row").evaluateAll((els) => els.map((el) => el.dataset.event));
  check("custom event sorted by time (after 15:00, before 18:30)", ids.indexOf(ids.find((i) => i.startsWith("custom-"))) === 6, ids.join(","));
  check("custom event has delete button", (await customRow.locator(".tl-delete").count()) === 1);
  check("custom event shows Poppy's avatar", (await customRow.locator(".avatar-stack img").getAttribute("src")).includes("avatar-poppy.jpg"));
  check("Poppy's custom event adds a 9th row and updates her badge", (await count(".tl-row")) === 9 && (await txt("#navDone")).trim() === "8/9");
  check("add toast", (await txt("#toast")).includes("Plan added at 16:45."));
  await page.waitForTimeout(900);
  await page.screenshot({ path: path.join(OUT, "qa-custom-added.png") });

  // Poppy's personal plan must not appear on Tany's page
  await page.locator('.persona-btn[data-persona="tany"]').click();
  await page.waitForTimeout(700);
  check("Tany's page hides Poppy-only custom event", (await page.locator(".tl-row", { hasText: "Gelato walk" }).count()) === 0 && (await count(".tl-row")) === 8);
  check("Tany's badge counts only her 8 plans (8/8, not 9)", (await txt("#navDone")).trim() === "8/8", await txt("#navDone"));
  await page.locator('.persona-btn[data-persona="poppy"]').click();
  await page.waitForTimeout(700);
  check("back on Poppy's page her custom event returns (9 rows, 8/9)", (await page.locator(".tl-row", { hasText: "Gelato walk" }).count()) === 1 && (await count(".tl-row")) === 9 && (await txt("#navDone")).trim() === "8/9");

  // add a second event: Together at 10:00 (before now line)
  await page.locator('.persona-btn[data-persona="tany"]').click();
  await page.locator('#heroPrimary').click();
  await page.waitForTimeout(250);
  await page.locator("#addName").fill("Together tea");
  await page.locator("#addTime").fill("10:00");
  await page.locator('#addForm input[name="owner"][value="us"]').check({ force: true });
  await page.locator('#addForm button[type="submit"]').click();
  await page.waitForTimeout(450);
  await page.locator('.persona-btn[data-persona="poppy"]').click();
  const ids2 = await page.locator("#timelineList > *").evaluateAll((els) => els.map((el) => el.classList.contains("tl-now") ? "NOW" : el.dataset.event));
  check("10:00 shared event sorts before now line", ids2.indexOf("NOW") === 4 && ids2[3].startsWith("custom-"), ids2.join(","));
  check("shared custom event shows only its title (no default note)", (await page.locator(".tl-row", { hasText: "Together tea" }).innerText()).includes("Together tea") && !(await txt("#timelineList")).includes("A little something together"));
  check("totals now 10 rows", (await count(".tl-row")) === 10 && (await txt("#navDone")).trim() === "8/10");
  await page.locator('.persona-btn[data-persona="tany"]').click();
  await page.waitForTimeout(700);
  check("shared custom event also shows on Tany's page", (await page.locator(".tl-row", { hasText: "Together tea" }).count()) === 1 && (await count(".tl-row")) === 9);
  await page.locator('.persona-btn[data-persona="poppy"]').click();
  await page.waitForTimeout(700);

  // delete the Poppy custom event
  const gelato = page.locator(".tl-row", { hasText: "Gelato walk" });
  await gelato.hover();
  await page.waitForTimeout(150);
  await gelato.locator(".tl-delete").click();
  await page.waitForTimeout(200);
  check("delete removes custom event", (await page.locator(".tl-row", { hasText: "Gelato walk" }).count()) === 0);
  check("delete toast", (await txt("#toast")).includes("taken off the plan"));
  check("totals back to 9 rows", (await count(".tl-row")) === 9 && (await txt("#navDone")).trim() === "8/9");

  // reload persistence
  await page.reload({ waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(350);
  check("reload keeps poppy view (URL view param)", (await attr("html", "data-theme")) === "poppy");
  check("reload keeps custom event", (await page.locator(".tl-row", { hasText: "Together tea" }).count()) === 1);
  check("reload keeps checked state", (await txt("#navDone")).trim() === "8/9");
  check("reload keeps rituals", (await txt("#ringCount")).trim() === "5/5");

  /* ---------------- 8. Settings modal ---------------- */
  console.log("\n[8] Settings, gentle motion, reset");
  await page.locator('.sidebar [data-action="settings"]').click();
  await page.waitForTimeout(350);
  check("settings modal opens", !(await page.locator("#settingsModal").evaluate((el) => el.hidden)));
  check("active view card is poppy", (await attr('[data-settings-view="poppy"]', "class")).includes("is-active"));
  await page.screenshot({ path: path.join(OUT, "qa-settings.png") });
  await page.locator('[data-settings-view="tany"]').click();
  await page.waitForTimeout(500);
  check("settings switches view to tany", (await attr("html", "data-theme")) === "tany" && (await txt("#heroName")).trim() === "Tany.");
  check("settings card reflects tany", (await attr('[data-settings-view="tany"]', "class")).includes("is-active"));
  check("settings modal stays open while switching", !(await page.locator("#settingsModal").evaluate((el) => el.hidden)));
  // gentle toggle (click the visual switch inside the label)
  await page.locator('.switch-row .switch').click();
  await page.waitForTimeout(150);
  check("gentle motion class applied", (await attr("html", "class") || "").includes("gentle-motion"));
  check("gentle motion persisted", (await stored()).reduceMotion === true);
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(OUT, "qa-settings-tany.png") });
  await page.locator('.switch-row .switch').click();
  await page.waitForTimeout(100);
  check("gentle motion toggles back off", !((await attr("html", "class") || "").includes("gentle-motion")));
  // reset
  await page.locator('.settings-reset [data-action="reset"]').click();
  await page.locator("#resetConfirmBtn").click();
  await page.waitForTimeout(500);
  check("reset closes modal", await page.locator("#settingsModal").evaluate((el) => el.hidden));
  check("Start fresh clears every plan (0/0, empty state)", (await txt("#navDone")).trim() === "0/0" && (await count(".tl-row")) === 0 && (await count(".tl-empty")) === 1);
  check("Start fresh keeps active view tany", (await attr("html", "data-theme")) === "tany" && (await txt("#heroName")).trim() === "Tany.");
  check("Start fresh clears tany anchors (0/0)", (await txt("#ringCount")).trim() === "0/0" && (await count("#ritualList .check-item")) === 0);
  check("Start fresh leaves no shared-rituals panel", (await count("#usCard, #usList, #usCount")) === 0);
  check("Start fresh toast", (await txt("#toast")).includes("Everything cleared."));
  check("Start fresh resets hero to the first-plan prompt", (await txt("#heroPrimaryLabel")).trim() === "Add your first plan" && (await txt("#nextKicker")).trim() === "No plans yet");
  check("Start fresh clears the care log too", (await txt("#waterValue")).trim() === "0" && (await txt("#waterPct")).trim() === "0%" && (await txt("#proteinValue")).trim() === "0" && (await txt("#sleepValue")).trim() === "8h 00m" && (await txt("#sleepFoot")).trim() === "No sleep logged yet." && (await txt("#movementMiniProgress")).startsWith("0 /") && (await txt("#basicsCount")).trim() === "0/4" && (await count(".mood-pill.is-active, .basic-btn.is-done, .well-custom")) === 0 && (await txt("#wellShared")).trim() === "" );
  check("Start fresh stores both care logs blank", await page.evaluate(() => { const w = (JSON.parse(localStorage.getItem("dearme-2027-v1") || "{}").wellness) || {}; return !!w.poppy && !!w.tany && w.poppy.water === 0 && w.tany.protein === 0 && w.poppy.sleep === 0 && w.tany.basics.vitamins === false; }));

  /* ---------------- 9. Notifications ---------------- */
  console.log("\n[9] Notifications popover");
  await page.locator('[data-action="notifications"]').click();
  await page.waitForTimeout(300);
  check("popover opens", !(await page.locator("#notifPopover").evaluate((el) => el.hidden)));
  check("bell aria-expanded true", (await attr('[data-action="notifications"]', "aria-expanded")) === "true");
  check("empty bell has no unread badge", (await attr("#bellDot", "class")).includes("is-hidden"));
  check("no synthetic notifications persisted", (await stored()).notifications.length === 0);
  check("popover shows an empty state", (await txt(".notif-list")).includes("No notifications yet."));
  await page.screenshot({ path: path.join(OUT, "qa-notifications-tany.png") });
  check("mark all read is disabled for an empty bell", await page.locator('[data-action="read-all"]').isDisabled());
  await page.locator(".hero-title").click();
  await page.waitForTimeout(200);
  check("clicking outside closes popover", await page.locator("#notifPopover").evaluate((el) => el.hidden));

  /* ---------------- 10. Command palette ---------------- */
  console.log("\n[10] Command palette");
  await page.keyboard.press("Control+k");
  await page.waitForTimeout(300);
  check("Ctrl+K opens palette", !(await page.locator("#paletteModal").evaluate((el) => el.hidden)));
  check("palette input focused", await page.evaluate(() => document.activeElement && document.activeElement.id === "paletteInput"));
  check("palette lists 13 commands", (await count(".palette-item")) === 13);
  await page.keyboard.type("poppy");
  await page.waitForTimeout(200);
  check("palette filters to Poppy commands", (await count(".palette-item")) >= 1 && (await txt("#paletteResults")).toLowerCase().includes("poppy"));
  check("filtered count is 2", (await count(".palette-item")) === 2, String(await count(".palette-item")));
  await page.screenshot({ path: path.join(OUT, "qa-palette.png") });
  await page.keyboard.press("Enter");
  await page.waitForTimeout(650);
  check("Enter runs switch to Poppy", (await attr("html", "data-theme")) === "poppy" && (await txt("#heroName")).trim() === "Poppy.");
  check("palette closed after run", await page.locator("#paletteModal").evaluate((el) => el.hidden));
  await page.keyboard.press("Control+k");
  await page.waitForTimeout(250);
  await page.keyboard.type("zzzz");
  await page.waitForTimeout(150);
  check("palette empty state", (await count(".palette-empty")) === 1);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(250);
  check("Esc closes palette", await page.locator("#paletteModal").evaluate((el) => el.hidden));
  await page.keyboard.press("Control+k");
  await page.waitForTimeout(250);
  await page.keyboard.type("add");
  await page.waitForTimeout(150);
  check("palette 'add' puts Add to our day first", (await count(".palette-item")) >= 1 && (await txt(".palette-item")).includes("Add to our day"));
  await page.keyboard.press("Enter");
  await page.waitForTimeout(400);
  check("palette runs Add action", !(await page.locator("#addModal").evaluate((el) => el.hidden)));
  // Esc + backdrop + focus restore
  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);
  check("Esc closes add modal", await page.locator("#addModal").evaluate((el) => el.hidden));
  check("focus restored to opener (search/add triggers)", await page.evaluate(() => !!document.activeElement && document.activeElement !== document.body));
  await page.locator('#heroPrimary').click();
  await page.waitForTimeout(300);
  await page.locator("#addModal").click({ position: { x: 12, y: 12 } });
  await page.waitForTimeout(250);
  check("backdrop click closes add modal", await page.locator("#addModal").evaluate((el) => el.hidden));
  await page.locator('#heroPrimary').click();
  await page.waitForTimeout(300);
  // focus trap: Tab from last wraps to first
  await page.locator('#addForm button[type="submit"]').focus();
  await page.keyboard.press("Tab");
  await page.waitForTimeout(80);
  check("Tab wraps inside modal (focus trap)", await page.evaluate(() => !!document.activeElement.closest("#addModal")));
  await page.keyboard.press("Escape");
  await page.waitForTimeout(250);

  /* ---------------- 11. Sidebar navigation: each area is its own routed page ---------------- */
  console.log("\n[11] Sidebar navigation (routed pages)");
  const pageState = () => page.evaluate(() => {
    const shown = (sel) => { const el = document.querySelector(sel); if (!el) return false; const r = el.getBoundingClientRect(); return getComputedStyle(el).display !== "none" && r.width > 0 && r.height > 0; };
    const foot = document.querySelector(".page-foot").getBoundingClientRect();
    return {
      hash: location.hash, page: document.body.dataset.page, title: document.title, y: Math.round(window.scrollY),
      shown: { hero: shown(".hero"), timeline: shown("#timeline"), rituals: shown("#rituals"), week: shown("#week"), wellness: shown("#wellness"), money: shown("#money"), note: shown("#note"), foot: shown(".page-foot") },
      nav: Array.from(document.querySelectorAll(".nav-item.is-active")).map((el) => el.dataset.page).join(","),
      current: Array.from(document.querySelectorAll(".nav-item[aria-current='page']")).map((el) => el.dataset.page).join(","),
      mobile: Array.from(document.querySelectorAll(".mobile-nav .is-active")).map((el) => el.dataset.page).join(","),
      footTop: Math.round(foot.top)
    };
  });
  const onlyPage = (st, key) => st.shown[key] && st.shown.foot && Object.keys(st.shown).every((k) => k === key || k === "foot" || st.shown[k] === false);
  const sidebarPages = [
    ["planner", "week", "Planner", "qa-page-planner-poppy.png"],
    ["care", "wellness", "Everyday care", "qa-page-care-poppy.png"],
    ["money", "money", "Money", "qa-page-money-poppy.png"],
    ["notes", "note", "Little notes", "qa-page-notes-poppy.png"]
  ];
  for (const [pg, key, label, shot] of sidebarPages) {
    await page.locator(`.nav-item[data-page="${pg}"]`).click();
    await page.waitForTimeout(500);
    const st = await pageState();
    check(label + " opens its own page at #/" + pg, st.page === pg && st.hash === "#/" + pg && st.title === "Dear Me \u2014 Poppy\u2019s " + label, JSON.stringify({ page: st.page, hash: st.hash, title: st.title }));
    check(label + " page shows only its section, full width, from the top, with the footer beneath", onlyPage(st, key) && st.y < 5 && st.footTop > 200, JSON.stringify({ shown: st.shown, y: st.y, footTop: st.footTop }));
    check(label + " nav item is the only active one", st.nav === pg && st.current === pg && st.mobile === pg, `${st.nav} / ${st.current} / ${st.mobile}`);
    if (pg === "money") check("Money page shows the full ledger straight away (no collapsed disclosure)", (await page.locator("#moneyForm").isVisible()) && (await page.locator(".money-summary").isVisible()) && (await count("#moneyList")) === 1 && (await page.locator("#moneyEmpty").isVisible() || (await count("#moneyList .money-row")) > 0) && (await count("#money .dashboard-disclosure, #note .dashboard-disclosure")) === 0);
    await page.screenshot({ path: path.join(OUT, shot) });
  }
  await page.locator('.nav-item[data-page="today"]').click();
  await page.waitForTimeout(500);
  const homeState = await pageState();
  check("Today returns to the dashboard: greeting, rhythm and anchors only", homeState.page === "today" && homeState.hash === "#/today" && homeState.shown.hero && homeState.shown.timeline && homeState.shown.rituals && homeState.shown.foot && !homeState.shown.week && !homeState.shown.wellness && !homeState.shown.money && !homeState.shown.note && homeState.y < 5, JSON.stringify(homeState));
  // History: browser Back / Forward move between pages and scroll to the top.
  await page.locator('.nav-item[data-page="money"]').click();
  await page.waitForTimeout(450);
  await page.locator('.nav-item[data-page="planner"]').click();
  await page.waitForTimeout(450);
  await page.goBack();
  await page.waitForTimeout(500);
  const backState = await pageState();
  check("browser Back returns to the Money page", backState.page === "money" && backState.hash === "#/money" && onlyPage(backState, "money") && backState.nav === "money", JSON.stringify({ page: backState.page, hash: backState.hash }));
  await page.goForward();
  await page.waitForTimeout(500);
  const fwdState = await pageState();
  check("browser Forward returns to the Planner page", fwdState.page === "planner" && fwdState.hash === "#/planner" && onlyPage(fwdState, "week") && fwdState.y < 5, JSON.stringify({ page: fwdState.page, hash: fwdState.hash }));
  await page.locator(".brand").click();
  await page.waitForTimeout(500);
  const brandState = await pageState();
  check("brand link opens Today from another page", brandState.page === "today" && brandState.hash === "#/today" && brandState.shown.hero && brandState.shown.timeline, JSON.stringify({ page: brandState.page, hash: brandState.hash }));

  /* ---------------- 12. Query param + persisted view ---------------- */
  console.log("\n[12] Deep links & persistence");
  await page.goto(URL + "?view=tany", { waitUntil: "load" });
  await page.waitForTimeout(400);
  check("?view=tany opens Tany", (await attr("html", "data-theme")) === "tany" && (await txt("#heroName")).trim() === "Tany.");
  check("a plain link opens Today at #/today", (await attr("body", "data-page")) === "today" && (await page.evaluate(() => location.hash)) === "#/today");
  await page.goto(URL + "?view=tany#/money", { waitUntil: "load" });
  await page.waitForTimeout(450);
  const deepMoney = await pageState();
  check("deep link #/money opens the Money page in Tany's view", deepMoney.page === "money" && deepMoney.hash === "#/money" && deepMoney.title === "Dear Me \u2014 Tany\u2019s Money" && (await attr("html", "data-theme")) === "tany" && onlyPage(deepMoney, "money") && deepMoney.nav === "money", JSON.stringify({ page: deepMoney.page, hash: deepMoney.hash, title: deepMoney.title }));
  await page.goto(URL + "#/not-a-page", { waitUntil: "load" });
  await page.waitForTimeout(450);
  const deepBad = await pageState();
  check("an unknown route falls back to Today and rewrites the address", deepBad.page === "today" && deepBad.hash === "#/today" && deepBad.shown.hero && deepBad.shown.timeline, JSON.stringify({ page: deepBad.page, hash: deepBad.hash }));
  await page.goto(URL, { waitUntil: "load" });
  await page.waitForTimeout(400);
  check("no query uses saved view", (await attr("html", "data-theme")) === "tany");
  await page.locator('.persona-btn[data-persona="poppy"]').click();
  await page.waitForTimeout(300);

  /* ---------------- 13. Character poses & persona nudges ---------------- */
  console.log("\n[13] Character poses & persona nudges");
  await fresh("?view=poppy");
  check("hero main starts as Poppy twirl", (await attr("#heroMain", "src")).includes("poppy-twirl.png"));
  check("Poppy's page has one character and it is Poppy", (await count(".hero-art .char")) === 1 && (await count("#heroMini")) === 0 && (await attr("#heroMain", "data-who")) === "poppy");
  check("the character is a labelled button", (await attr("#heroMain", "role")) === "button" && (await attr("#heroMain", "aria-label")).includes("Poppy"));
  await page.locator("#heroMain").click({ force: true });
  await page.waitForTimeout(120);
  check("clicking Poppy cycles to cheer pose", (await attr("#heroMain", "src")).includes("poppy-cheer.png"));
  check("pose toast", (await txt("#toast")).includes("Poppy cheers"));
  check("pose animation applied", await page.locator("#heroMain").evaluate((el) => el.getAnimations().some((animation) => animation.id === "pose-transition")));
  await page.locator("#heroMain").click({ force: true });
  await page.waitForTimeout(100);
  check("second click cycles to read pose", (await attr("#heroMain", "src")).includes("poppy-read.png"));
  await page.locator("#heroMain").click({ force: true });
  await page.waitForTimeout(100);
  check("third click shows the new wave pose", (await attr("#heroMain", "src")).includes("poppy-wave.webp"));
  for (const name of ["poppy-mug.webp", "poppy-stretch.webp", "poppy-twirl.png"]) {
    await page.locator("#heroMain").click({ force: true });
    check("pose cycle reaches " + name, (await attr("#heroMain", "src")).endsWith(name));
  }
  await page.waitForTimeout(700);
  await page.screenshot({ path: path.join(OUT, "qa-poppy-poses.png") });
  // Tany's page shows only Tany — his poses are cycled on his own page
  await page.locator('.persona-btn[data-persona="tany"]').click();
  await page.waitForTimeout(750);
  check("Tany's page has one character and it is Tany", (await count(".hero-art .char")) === 1 && (await count("#heroMini")) === 0 && (await attr("#heroMain", "data-who")) === "tany" && (await attr("#heroMain", "src")).includes("tany-stand.png"));
  check("Tany is a labelled button", (await attr("#heroMain", "aria-label")).includes("Tany"));
  await page.locator("#heroMain").focus();
  await page.keyboard.press("Enter");
  await page.waitForTimeout(120);
  check("keyboard Enter cycles Tany to peace", (await attr("#heroMain", "src")).includes("tany-peace.png"));
  await page.keyboard.press("Space");
  await page.waitForTimeout(120);
  check("keyboard Space cycles Tany to laptop", (await attr("#heroMain", "src")).includes("tany-laptop.png"));
  await page.waitForTimeout(1100);
  await page.screenshot({ path: path.join(OUT, "qa-tany-poses.png") });
  // pose choices survive a persona round-trip and never leak across pages
  await page.locator('.persona-btn[data-persona="poppy"]').click();
  await page.waitForTimeout(650);
  check("Poppy's page keeps Poppy's own pose and hides Tany's", (await attr("#heroMain", "src")).includes("poppy-twirl.png") && (await count(".hero-art .char")) === 1 && (await count("#heroMini")) === 0 && (await attr("#heroMain", "data-who")) === "poppy");
  await page.locator('.persona-btn[data-persona="tany"]').click();
  await page.waitForTimeout(650);
  check("Tany's page keeps Tany's chosen pose (laptop)", (await attr("#heroMain", "src")).includes("tany-laptop.png") && (await attr("#heroMain", "data-who")) === "tany");

  /* ---------------- 14. Editorial details: progress, anchors, layout, envelope, rail, mobile nav ---------------- */
  console.log("\n[14] Hero progress, seven-day anchors, layout, envelope, rail, mobile nav");
  await fresh("?view=poppy");
  check("hero progress shows 3 of 8", (await txt("#progressDone")).trim() === "3" && (await txt("#progressTotal")).trim() === "8");
  check("hero progress copy", (await txt("#progressLeft")).trim() === "5 plans still ahead" && (await attr("#todayProgress", "aria-label")) === "3 of 8 plans kept today");
  check("hero progress fill 37.5%", (await page.locator("#progressFill").evaluate((el) => el.style.width)) === "37.5%");
  check("each personal anchor shows seven-day bars", (await count("#ritualList .anchor-week")) === 5 && (await count("#ritualList li:first-child .anchor-week i")) === 7 && (await attr("#ritualList li:first-child .anchor-week i:last-child", "class")).includes("is-today"));
  check("anchor week marks today and count", (await attr('[data-check="ritual"][data-id="p-read"] .anchor-week', "aria-label")) === "Kept on 5 of the last 7 days" && (await attr('[data-check="ritual"][data-id="p-phone"] .anchor-week', "aria-label")) === "Kept on 4 of the last 7 days");
  await page.locator('[data-check="ritual"][data-id="p-phone"]').click();
  await page.waitForTimeout(120);
  check("checking an anchor lights today's bar", (await attr('[data-check="ritual"][data-id="p-phone"] .anchor-week', "aria-label")) === "Kept on 5 of the last 7 days" && (await attr('[data-check="ritual"][data-id="p-phone"] .anchor-week i:last-child', "class")).includes("is-on"));
  await page.locator("#toastUndo").click();
  await page.waitForTimeout(120);
  check("undo puts the anchor back", (await txt("#ringCount")).trim() === "3/5" && (await attr('[data-check="ritual"][data-id="p-phone"] .anchor-week', "aria-label")) === "Kept on 4 of the last 7 days");
  check("shared-rituals panel is removed", (await count("#usCard, #usList, #usAdd, #usCount, #usFoot, #usConnect, .shared, [data-add-us], [data-check=\"us\"]")) === 0);
  // Today keeps the 12-column greeting -> plan row (rhythm ≈ 65% | anchors ≈ 35%) -> footer.
  // Everyday care, Planner, Money and Little notes each open full-width on their own routed page.
  const tlBox = await page.locator("#timeline").boundingBox();
  const anBox = await page.locator("#rituals").boundingBox();
  const planBox = await page.locator(".plan-grid").boundingBox();
  const ftBox = await page.locator(".page-foot").boundingBox();
  const layoutOk = !!tlBox && !!anBox && !!planBox && !!ftBox;
  check("legacy lower-grid / wellness-side wrappers are gone", (await count(".lower-grid, .wellness-side, .side-stack")) === 0 && (await count(".plan-grid > #timeline")) === 1 && (await count(".plan-grid > #rituals")) === 1);
  const rhythmShare = layoutOk ? tlBox.width / (tlBox.width + anBox.width) : 0;
  check("rhythm and anchors share one two-column planning row at roughly 65 / 35", layoutOk && Math.abs(tlBox.y - anBox.y) <= 1 && anBox.x >= tlBox.x + tlBox.width - 1 && Math.abs(rhythmShare - 0.655) <= 0.035 && Math.abs((anBox.x + anBox.width) - (planBox.x + planBox.width)) <= 1, layoutOk ? `share=${rhythmShare.toFixed(3)} tl=${Math.round(tlBox.x)}..${Math.round(tlBox.x + tlBox.width)} an=${Math.round(anBox.x)}..${Math.round(anBox.x + anBox.width)} y=${Math.round(tlBox.y)}/${Math.round(anBox.y)}` : "missing");
  const planBottom = layoutOk ? Math.max(tlBox.y + tlBox.height, anBox.y + anBox.height) : 0;
  check("Today ends with the footer after the planning row — care, week, money and letter are not stacked beneath it", layoutOk && (await page.locator("#wellness").boundingBox()) === null && (await page.locator("#week").boundingBox()) === null && (await page.locator("#money").boundingBox()) === null && (await page.locator("#note").boundingBox()) === null && ftBox.y >= planBottom - 1 && ftBox.y < 1000, layoutOk ? `plan bottom=${Math.round(planBottom)} plan w=${Math.round(planBox.width)} foot y=${Math.round(ftBox.y)} foot w=${Math.round(ftBox.width)}` : "missing");

  // Everyday care opens full-width on its own page; cards keep the 3-column flow.
  await page.locator('.nav-item[data-page="care"]').click();
  await page.waitForTimeout(550);
  const wlBox = await page.locator("#wellness").boundingBox();
  const careFt = await page.locator(".page-foot").boundingBox();
  const careOk = !!wlBox && !!careFt;
  check("everyday care opens full-width on its own page with the footer beneath", careOk && Math.abs(wlBox.width - careFt.width) <= 1 && wlBox.y > 40 && wlBox.y < 280 && careFt.y >= wlBox.y + wlBox.height - 1, careOk ? `care w=${Math.round(wlBox.width)} x=${Math.round(wlBox.x)} foot w=${Math.round(careFt.width)} care y=${Math.round(wlBox.y)}..${Math.round(wlBox.y + wlBox.height)} foot y=${Math.round(careFt.y)}` : "missing");
  const wlCols = await page.evaluate(() => {
    const r = (sel) => { const b = document.querySelector(sel).getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) }; };
    return { cards: Array.from(document.querySelectorAll(".wellness-grid > .well-card")).map((c) => c.dataset.well || "basics"), water: r(".well-water"), protein: r(".well-protein"), sleep: r(".well-sleep"), mood: r(".well-mood"), move: r(".well-move"), basics: r(".well-basics"), checkin: r(".well-checkin"), weight: r(".well-weight") };
  });
  const row1Y = Math.max(Math.abs(wlCols.protein.y - wlCols.water.y), Math.abs(wlCols.sleep.y - wlCols.water.y));
  const row2Y = Math.abs(wlCols.move.y - wlCols.mood.y);
  const row3Y = Math.abs(wlCols.checkin.y - wlCols.basics.y);
  check("care cards flow as 3 columns: water | protein | sleep, double-width mood | movement, a double-width daily basics beside check-in, then a double-width weight card below", wlCols.cards.join(",") === "water,protein,sleep,mood,move,basics,checkin,weight" && row1Y <= 1 && row2Y <= 1 && row3Y <= 1 && wlCols.protein.x >= wlCols.water.x + wlCols.water.w - 1 && wlCols.sleep.x >= wlCols.protein.x + wlCols.protein.w - 1 && Math.abs(wlCols.mood.x - wlCols.water.x) <= 1 && wlCols.mood.w >= wlCols.water.w * 2 - 1 && Math.abs(wlCols.move.x - wlCols.sleep.x) <= 1 && Math.abs(wlCols.basics.x - wlCols.water.x) <= 1 && Math.abs(wlCols.checkin.x - wlCols.sleep.x) <= 2 && wlCols.basics.w >= wlCols.water.w * 2 - 1 && wlCols.basics.w <= wlCols.water.w * 2 + 30 && wlCols.mood.y >= wlCols.water.y + wlCols.water.h - 1 && wlCols.basics.y >= wlCols.mood.y + wlCols.mood.h - 1 && wlCols.weight.y >= Math.max(wlCols.basics.y + wlCols.basics.h, wlCols.checkin.y + wlCols.checkin.h) - 1 && Math.abs(wlCols.weight.x - wlCols.water.x) <= 1 && wlCols.weight.w >= wlCols.water.w * 2 - 1, JSON.stringify(wlCols));
  check("care cards stay compact and Daily basics follows its content height", Math.max(wlCols.water.h, wlCols.protein.h, wlCols.sleep.h, wlCols.mood.h, wlCols.move.h) <= 430 && wlCols.basics.h < 230 && wlCols.basics.h < wlCols.checkin.h, `row1 h=${wlCols.water.h}/${wlCols.protein.h}/${wlCols.sleep.h} row2 h=${wlCols.mood.h}/${wlCols.move.h} row3 h=${wlCols.basics.h}/${wlCols.checkin.h}`);

  // Planner opens full-width on its own page.
  await page.locator('.nav-item[data-page="planner"]').click();
  await page.waitForTimeout(550);
  const wkBox = await page.locator("#week").boundingBox();
  const wkFt = await page.locator(".page-foot").boundingBox();
  check("Planner opens full-width on its own page with the footer beneath", !!wkBox && !!wkFt && Math.abs(wkBox.width - wkFt.width) <= 1 && wkBox.y > 40 && wkBox.y < 280 && wkFt.y >= wkBox.y + wkBox.height - 1, wkBox ? `week w=${Math.round(wkBox.width)} y=${Math.round(wkBox.y)}..${Math.round(wkBox.y + wkBox.height)} foot y=${Math.round(wkFt.y)}` : "missing");

  // Little notes opens full-width on its own page; the letter starts open.
  await page.locator('.nav-item[data-page="notes"]').click();
  await page.waitForTimeout(600);
  const ntBox = await page.locator("#note").boundingBox();
  const ntFt = await page.locator(".page-foot").boundingBox();
  check("Little notes opens full-width on its own page with the footer beneath", !!ntBox && !!ntFt && Math.abs(ntBox.width - ntFt.width) <= 1 && ntBox.y > 40 && ntBox.y < 280 && ntFt.y >= ntBox.y + ntBox.height - 1, ntBox ? `note w=${Math.round(ntBox.width)} y=${Math.round(ntBox.y)}..${Math.round(ntBox.y + ntBox.height)} foot y=${Math.round(ntFt.y)}` : "missing");
  // Envelope
  check("envelope starts open with Seal it", !(await attr("#note", "class")).includes("is-sealed") && (await txt("#noteToggleLabel")).trim() === "Seal it" && (await attr("#noteToggle", "aria-expanded")) === "true");
  await page.locator("#noteToggle").click();
  await page.waitForTimeout(800);
  check("Seal it folds the letter into the envelope", (await attr("#note", "class")).includes("is-sealed") && (await txt("#noteToggleLabel")).trim() === "Open it" && (await attr("#noteToggle", "aria-expanded")) === "false");
  check("sealed envelope is aria-hidden stage, seal visible", (await attr("#noteBody", "aria-hidden")) === "true" && (await page.locator(".env-seal").evaluate((el) => getComputedStyle(el).opacity)) === "1");
  check("sealed letter paper is faded out", (await page.locator("#notePaper").evaluate((el) => getComputedStyle(el).opacity)) === "0");
  await page.screenshot({ path: path.join(OUT, "qa-envelope-sealed.png") });
  await page.locator("#noteLetter").click({ position: { x: 60, y: 60 } });
  await page.waitForTimeout(700);
  check("clicking the sealed envelope opens the letter again", !(await attr("#note", "class")).includes("is-sealed") && (await txt("#noteToggleLabel")).trim() === "Seal it" && (await attr("#noteBody", "aria-hidden")) === "false");

  // Sidebar rail (we are on #/notes: the rail and the routed page both survive a reload)
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(200);
  await page.locator("#sidebarToggle").click();
  await page.waitForTimeout(450);
  check("sidebar collapses to rail", (await attr("html", "class")).includes("is-rail") && (await attr("#sidebarToggle", "aria-expanded")) === "false" && (await attr("#sidebarToggle", "aria-label")) === "Expand sidebar");
  check("rail preference persisted", (await page.evaluate(() => localStorage.getItem("dearme-2027-sidebar"))) === "rail");
  const railWidth = await page.locator("#sidebar").evaluate((el) => Math.round(el.getBoundingClientRect().width));
  check("rail is 78px wide", railWidth === 78, "width=" + railWidth);
  await page.screenshot({ path: path.join(OUT, "qa-sidebar-rail.png") });
  await page.reload({ waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(350);
  check("rail survives reload", (await attr("html", "class")).includes("is-rail") && (await attr("#sidebarToggle", "aria-label")) === "Expand sidebar");
  const railState = await pageState();
  check("reload keeps the routed page (#/notes)", railState.page === "notes" && railState.hash === "#/notes" && onlyPage(railState, "note"), JSON.stringify({ page: railState.page, hash: railState.hash }));
  await page.locator("#sidebarToggle").click();
  await page.waitForTimeout(400);
  check("sidebar expands again and saves open", !(await attr("html", "class")).includes("is-rail") && (await page.evaluate(() => localStorage.getItem("dearme-2027-sidebar"))) === "open");

  // Mobile nav: five page tabs
  await page.setViewportSize({ width: 430, height: 932 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(400);
  check("mobile nav appears under 760", (await page.locator(".mobile-nav").evaluate((el) => getComputedStyle(el).display)) === "grid" && !(await page.locator("#sidebar").isVisible()));
  check("mobile nav has five page shortcuts", (await count(".mobile-nav a")) === 5 && (await allTxt(".mobile-nav")) === "Today Planner Care Money Letter", await allTxt(".mobile-nav"));
  const mobCols = await page.evaluate(() => getComputedStyle(document.querySelector(".mobile-nav")).gridTemplateColumns.split(" ").length);
  check("mobile nav lays out five equal tabs", mobCols === 5, "columns=" + mobCols);
  const mobilePages = [["planner", "week", "Planner"], ["care", "wellness", "Care"], ["money", "money", "Money"], ["notes", "note", "Letter"], ["today", "hero", "Today"]];
  for (const [pg, key, label] of mobilePages) {
    await page.locator(`.mobile-nav [data-page="${pg}"]`).click();
    await page.waitForTimeout(550);
    const st = await pageState();
    check("mobile " + label + " tab opens its own page at #/" + pg + " from the top", st.page === pg && st.hash === "#/" + pg && st.y < 5 && st.mobile === pg && st.nav === pg && st.shown[key] && st.shown.foot && (pg === "today" ? st.shown.timeline && st.shown.rituals : Object.keys(st.shown).every((k) => k === key || k === "foot" || st.shown[k] === false)), JSON.stringify({ page: st.page, hash: st.hash, y: st.y, mobile: st.mobile, nav: st.nav, shown: st.shown }));
    if (pg !== "today") {
      const top = await page.evaluate((sel) => Math.round(document.querySelector(sel).getBoundingClientRect().top), key === "week" ? "#week" : "#" + key);
      check("mobile " + label + " page heading sits near the top of the screen", top >= 0 && top < 280, "top=" + top);
    }
  }
  await page.screenshot({ path: path.join(OUT, "qa-mobile-nav.png") });
  await page.setViewportSize({ width: 1440, height: 1024 });
  await page.waitForTimeout(400);

  /* ---------------- 15. Timeline: expand, inline edit, undo, keyboard move, context menu, drag ---------------- */
  console.log("\n[15] Today's rhythm: expand, inline edit, undo, move, menu, drag");
  await fresh("?view=poppy");
  await page.locator('.tl-row[data-event="e4"] .tl-title-btn').click();
  await page.waitForTimeout(150);
  check("clicking a title expands details", (await attr('.tl-row[data-event="e4"]', "class")).includes("is-expanded") && (await page.locator('.tl-row[data-event="e4"] .tl-details').evaluate((el) => el.hidden)) === false);
  check("expanded details show the note and chips", (await txt('.tl-row[data-event="e4"] .tl-note')).includes("Groceries") && (await count('.tl-row[data-event="e4"] .tl-detail-chip')) === 3 && (await attr('.tl-row[data-event="e4"] .tl-title-btn', "aria-expanded")) === "true");
  check("only one row is expanded", (await count(".tl-row.is-expanded")) === 1);
  await page.locator('.tl-row[data-event="e4"] .tl-title-btn').click();
  await page.waitForTimeout(120);
  check("clicking again collapses details", !(await attr('.tl-row[data-event="e4"]', "class")).includes("is-expanded") && (await page.locator('.tl-row[data-event="e4"] .tl-details').evaluate((el) => el.hidden)) === true);

  // Inline edit a split event — Poppy's half only
  await page.locator('.tl-row[data-event="e3"] .tl-title-btn').click();
  await page.waitForTimeout(120);
  await page.locator('.tl-row[data-event="e3"] .tl-details [data-edit-start]').click();
  await page.waitForTimeout(180);
  check("edit opens an inline form with current values", (await count('.tl-row[data-event="e3"] .tl-edit-form')) === 1 && (await page.locator('.tl-edit-form [name="title"]').inputValue()) === "Read & journal" && (await page.locator('.tl-edit-form [name="time"]').inputValue()) === "09:30");
  check("edit form focuses the title", await page.evaluate(() => document.activeElement && document.activeElement.name === "title"));
  await page.screenshot({ path: path.join(OUT, "qa-timeline-edit.png") });
  await page.locator('.tl-edit-form [name="title"]').fill("Read 20 pages");
  await page.locator('.tl-edit-form [name="time"]').fill("09:45");
  await page.locator('.tl-edit-form [name="dur"]').selectOption("60 min");
  await page.locator('.tl-edit-form [name="note"]').fill("The Midnight Library · 20 pages left");
  await page.locator('.tl-edit-form button[type="submit"]').click();
  await page.waitForTimeout(250);
  check("inline edit saves title, time, length", (await txt('.tl-row[data-event="e3"] .tl-title-btn')).trim() === "Read 20 pages" && (await txt('.tl-row[data-event="e3"] .tl-clock')).trim() === "09:45" && (await txt('.tl-row[data-event="e3"] .tl-dur')).trim() === "60 min");
  check("inline edit saves note in details", (await txt('.tl-row[data-event="e3"] .tl-note')).includes("20 pages left") && !(await attr('.tl-row[data-event="e3"]', "class")).includes("is-expanded"));
  const editsStored = (await stored()).edits || {};
  check("edit persisted to state.edits (split text kept per owner)", editsStored.e3 && editsStored.e3.parts && editsStored.e3.parts.poppy.title === "Read 20 pages" && editsStored.e3.parts.poppy.note === "The Midnight Library · 20 pages left" && editsStored.e3.time === "09:45" && editsStored.e3.dur === "60 min" && editsStored.e3.title === undefined);
  check("edit toast offers undo", (await txt("#toast")).includes("“Read 20 pages” updated.") && !(await page.locator("#toastUndo").evaluate((el) => el.hidden)));
  await page.screenshot({ path: path.join(OUT, "qa-timeline-edited.png") });
  await page.reload({ waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(350);
  check("inline edit survives reload", (await txt('.tl-row[data-event="e3"] .tl-title-btn')).trim() === "Read 20 pages" && (await txt('.tl-row[data-event="e3"] .tl-clock')).trim() === "09:45");
  await page.locator('.persona-btn[data-persona="tany"]').click();
  await page.waitForTimeout(650);
  check("Tany's half of the edited split plan is untouched", (await txt('.tl-row[data-event="e3"] .tl-title-btn')).trim() === "Inbox zero" && (await txt('.tl-row[data-event="e6"] .tl-title-btn')).trim() === "Build the side project");
  check("shared time edit applies to Tany too", (await txt('.tl-row[data-event="e3"] .tl-clock')).trim() === "09:45" && (await txt('.tl-row[data-event="e3"] .tl-dur')).trim() === "60 min");
  await page.locator('.persona-btn[data-persona="poppy"]').click();
  await page.waitForTimeout(650);

  // Edit any row + undo
  await page.locator('.tl-row[data-event="e1"]').hover();
  await page.locator('.tl-row[data-event="e1"] .tl-edit').click();
  await page.waitForTimeout(160);
  await page.locator('.tl-edit-form [name="dur"]').selectOption("30 min");
  await page.locator('.tl-edit-form button[type="submit"]').click();
  await page.waitForTimeout(160);
  check("quick edit changes a base plan", (await txt('.tl-row[data-event="e1"] .tl-dur')).trim() === "30 min");
  await page.locator("#toastUndo").click();
  await page.waitForTimeout(160);
  check("undo reverts the edit", (await txt('.tl-row[data-event="e1"] .tl-dur')).trim() === "20 min" && (await txt('.tl-row[data-event="e3"] .tl-title-btn')).trim() === "Read 20 pages" && (await txt("#toast")).includes("Put back the way it was."));

  // Validation + cancel
  await page.locator('.tl-row[data-event="e8"] .tl-title-btn').click();
  await page.waitForTimeout(100);
  await page.locator('.tl-row[data-event="e8"] .tl-details [data-edit-start]').click();
  await page.waitForTimeout(150);
  await page.locator('.tl-edit-form [name="title"]').fill("   ");
  await page.locator('.tl-edit-form button[type="submit"]').click();
  await page.waitForTimeout(120);
  check("empty title is rejected inline", (await page.locator('[data-edit-error]').evaluate((el) => el.hidden)) === false && (await txt('[data-edit-error]')).includes("needs a name") && (await count('.tl-row[data-event="e8"] .tl-edit-form')) === 1);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(150);
  check("Escape cancels editing without saving", (await count(".tl-edit-form")) === 0 && (await txt('.tl-row[data-event="e8"] .tl-title-btn')).trim() === "No-screen wind-down" && !(await attr('.tl-row[data-event="e8"]', "class")).includes("is-expanded"));

  // Keyboard move (Alt + Arrow)
  await page.locator('.tl-row[data-event="e5"] .tl-grip').focus();
  await page.keyboard.press("Alt+ArrowUp");
  await page.waitForTimeout(200);
  check("Alt+ArrowUp swaps with the plan above", (await txt('.tl-row[data-event="e5"] .tl-clock')).trim() === "11:00" && (await txt('.tl-row[data-event="e4"] .tl-clock')).trim() === "13:00");
  check("moved plan becomes up next", (await txt("#nextTitle")).trim() === "Lunch on the balcony" && (await attr('.tl-row[data-event="e5"]', "class")).includes("is-next") && (await txt("#toast")).includes("“Lunch on the balcony” moved to 11:00"));
  await page.locator("#toastUndo").click();
  await page.waitForTimeout(180);
  check("undo restores both times and next card", (await txt('.tl-row[data-event="e5"] .tl-clock')).trim() === "13:00" && (await txt('.tl-row[data-event="e4"] .tl-clock')).trim() === "11:00" && (await txt("#nextTitle")).trim() === "Sunday reset");
  await page.locator('.tl-row[data-event="e1"] .tl-grip').focus();
  await page.keyboard.press("Alt+ArrowUp");
  await page.waitForTimeout(160);
  check("top plan cannot move earlier", (await txt("#toast")).includes("as far up") && (await txt('.tl-row[data-event="e1"] .tl-clock')).trim() === "07:30");

  // Context menu
  await page.locator('.tl-row[data-event="e4"]').hover();
  await page.waitForTimeout(120);
  await page.locator('.tl-row[data-event="e4"] .tl-more').click();
  await page.waitForTimeout(200);
  check("more button opens the row menu", !(await page.locator("#rowMenu").evaluate((el) => el.hidden)) && (await count("#rowMenu .context-item")) === 6 && (await attr('.tl-row[data-event="e4"] .tl-more', "aria-expanded")) === "true");
  // Every plan (including the migrated sample ones) is now removable.
  check("row menu labels", (await txt("#rowMenu")).includes("Mark done") && (await txt("#rowMenu")).includes("Edit details") && (await txt("#rowMenu")).includes("Move earlier") && (await txt("#rowMenu")).includes("Move later") && (await txt("#rowMenu")).includes("Remove from day"));
  await page.screenshot({ path: path.join(OUT, "qa-row-menu.png") });
  await page.keyboard.press("Escape");
  await page.waitForTimeout(150);
  check("Esc closes the row menu and restores focus", (await page.locator("#rowMenu").evaluate((el) => el.hidden)) === true && (await page.evaluate(() => document.activeElement && document.activeElement.classList.contains("tl-more"))));
  await page.locator('.tl-row[data-event="e4"]').hover();
  await page.waitForTimeout(120);
  await page.locator('.tl-row[data-event="e4"] .tl-more').click();
  await page.waitForTimeout(150);
  await page.locator('#rowMenu [data-menu-action="later"]').click();
  await page.waitForTimeout(180);
  check("menu 'Move later' swaps down", (await txt('.tl-row[data-event="e4"] .tl-clock')).trim() === "13:00" && (await txt('.tl-row[data-event="e5"] .tl-clock')).trim() === "11:00" && (await page.locator("#rowMenu").evaluate((el) => el.hidden)));
  await page.locator("#toastUndo").click();
  await page.waitForTimeout(180);
  check("undo after menu move", (await txt('.tl-row[data-event="e4"] .tl-clock')).trim() === "11:00" && (await txt('.tl-row[data-event="e5"] .tl-clock')).trim() === "13:00");
  await page.locator('.tl-row[data-event="e2"]').click({ button: "right", position: { x: 260, y: 18 } });
  await page.waitForTimeout(180);
  check("right-click opens the row menu", !(await page.locator("#rowMenu").evaluate((el) => el.hidden)));
  await page.keyboard.press("Escape");
  await page.waitForTimeout(120);
  await page.locator('.tl-row[data-event="e1"]').hover();
  await page.waitForTimeout(120);
  await page.locator('.tl-row[data-event="e1"] .tl-more').click();
  await page.waitForTimeout(150);
  check("first plan's Move earlier is disabled", await page.locator('#rowMenu [data-menu-action="earlier"]').isDisabled());
  await page.locator('#rowMenu [data-menu-action="toggle"]').click();
  await page.waitForTimeout(160);
  check("menu toggle unchecks a done plan", !(await attr('.tl-row[data-event="e1"]', "class")).includes("is-done") && (await txt("#navDone")).trim() === "2/8" && (await txt("#toast")).includes("is back on the list"));
  await page.locator("#toastUndo").click();
  await page.waitForTimeout(160);
  check("undo toggles it back", (await attr('.tl-row[data-event="e1"]', "class")).includes("is-done") && (await txt("#navDone")).trim() === "3/8");
  await page.locator('.tl-row[data-event="e6"]').hover();
  await page.waitForTimeout(120);
  await page.locator('.tl-row[data-event="e6"] .tl-more').click();
  await page.waitForTimeout(150);
  await page.locator('#rowMenu [data-menu-action="edit"]').click();
  await page.waitForTimeout(180);
  check("menu 'Edit details' opens the inline form", (await count('.tl-row[data-event="e6"] .tl-edit-form')) === 1);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(150);

  // Drag & drop swap (native HTML5 DnD events)
  await page.evaluate(() => {
    const grip = document.querySelector('.tl-row[data-event="e7"] .tl-grip');
    const target = document.querySelector('.tl-row[data-event="e8"]');
    const dt = new DataTransfer();
    grip.dispatchEvent(new DragEvent("dragstart", { bubbles: true, cancelable: true, dataTransfer: dt }));
    target.dispatchEvent(new DragEvent("dragover", { bubbles: true, cancelable: true, dataTransfer: dt }));
    target.dispatchEvent(new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: dt }));
    grip.dispatchEvent(new DragEvent("dragend", { bubbles: true, cancelable: true, dataTransfer: dt }));
  });
  await page.waitForTimeout(220);
  check("dragging onto another row swaps their times", (await txt('.tl-row[data-event="e7"] .tl-clock')).trim() === "20:30" && (await txt('.tl-row[data-event="e8"] .tl-clock')).trim() === "18:30" && (await txt("#toast")).includes("“Cook something new” moved to 20:30"));
  check("dragged row is no longer marked dragging", (await count(".tl-row.is-dragging, .tl-row.is-drop-target")) === 0);
  await page.locator("#toastUndo").click();
  await page.waitForTimeout(180);
  check("undo after drag restores order", (await txt('.tl-row[data-event="e7"] .tl-clock')).trim() === "18:30" && (await txt('.tl-row[data-event="e8"] .tl-clock')).trim() === "20:30");

  // Custom plan: edit + delete + undo
  await page.locator('#heroPrimary').click();
  await page.waitForTimeout(250);
  await page.locator("#addName").fill("Tea break");
  await page.locator("#addExactDetails summary").click();
  await page.locator("#addExactTime").fill("16:00");
  await page.locator('#addForm button[type="submit"]').click();
  await page.waitForTimeout(450);
  let teaRow = page.locator(".tl-row", { hasText: "Tea break" });
  check("custom plan added for the delete test", (await teaRow.count()) === 1 && (await count(".tl-row")) === 9);
  await teaRow.hover();
  await page.waitForTimeout(120);
  await teaRow.locator(".tl-delete").click();
  await page.waitForTimeout(180);
  check("delete removes the plan and offers undo", (await page.locator(".tl-row", { hasText: "Tea break" }).count()) === 0 && !(await page.locator("#toastUndo").evaluate((el) => el.hidden)) && (await txt("#toast")).includes("taken off the plan"));
  await page.locator("#toastUndo").click();
  await page.waitForTimeout(220);
  teaRow = page.locator(".tl-row", { hasText: "Tea break" });
  check("undo brings the deleted plan back", (await teaRow.count()) === 1 && (await txt("#navDone")).trim() === "3/9" && ((await stored()).customEvents || []).length === 9);
  await teaRow.hover();
  await page.waitForTimeout(120);
  await teaRow.locator(".tl-delete").click();
  await page.waitForTimeout(180);

  /* ---------------- 16. Older saves still load ---------------- */
  console.log("\n[16] Older saves (no edits, no durations) still load");
  await page.goto("about:blank");
  await page.goto(URL, { waitUntil: "load" });
  await page.evaluate(() => {
    localStorage.setItem("dearme-2027-v1", JSON.stringify({
      view: "tany",
      day: "sun",
      checks: { events: { e1: false, e5: true }, rituals: { poppy: { "p-read": false }, tany: {} }, us: { "us-phone": true } },
      customEvents: [{ id: "custom-old1", time: "12:10", title: "Old plan without dur", owner: "us", icon: "i-star" }],
      bellRead: true
    }));
  });
  await page.reload({ waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(350);
  check("old save opens in its saved view", (await attr("html", "data-theme")) === "tany" && (await txt("#heroName")).trim() === "Tany.");
  check("old custom plan gets a default 30 min", (await page.locator(".tl-row", { hasText: "Old plan without dur" }).count()) === 1 && (await txt('.tl-row[data-event="custom-old1"] .tl-clock')).trim() === "12:10" && (await txt('.tl-row[data-event="custom-old1"] .tl-dur')).trim() === "30 min");
  check("old checks merge with defaults", (await attr('.tl-row[data-event="e5"]', "class")).includes("is-done") && !(await attr('.tl-row[data-event="e1"]', "class")).includes("is-done") && (await attr('.tl-row[data-event="e2"]', "class")).includes("is-done") && (await txt("#navDone")).trim() === "3/9");
  check("legacy shared-ritual data is ignored on load", (await count("#usCard, #usList, [data-check=\"us\"]")) === 0 && (await txt("#ringCount")).trim() === "3/5");
  check("old save without edits loads cleanly", (await count(".tl-row")) === 9 && (await stored()).edits === undefined);
  await page.locator('.tl-row[data-event="e1"] .tick').click();
  await page.waitForTimeout(150);
  check("saving an old save keeps the new shape", ((await stored()).edits && typeof (await stored()).edits === "object" && (await txt("#navDone")).trim() === "4/9" && (await stored()).usRituals === undefined && (await stored()).checks.us === undefined));

  /* ---------------- 17. Blank slate: fresh install, then building a day from scratch ---------------- */
  console.log("\n[17] Blank slate: fresh install, add/remove anchors, reset");
  await freshBlank("?view=poppy");
  check("fresh install boots in Poppy view", (await attr("html", "data-theme")) === "poppy" && (await txt("#heroName")).trim() === "Poppy.");
  check("fresh install has no plans and shows the empty timeline", (await count(".tl-row")) === 0 && (await count(".tl-empty")) === 1 && (await txt(".tl-empty")).includes("Nothing here just yet") && (await count(".tl-now")) === 0);
  check("blank hero progress is 0 of 0", (await txt("#progressDone")).trim() === "0" && (await txt("#progressTotal")).trim() === "0" && (await page.locator("#progressFill").evaluate((el) => el.style.width)) === "0%" && (await txt("#progressLeft")).trim() === "Nothing planned yet." && (await attr("#todayProgress", "aria-label")) === "0 of 0 plans kept today" && (await txt("#navDone")).trim() === "0/0");
  check("blank hero next card + primary invite the first plan", (await txt("#nextKicker")).trim() === "No plans yet" && (await txt("#nextTime")).trim() === "Today" && (await txt("#nextTitle")).trim() === "Nothing planned yet" && (await txt("#heroPrimaryLabel")).trim() === "Add your first plan" && !(await page.locator("#heroPrimary").isDisabled()));
  check("blank anchors show the friendly empty state", (await txt("#ringCount")).trim() === "0/0" && (await page.locator("#ringFill").evaluate((el) => el.style.width)) === "0%" && (await attr("#ritualRing", "aria-label")) === "No anchors yet" && (await count("#ritualList .check-empty")) === 1 && (await txt("#ritualList")).includes("No anchors yet") && (await txt("#ritualFoot")).trim() === "");
  check("no shared-rituals panel on a fresh install", (await count("#usCard, #usList, #usAdd, #usCount, #usFoot, .shared, [data-add-us], [data-check=\"us\"]")) === 0);
  check("blank day is stored as schema 2 with empty lists", await page.evaluate(() => { const s = JSON.parse(localStorage.getItem("dearme-2027-v1") || "{}"); return s.schema === 2 && s.customEvents.length === 0 && s.rituals.poppy.length === 0 && s.rituals.tany.length === 0 && s.usRituals === undefined && s.checks.us === undefined; }));
  check("blank day carries blank care logs for both", await page.evaluate(() => { const w = (JSON.parse(localStorage.getItem("dearme-2027-v1") || "{}").wellness) || {}; const blank = (o) => !!o && o.water === 0 && o.protein === 0 && o.sleep === 0 && o.move === 0 && o.mood === 0 && o.energy === 0 && o.basics && o.basics.vitamins === false && o.basics.meds === false && o.basics.daylight === false && o.basics.stretch === false; return blank(w.poppy) && blank(w.tany); }));
  check("blank care cards show empty vessels and meters", (await txt("#waterValue")).trim() === "0" && (await txt("#proteinValue")).trim() === "0" && (await txt("#sleepValue")).trim() === "8h 00m" && (await txt("#sleepFoot")).trim() === "No sleep logged yet." && (await txt("#movementMiniProgress")).startsWith("0 /") && (await txt("#basicsCount")).trim() === "0/4" && (await page.locator("#waterLiquid").evaluate((el) => el.style.transform)) === "translateY(186px)");
  await page.screenshot({ path: path.join(OUT, "qa-blank-poppy.png") });

  // First plan, added from the hero primary
  await page.locator("#heroPrimary").click();
  await page.waitForTimeout(300);
  check("hero primary on a blank day opens the add form", !(await page.locator("#addModal").evaluate((el) => el.hidden)));
  await page.locator("#addName").fill("Morning pages");
  await page.locator("#addExactDetails summary").click();
  await page.locator("#addExactTime").fill("09:00");
  await page.locator('#addForm button[type="submit"]').click();
  await page.waitForTimeout(500);
  check("first plan lands as up next with 0 of 1", (await count(".tl-row")) === 1 && (await txt("#progressTotal")).trim() === "1" && (await txt("#progressDone")).trim() === "0" && (await page.locator("#progressFill").evaluate((el) => el.style.width)) === "0%" && (await txt("#progressLeft")).trim() === "1 plan still ahead" && (await txt("#nextTitle")).trim() === "Morning pages" && (await txt("#nextTime")).trim() === "09:00" && (await txt("#heroPrimaryLabel")).trim() === "Add a plan" && (await txt("#navDone")).trim() === "0/1");
  check("first plan row is current, after the 10:40 now line, and removable", (await attr(".tl-row", "class")).includes("is-next") && (await count(".tl-now")) === 1 && (await count(".tl-row .tl-delete")) === 1 && (await count('.tl-row .tl-grip[draggable="true"]')) === 1);
  await page.locator(".tl-row .tick").click();
  await page.waitForTimeout(200);
  check("ticking the only plan completes the day", (await attr(".tl-row", "class")).includes("is-done") && (await txt("#progressDone")).trim() === "1" && (await page.locator("#progressFill").evaluate((el) => el.style.width)) === "100%" && (await txt("#progressLeft")).trim() === "All plans kept." && (await txt("#nextTitle")).trim() === "All done for today" && !(await page.locator("#heroPrimary").isDisabled()) && (await txt("#heroPrimaryLabel")).trim() === "Add a plan" && (await txt("#toast")).includes("All plans done."));
  await page.locator("#toastUndo").click();
  await page.waitForTimeout(200);
  check("undo returns the day to 0 of 1", (await txt("#progressDone")).trim() === "0" && !(await attr(".tl-row", "class")).includes("is-done") && (await txt("#nextTitle")).trim() === "Morning pages");

  // Anchors: inline add, validate, cancel, icon pick, remove + undo
  await page.locator("#ritualList [data-add-ritual]").click();
  await page.waitForTimeout(250);
  check("Add an anchor opens the inline form with focus in the name", (await count("#ritualAdd .inline-add-form")) === 1 && (await count("#ritualList [data-add-ritual]")) === 0 && (await page.evaluate(() => document.activeElement && document.activeElement.name === "title")));
  await page.locator('#ritualAdd button[type="submit"]').click();
  await page.waitForTimeout(150);
  check("anchor form rejects an empty name", (await page.locator("#ritualAdd [data-add-error]").evaluate((el) => el.hidden)) === false && (await txt("#ritualAdd [data-add-error]")).includes("Give it a name") && (await attr('#ritualAdd [name="title"]', "class")).includes("is-invalid") && (await count("#ritualList .check-item")) === 0);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(250);
  check("Esc closes the anchor form without adding", (await count("#ritualAdd .inline-add-form")) === 0 && (await count("#ritualList .check-item")) === 0 && (await count("#ritualList .check-empty")) === 1 && (await page.evaluate(() => document.activeElement && document.activeElement.hasAttribute("data-add-ritual"))));
  await page.locator("#ritualList [data-add-ritual]").click();
  await page.waitForTimeout(200);
  await page.locator('#ritualAdd [name="title"]').fill("Ten quiet minutes");
  await page.locator('#ritualAdd [name="meta"]').fill("Before the house wakes");
  await page.locator("#ritualAdd .iaf-icon:nth-child(4)").click();
  await page.waitForTimeout(80);
  await page.locator('#ritualAdd button[type="submit"]').click();
  await page.waitForTimeout(300);
  check("new anchor appears ready to keep with seven day bars", (await count("#ritualList .check-item")) === 1 && (await count("#ritualList .check-empty")) === 0 && (await txt('.check-row[data-check="ritual"] .check-title')).trim() === "Ten quiet minutes" && (await txt('.check-row[data-check="ritual"] .check-meta')).trim() === "Before the house wakes" && (await count(".check-row[data-check=\"ritual\"] .anchor-week i")) === 7 && (await txt("#ringCount")).trim() === "0/1" && (await attr("#ritualRing", "aria-label")) === "0 of 1 rituals done");
  check("new anchor uses the picked icon", (await attr('.check-row[data-check="ritual"] .check-icon use', "href")) === "#i-book");
  check("anchor add toast offers undo", (await txt("#toast")).includes("“Ten quiet minutes” added to your anchors.") && !(await page.locator("#toastUndo").evaluate((el) => el.hidden)));
  await page.locator('.check-row[data-check="ritual"]').click();
  await page.waitForTimeout(250);
  check("new anchor ticks and lights today's bar", (await attr('.check-row[data-check="ritual"]', "aria-pressed")) === "true" && (await attr('.check-row[data-check="ritual"]', "class")).includes("is-done") && (await txt("#ringCount")).trim() === "1/1" && (await page.locator("#ringFill").evaluate((el) => el.style.width)) === "100%" && (await attr('.check-row[data-check="ritual"] .anchor-week', "aria-label")) === "Kept on 1 of the last 7 days" && (await txt("#ritualFoot")).trim() === "All anchors kept.");
  await page.screenshot({ path: path.join(OUT, "qa-blank-anchor.png") });
  await page.locator("#ritualAdd [data-add-ritual]").click();
  await page.waitForTimeout(200);
  await page.locator('#ritualAdd [name="title"]').fill("Read ten pages");
  await page.locator('#ritualAdd button[type="submit"]').click();
  await page.waitForTimeout(300);
  check("second anchor brings the totals to 1/2", (await count("#ritualList .check-item")) === 2 && (await txt("#ringCount")).trim() === "1/2" && (await page.locator("#ringFill").evaluate((el) => el.style.width)) === "50%" && (await attr("#ritualRing", "aria-label")) === "1 of 2 rituals done" && (await txt("#ritualFoot")).includes("One anchor to go") && (await txt("#ritualAdd .add-inline")).includes("Add an anchor"));
  await page.locator("#ritualList .check-item:nth-child(2)").hover();
  await page.waitForTimeout(150);
  await page.locator("#ritualList .check-item:nth-child(2) .check-del").click();
  await page.waitForTimeout(250);
  check("remove anchor drops it and offers undo", (await count("#ritualList .check-item")) === 1 && (await txt("#ringCount")).trim() === "1/1" && (await txt("#toast")).includes("“Read ten pages” removed.") && !(await page.locator("#toastUndo").evaluate((el) => el.hidden)));
  await page.locator("#toastUndo").click();
  await page.waitForTimeout(250);
  check("undo brings the removed anchor back", (await count("#ritualList .check-item")) === 2 && (await txt("#ringCount")).trim() === "1/2" && ((await stored()).rituals.poppy || []).length === 2);

  // Anchors belong to their owner only
  await page.locator('.persona-btn[data-persona="tany"]').click();
  await page.waitForTimeout(700);
  check("Tany's anchors start empty — Poppy's stay on Poppy's page", (await count("#ritualList .check-item")) === 0 && (await count("#ritualList .check-empty")) === 1 && (await txt("#ringCount")).trim() === "0/0" && !(await txt("#ritualList")).includes("Ten quiet minutes"));
  await page.locator('.persona-btn[data-persona="poppy"]').click();
  await page.waitForTimeout(700);
  check("Poppy's anchors are still there after switching back", (await count("#ritualList .check-item")) === 2 && (await txt("#ringCount")).trim() === "1/2");

  await page.locator("#rituals").scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(OUT, "qa-blank-built.png") });

  // A glass of water logged on the hand-built day joins the same save (care lives on its own page)
  await page.locator('.nav-item[data-page="care"]').click();
  await page.waitForTimeout(500);
  check("blank day's care page opens at #/care", (await attr("body", "data-page")) === "care" && (await page.evaluate(() => location.hash)) === "#/care" && (await page.locator("#waterGlass").isVisible()));
  await page.locator("#waterGlass").evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
  await page.waitForTimeout(60);
  await page.locator("#waterGlass").click();
  await page.waitForTimeout(200);
  check("glass logged on the blank day fills it and saves", (await txt("#waterValue")).trim() === "250" && (await txt("#waterPct")).trim() === "13%" && (await stored()).wellness.poppy.water === 250 && (await stored()).wellness.tany.water === 0);

  // A day built from scratch survives a reload
  await page.reload({ waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(450);
  check("hand-built day survives reload", (await count(".tl-row")) === 1 && (await txt("#progressDone")).trim() === "0" && (await count("#ritualList .check-item")) === 2 && (await txt("#ringCount")).trim() === "1/2" && (await txt("#waterValue")).trim() === "250" && await page.evaluate(() => { const s = JSON.parse(localStorage.getItem("dearme-2027-v1") || "{}"); return s.schema === 2 && s.customEvents.length === 1 && s.rituals.poppy.length === 2 && s.rituals.tany.length === 0 && s.usRituals === undefined && s.checks.us === undefined && s.wellness.poppy.water === 250; }));

  // Settings Start fresh returns to a blank day
  await page.locator('.profile-btn[data-action="settings"]').click();
  await page.locator("#resetStartBtn").click();
  await page.locator("#resetConfirmBtn").click();
  await page.waitForTimeout(500);
  check("Settings Start fresh returns to the blank slate", (await count(".tl-row")) === 0 && (await count(".tl-empty")) === 1 && (await txt("#ringCount")).trim() === "0/0" && (await count("#ritualList .check-empty")) === 1 && (await txt("#toast")).includes("Everything cleared.") && (await txt("#heroPrimaryLabel")).trim() === "Add your first plan");
  check("Settings Start fresh empties the care logs", (await txt("#waterValue")).trim() === "0" && (await txt("#waterPct")).trim() === "0%" && (await stored()).wellness.poppy.water === 0 && (await stored()).wellness.tany.water === 0);
  await page.reload({ waitUntil: "load" });
  await page.waitForTimeout(450);
  check("blank slate stays blank after reload", (await count(".tl-row")) === 0 && (await count("#ritualList .check-item")) === 0 && await page.evaluate(() => { const s = JSON.parse(localStorage.getItem("dearme-2027-v1") || "{}"); return s.schema === 2 && s.customEvents.length === 0 && s.rituals.poppy.length === 0 && s.rituals.tany.length === 0 && s.usRituals === undefined && s.checks.us === undefined && s.wellness.poppy.water === 0 && s.wellness.tany.water === 0; }));

  // A legacy save that only carries a view/day has nothing to migrate → blank in that view/day
  await page.goto("about:blank");
  await page.goto(URL, { waitUntil: "load" });
  await page.evaluate(() => { localStorage.setItem("dearme-2027-v1", JSON.stringify({ view: "tany", day: "fri", bellRead: true })); });
  await page.reload({ waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(400);
  check("legacy save with only view/day becomes a blank day in that view", (await attr("html", "data-theme")) === "tany" && (await attr(".week-day.is-active", "data-planner-date")) === "2026-12-27" && (await count(".tl-row")) === 0 && (await txt("#ringCount")).trim() === "0/0" && (await count("#ritualList .check-empty")) === 1 && (await count("#usCard, #usList")) === 0);

  /* ---------------- 18. Everyday care: widgets, customisation, sharing ---------------- */
  console.log("\n[18] Everyday care: widgets, customisation, sharing");
  await freshBlank("?view=poppy");
  // Everyday care is its own page now; open it before touching the widgets.
  await page.locator('.nav-item[data-page="care"]').click();
  await page.waitForTimeout(500);
  check("Everyday care opens at #/care from the sidebar", (await attr("body", "data-page")) === "care" && (await page.evaluate(() => location.hash)) === "#/care" && (await page.locator("#wellness").isVisible()) && (await attr('.nav-item[data-page="care"]', "aria-current")) === "page");
  // Centre each target before clicking so a bottom toast can never sit over it.
  const tap = async (sel) => { const loc = page.locator(sel).first(); await loc.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" })); await page.waitForTimeout(40); await loc.click(); };
  const wait = (ms) => page.waitForTimeout(ms || 140);
  const yAt = async (sel) => page.locator(sel).first().evaluate((el) => { const m = /translateY\(([-\d.]+)px\)/.exec(el.style.transform || ""); return m ? Math.round(parseFloat(m[1]) * 100) / 100 : null; });
  const fillData = async () => page.locator("#proteinBody").evaluate((el) => el.dataset.fill);
  const setRange = async (sel, value) => page.locator(sel).evaluate((el, v) => { el.value = String(v); el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true })); }, value);
  const changeInput = async (sel, value) => { await page.locator(sel).fill(String(value)); await page.locator(sel).evaluate((el) => { el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true })); }); };

  // --- clean default copy + blank widgets ---
  check("Everyday care follows Poppy with her own labels", (await txt("#wellnessEyebrow")).trim() === "Poppy’s body & being" && (await txt("#proteinTitle")).trim() === "Poppy’s body" && (await txt("#moodTitle")).trim() === "How are you, Poppy?" && (await count(".well-energy")) === 0 && (await txt("#moveTitle")).trim() === "Movement" && (await txt("#basicsTitle")).trim() === "Daily basics" && (await txt("#checkinTitle")).trim() === "Body & mind");
  check("care section has no decorative note or per-card eyebrows", (await count(".wellness-note")) === 0 && (await count(".wellness-grid .eyebrow")) === 1 && (await txt("#proteinEyebrow")).trim() === "Protein");
  check("water card starts empty with concise status", (await txt("#waterValue")).trim() === "0" && (await txt("#waterPct")).trim() === "0%" && (await txt("#waterStatus")).trim() === "" && (await txt("#waterFoot")).trim() === "No entries yet." && (await yAt("#waterLiquid")) === 186 && (await page.locator("#waterReset").evaluate((el) => el.hidden)));
  check("water glass is a labelled button reporting progress", (await page.locator("#waterGlass").evaluate((el) => el.tagName)) === "BUTTON" && (await attr("#waterGlass", "aria-label")).includes("Add a glass of water, 250 millilitres") && (await attr("#waterGlass", "aria-label")).includes("0 of 2,000 logged") && (await txt(".well-water .well-quick")).includes("+100 ml") && (await count(".well-water .glass-svg")) === 1 && (await count(".well-water .bubble")) === 6);
  check("protein body starts blank and quiet", (await txt("#proteinValue")).trim() === "0" && (await txt("#proteinPct")).trim() === "0%" && (await txt("#proteinStatus")).trim() === "" && (await txt("#proteinFoot")).trim() === "No entries yet." && (await fillData()) === "0.00" && (await count("#proteinParticles .particle")) === 10 && (await attr("#proteinMetrics [data-protein-metric=\"protein\"]", "aria-selected")) === "true");
  check("fibre and calcium tabs stay hidden until targets are set", (await page.locator('#proteinMetrics [data-protein-metric="fibre"]').evaluate((el) => el.hidden)) && (await page.locator('#proteinMetrics [data-protein-metric="calcium"]').evaluate((el) => el.hidden)) && (await page.locator('#proteinMetrics [data-protein-metric="hydration"]').evaluate((el) => !el.hidden)));
  check("sleep starts unlogged with the dial preview and concise hint", (await txt("#sleepValue")).trim() === "8h 00m" && (await txt("#sleepPct")).trim() === "0%" && (await txt("#sleepHint")).trim() === "11:00 pm → 7:00 am" && (await txt("#sleepFoot")).trim() === "No sleep logged yet." && (await attr(".well-sleep", "data-sky")) === "night" && (await page.locator("#sleepReset").evaluate((el) => el.hidden)));
  check("mood, movement, basics and check-in start blank", (await txt("#moodPct")).trim() === "Not set" && (await txt("#moodFoot")).trim() === "No mood logged today." && (await txt("#basicsFoot")).trim() === "0 of 4 ticked." && (await txt("#checkinFoot")).trim() === "No check-in logged today." && (await txt("#checkinResponse")).trim() === "");

  // --- water ---
  await tap("#waterGlass");
  await wait(180);
  check("tapping the glass adds 250 ml and lifts the water", (await txt("#waterValue")).trim() === "250" && (await txt("#waterPct")).trim() === "13%" && (await yAt("#waterLiquid")) === 166 && (await txt("#waterStatus")).trim() === "1,750 ml to go." && (await txt("#waterFoot")).trim() === "1 entry today." && (await attr("#waterGlass", "aria-label")).includes("250 of 2,000 logged"));
  check("glass tap saves, offers undo and reveals reset", (await stored()).wellness.poppy.water === 250 && (await txt("#toast")).includes("Added 250 ml of water.") && !(await page.locator("#toastUndo").evaluate((el) => el.hidden)) && (await page.locator("#waterReset").evaluate((el) => el.hidden)) === false);
  await page.locator("#toastUndo").click();
  await wait(160);
  check("undo empties the glass again", (await txt("#waterValue")).trim() === "0" && (await stored()).wellness.poppy.water === 0 && (await page.locator("#waterReset").evaluate((el) => el.hidden)) === true && (await txt("#toast")).includes("Put back the way it was."));
  await tap('.well-water .well-quick [data-well-add="250"]');
  await wait();
  await tap('.well-water .well-quick [data-well-add="500"]');
  await wait(180);
  check("Glass and Bottle chips add 250 and 500 ml", (await txt("#waterValue")).trim() === "750" && (await txt("#waterPct")).trim() === "38%" && (await txt("#waterFoot")).trim() === "2 entries today." && (await txt("#toast")).includes("Added 500 ml of water.") && (await stored()).wellness.poppy.water === 750);
  await changeInput("#waterInput", 1000);
  await page.locator("#waterInput").press("Enter");
  await wait(220);
  check("custom water form adds 1,000 ml", (await txt("#waterValue")).trim() === "1,750" && (await txt("#waterStatus")).trim() === "250 ml to go." && (await txt("#toast")).includes("Added 1,000 ml of water.") && (await stored()).wellness.poppy.water === 1750);
  await changeInput("#waterInput", 0);
  await page.locator("#waterInput").press("Enter");
  await wait(180);
  check("water form rejects zero", !(await page.locator("#waterError").evaluate((el) => el.hidden)) && (await txt("#waterError")).includes("positive number") && (await txt("#waterValue")).trim() === "1,750");
  await changeInput("#waterInput", 4000);
  await page.locator("#waterInput").press("Enter");
  await wait(180);
  check("water form rejects too much for one entry", (await txt("#waterError")).includes("3,000 ml or less") && (await stored()).wellness.poppy.water === 1750);
  await changeInput("#waterInput", 250);
  await page.locator("#waterInput").press("Enter");
  await wait(260);
  check("reaching the water goal announces it", (await txt("#waterValue")).trim() === "2,000" && (await txt("#waterPct")).trim() === "100%" && (await txt("#waterStatus")).trim() === "Goal reached." && (await txt("#toast")).includes("Water goal reached: 2,000 ml.") && (await yAt("#waterLiquid")) === 26);
  await tap('.well-protein [data-protein-metric="hydration"]');
  await wait(160);
  check("hydration tab mirrors the water log on the body figure", (await txt("#proteinEyebrow")).trim() === "Hydration" && (await txt("#proteinValue")).trim() === "2,000" && (await txt("#proteinGoalLabel")).trim() === "/ 2,000 ml" && (await fillData()) === "100.00");
  await tap('.well-protein [data-protein-metric="protein"]');
  await wait(120);
  await tap("#waterReset");
  await wait(200);
  check("water Reset clears the log", (await txt("#waterValue")).trim() === "0" && (await txt("#waterStatus")).trim() === "" && (await txt("#waterFoot")).trim() === "No entries yet." && (await page.locator("#waterReset").evaluate((el) => el.hidden)) === true && (await txt("#toast")).includes("Water log cleared.") && (await stored()).wellness.poppy.water === 0);

  // --- protein ---
  await tap('.well-protein .well-quick [data-well-add="20"]');
  await wait(180);
  check("Snack chip adds 20 g and fills the figure", (await txt("#proteinValue")).trim() === "20" && (await txt("#proteinPct")).trim() === "22%" && (await txt("#proteinStatus")).trim() === "70 g to go." && (await txt("#proteinFoot")).trim() === "1 entry today." && (await fillData()) === "22.22" && (await txt("#toast")).includes("Added 20 g of protein."));
  await tap('.well-protein .well-quick [data-well-add="30"]');
  await wait(160);
  check("Meal chip adds 30 g", (await txt("#proteinValue")).trim() === "50" && (await txt("#proteinPct")).trim() === "56%" && (await txt("#proteinStatus")).trim() === "40 g to go." && (await txt("#proteinFoot")).trim() === "2 entries today.");
  await changeInput("#proteinInput", 40);
  await page.locator("#proteinInput").press("Enter");
  await wait(260);
  check("protein target met fills the body and says so", (await txt("#proteinValue")).trim() === "90" && (await txt("#proteinPct")).trim() === "100%" && (await fillData()) === "100.00" && (await txt("#proteinStatus")).trim() === "Target met." && (await attr(".well-protein", "class")).includes("is-target") && (await txt("#toast")).includes("Protein target met — 90 g logged.") && (await stored()).wellness.poppy.protein === 90);
  check("Poppy's protein tracker uses her dedicated cameo", (await page.locator(".well-protein .body-art").evaluateAll((els) => els.every((el) => el.getAttribute("src") === "public/art/poppy-protein.webp"))));
  await tap("#proteinReset");
  await wait(200);
  check("protein Reset clears the log", (await txt("#proteinValue")).trim() === "0" && (await fillData()) === "0.00" && (await txt("#proteinStatus")).trim() === "" && (await page.locator("#proteinReset").evaluate((el) => el.hidden)) === true && (await stored()).wellness.poppy.protein === 0);

  // --- sleep ---
  const sleepStore = async () => (await stored()).wellness.poppy.logs.sleep;
  const napStore = async () => (await stored()).wellness.poppy.logs.naps;
  const inputVal = async (sel) => page.locator(sel).inputValue();
  check("sleep widget autosaves, offers undo and opens from the top-right arrow", (await txt("#sleepSaved")).trim() === "Autosaves" && (await attr("#sleepOpen", "aria-label")) === "Open sleep page" && (await count("#sleepSave, #sleepLog, .sleep-options")) === 0 && (await txt("#sleepDeficit")).trim() === "On target" && (await txt("#napToggle")).includes("Nap"));
  await page.locator("#sleepBedHandle").focus();
  await page.keyboard.press("Shift+ArrowLeft");
  await wait(120);
  check("keyboard moves bedtime an hour earlier and shows pending autosave", (await attr("#sleepBedHandle", "aria-valuetext")) === "10:00 pm" && (await txt("#sleepHint")).trim() === "10:00 pm → 7:00 am" && (await txt("#sleepValue")).trim() === "9h 00m" && (await txt("#sleepPct")).trim() === "113%" && (await txt("#sleepDeficit")).trim() === "1h 00m above target" && (await txt("#sleepSaved")).trim() === "Saving…" && (await sleepStore()).length === 0);
  await wait(430);
  check("keyboard change autosaves and offers undo", (await sleepStore()).length === 1 && (await sleepStore())[0].actual === 540 && (await txt("#sleepSaved")).trim() === "Saved" && (await txt("#sleepFoot")).trim() === "Target met." && (await txt("#toast")).includes("Sleep logged: 9h 00m — target met.") && !(await page.locator("#toastUndo").evaluate((el) => el.hidden)));
  await page.keyboard.press("Shift+ArrowRight");
  await wait(520);
  check("keyboard moves bedtime back and updates the same night", (await attr("#sleepBedHandle", "aria-valuetext")) === "11:00 pm" && (await txt("#sleepHint")).trim() === "11:00 pm → 7:00 am" && (await sleepStore()).length === 1 && (await sleepStore())[0].actual === 480 && (await txt("#sleepValue")).trim() === "8h 00m");
  await page.locator("#toastUndo").click();
  await wait(200);
  check("undo restores the previous bedtime and saved log", (await attr("#sleepBedHandle", "aria-valuetext")) === "10:00 pm" && (await sleepStore()).length === 1 && (await sleepStore())[0].actual === 540 && (await txt("#sleepValue")).trim() === "9h 00m" && (await txt("#toast")).includes("Put back the way it was."));
  await changeInput("#sleepBedInput", "22:00");
  await changeInput("#sleepWakeInput", "06:00");
  await wait(120);
  check("time fields set the dial, autosave and compute the balance", (await txt("#sleepHint")).trim() === "10:00 pm → 6:00 am" && (await txt("#sleepValue")).trim() === "8h 00m" && (await txt("#sleepPct")).trim() === "100%" && (await txt("#sleepDeficit")).trim() === "On target" && (await sleepStore()).length === 1 && (await sleepStore())[0].actual === 480 && (await txt("#toast")).includes("Sleep logged: 8h 00m — target met."));
  await page.locator("#sleepBedInput").evaluate((el) => { el.value = "22:30"; el.dispatchEvent(new Event("input", { bubbles: true })); });
  await wait(80);
  check("typing a time updates duration, goal progress and deficit instantly", (await txt("#sleepHint")).trim() === "10:30 pm → 6:00 am" && (await txt("#sleepValue")).trim() === "7h 30m" && (await txt("#sleepPct")).trim() === "94%" && (await txt("#sleepDeficit")).trim() === "0h 30m below target" && (await txt("#sleepSaved")).trim() === "Saving…" && (await sleepStore())[0].actual === 480);
  await wait(560);
  check("a debounced time edit autosaves once", (await sleepStore()).length === 1 && (await sleepStore())[0].actual === 450 && (await txt("#sleepSaved")).trim() === "Saved" && (await txt("#sleepFoot")).trim() === "0h 30m short of your 8 h target." && (await txt("#toast")).includes("Sleep saved: 7h 30m (10:30 pm → 6:00 am)."));
  await changeInput("#sleepBedInput", "01:25");
  await changeInput("#sleepWakeInput", "01:10");
  await wait(100);
  check("the backward time range is not saved as a 24-hour log", (await txt("#sleepValue")).trim() === "—" && (await txt("#sleepHint")).includes("up to 16 hours") && (await txt("#sleepPct")).trim() === "—" && (await txt("#sleepDeficit")).trim() === "—" && (await txt("#sleepSaved")).trim() === "Not saved" && (await sleepStore()).length === 1 && (await sleepStore())[0].actual === 275);
  await changeInput("#sleepBedInput", "23:00");
  await changeInput("#sleepWakeInput", "07:05");
  await wait(140);
  check("overnight times update live and autosave the exact minutes", (await txt("#sleepValue")).trim() === "8h 05m" && (await txt("#sleepPct")).trim() === "101%" && (await txt("#sleepDeficit")).trim() === "0h 05m above target" && (await txt("#sleepSaved")).trim() === "Saved" && (await sleepStore()).length === 1 && (await sleepStore())[0].bed === 1380 && (await sleepStore())[0].wake === 425 && (await sleepStore())[0].actual === 485);
  await tap("#napToggle");
  await wait(160);
  check("+ Nap opens a compact popover", (await page.locator("#napPopover").evaluate((el) => el.hidden)) === false && (await attr("#napToggle", "aria-expanded")) === "true" && (await txt("#napMeta")).trim() === "30 min");
  await tap("#napAdd");
  await wait(180);
  check("adding a nap saves it, lists today and offers undo", (await napStore()).length === 1 && (await napStore())[0].minutes === 30 && (await txt("#napToday")).includes("1:00 pm → 1:30 pm") && (await txt("#sleepNapSummary")).trim() === "1 nap · 30 min" && (await txt("#toast")).includes("Nap added: 1:00 pm → 1:30 pm (30 min).") && (await page.locator("#toastUndo").isVisible()));
  await tap("#napAdd");
  await wait(120);
  check("duplicate naps are rejected", (await txt("#napError")).trim() === "That nap is already logged." && (await napStore()).length === 1);
  await changeInput("#napStart", "13:15");
  await changeInput("#napEnd", "13:45");
  await tap("#napAdd");
  await wait(120);
  check("overlapping naps are rejected", (await txt("#napError")).trim() === "That nap overlaps another nap." && (await napStore()).length === 1);
  await changeInput("#napStart", "10:00");
  await changeInput("#napEnd", "15:00");
  await tap("#napAdd");
  await wait(120);
  check("naps longer than four hours are rejected", (await txt("#napError")).includes("up to 4 hours") && (await napStore()).length === 1);
  await changeInput("#napStart", "14:00");
  await changeInput("#napEnd", "14:45");
  await tap("#napAdd");
  await wait(180);
  check("a second, separate nap is added", (await napStore()).length === 2 && (await txt("#sleepNapSummary")).trim() === "2 naps · 1h 15m" && (await txt("#napToday")).includes("2:00 pm → 2:45 pm"));
  await tap('[data-nap-del]');
  await wait(180);
  check("removing a nap updates today's list", (await napStore()).length === 1 && (await napStore())[0].start === 840 && (await txt("#toast")).includes("Nap removed.") && (await txt("#sleepNapSummary")).trim() === "1 nap · 45 min");
  await tap("#napClose");
  await wait(120);
  check("closing the popover returns focus to + Nap", (await page.locator("#napPopover").evaluate((el) => el.hidden)) === true && (await attr("#napToggle", "aria-expanded")) === "false" && (await page.evaluate(() => document.activeElement && document.activeElement.id)) === "napToggle");

  // --- dedicated sleep page ---
  await tap("#sleepOpen");
  await wait(320);
  check("the top-right arrow opens the dedicated sleep page", (await attr("body", "data-page")) === "sleep" && (await page.evaluate(() => location.hash)) === "#/sleep" && (await page.locator("#sleepPage").isVisible()) && (await txt("#sleepPageTitle")).trim() === "Sleep" && (await txt("#sleepPageGoal")).trim() === "8 h" && (await inputVal("#sleepPageBed")) === "23:00" && (await inputVal("#sleepPageWake")) === "07:05" && (await txt("#sleepEditorStatus")).trim() === "Saved");
  check("sleep page shows stats, a seven-night chart and history", (await txt("#sleepPageStats")).includes("7-night average") && (await txt("#sleepPageStats")).includes("8h 05m") && (await txt("#sleepPageStats")).includes("0h 05m extra") && (await count("#sleepChart .sleep-bar-col")) === 7 && (await count("#sleepChart .sleep-bar-col:not(.is-empty)")) === 1 && (await txt("#sleepHistoryCount")).trim() === "1 night" && (await txt("#sleepHistory")).includes("8h 05m") && (await txt("#sleepQuality")).includes("No quality ratings yet"));
  await changeInput("#sleepPageBed", "22:30");
  await wait(160);
  check("editing a night on the sleep page previews immediately", (await txt("#sleepEditorValue")).trim() === "8h 35m" && (await txt("#sleepEditorHint")).includes("10:30 pm → 7:05 am") && (await txt("#sleepEditorStatus")).trim() === "Saved" && (await sleepStore()).length === 1 && (await sleepStore())[0].actual === 515);
  await changeInput("#sleepPageWake", "06:30");
  await wait(160);
  check("sleep page edits autosave and keep one record per date", (await txt("#sleepEditorValue")).trim() === "8h 00m" && (await txt("#sleepEditorStatus")).trim() === "Saved" && (await sleepStore()).length === 1 && (await sleepStore())[0].actual === 480 && (await txt("#toast")).includes("Sleep logged: 8h 00m — target met."));
  await changeInput("#sleepPageNotes", "Woke once");
  await changeInput("#sleepPageAwake", "15");
  await wait(160);
  check("notes and awake minutes autosave from the sleep page", (await txt("#sleepEditorValue")).trim() === "7h 45m" && (await txt("#sleepEditorHint")).includes("15 min awake") && (await sleepStore())[0].awake === 15 && (await sleepStore())[0].actual === 465 && (await sleepStore())[0].notes === "Woke once");
  await tap('[data-sleep-page-quality="4"]');
  await wait(160);
  check("quality can be rated on the sleep page", (await attr('[data-sleep-page-quality="4"]', "aria-pressed")) === "true" && (await sleepStore())[0].quality === 4 && (await txt("#sleepQuality")).includes("4.0") && (await txt("#sleepQuality")).includes("1 rated night"));
  await changeInput("#sleepPageDate", "2026-12-26");
  await wait(100);
  check("choosing another date loads that night", (await txt("#sleepEditorStatus")).trim() === "No night logged yet" && (await inputVal("#sleepPageBed")) === "23:00" && (await inputVal("#sleepPageWake")) === "07:00" && (await page.locator("#sleepPageDelete").evaluate((el) => el.hidden)) === true);
  await changeInput("#sleepPageBed", "23:30");
  await wait(160);
  check("a past night is added from the sleep page", (await sleepStore()).length === 2 && (await sleepStore())[0].date === "2026-12-26" && (await sleepStore())[0].actual === 450 && (await txt("#toast")).includes("Sleep updated for Sat 26 Dec: 7h 30m.") && (await txt("#sleepHistoryCount")).trim() === "2 nights" && (await count("#sleepChart .sleep-bar-col:not(.is-empty)")) === 2 && (await txt("#sleepPageStats")).includes("7h 38m") && (await page.locator("#sleepPageDelete").evaluate((el) => el.hidden)) === false);
  await changeInput("#sleepNapDate", "2026-12-26");
  await changeInput("#sleepNapStart", "06:00");
  await changeInput("#sleepNapEnd", "06:30");
  await tap("#sleepPageNapAdd");
  await wait(140);
  check("a nap overlapping night sleep is rejected", (await txt("#sleepNapError")).trim() === "That nap overlaps your night sleep." && (await napStore()).length === 1);
  await changeInput("#sleepNapStart", "13:00");
  await changeInput("#sleepNapEnd", "13:30");
  await tap("#sleepPageNapAdd");
  await wait(180);
  check("the sleep page adds and lists naps", (await napStore()).length === 2 && (await txt("#sleepNapError")).trim() === "" && (await count("#sleepNapList .sleep-nap-row")) === 2 && (await txt("#sleepNapTotal")).trim() === "2 naps · 1h 15m" && (await txt("#toast")).includes("Nap added: 1:00 pm → 1:30 pm (30 min)."));
  await tap('[data-sleep-edit="2026-12-26"]');
  await wait(120);
  check("Edit on a history row loads that night", (await inputVal("#sleepPageDate")) === "2026-12-26" && (await inputVal("#sleepPageBed")) === "23:30" && (await txt("#sleepEditorStatus")).trim() === "Saved");
  await tap("#sleepPageDelete");
  await wait(180);
  check("Remove this night deletes only that record", (await sleepStore()).length === 1 && (await sleepStore())[0].date !== "2026-12-26" && (await txt("#toast")).includes("Removed that sleep record.") && (await txt("#sleepHistoryCount")).trim() === "1 night");
  await page.reload({ waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  await wait(420);
  check("sleep page data survives a reload", (await attr("body", "data-page")) === "sleep" && (await txt("#sleepHistoryCount")).trim() === "1 night" && (await txt("#sleepHistory")).includes("7h 45m") && (await count("#sleepNapList .sleep-nap-row")) === 2 && (await txt("#sleepPageStats")).includes("7h 45m"));
  await tap("#sleepPageBack");
  await wait(240);
  check("back returns to Everyday care with saved sleep", (await attr("body", "data-page")) === "care" && (await page.evaluate(() => location.hash)) === "#/care" && (await txt("#sleepValue")).trim() === "7h 45m" && (await txt("#sleepPct")).trim() === "97%" && (await txt("#sleepFoot")).trim() === "0h 15m short of your 8 h target." && (await txt("#sleepNapSummary")).trim() === "1 nap · 45 min" && (await txt("#sleepNapSummary")).includes("45 min"));
  await tap("#sleepOpen");
  await wait(240);
  page.once("dialog", (dialog) => dialog.accept());
  await tap("#sleepReset");
  await wait(240);
  check("clearing sleep history removes nights and naps", (await sleepStore()).length === 0 && (await napStore()).length === 0 && (await txt("#sleepHistoryCount")).trim() === "0 nights" && (await txt("#sleepHistory")).includes("No nights logged yet") && (await txt("#sleepPageFoot")).trim() === "0 nights and 0 naps saved." && (await page.locator("#sleepReset").evaluate((el) => el.hidden)) === true && (await txt("#toast")).includes("Sleep history cleared."));
  await tap("#sleepPageBack");
  await wait(240);
  check("sleep returns to the clean dial preview after clearing", (await txt("#sleepValue")).trim() === "8h 00m" && (await txt("#sleepPct")).trim() === "0%" && (await txt("#sleepHint")).trim() === "11:00 pm → 7:00 am" && (await txt("#sleepFoot")).trim() === "No sleep logged yet." && (await page.locator("#sleepNapSummary").evaluate((el) => el.hidden)) === true);

  // --- mood ---
  await tap('[data-well-mood="4"]');
  await wait(160);
  check("picking a mood highlights it", (await txt("#moodPct")).trim() === "Good" && (await txt("#moodFoot")).trim() === "Selected: Good (not logged yet)." && (await attr('[data-well-mood="4"]', "aria-checked")) === "true" && (await txt("#toast")).includes("Mood set to Good."));
  await tap(".mood-details summary");
  await tap('[data-mood-tag="Calm"]');
  await wait(100);
  await changeInput("#moodNote", "Slow Sunday");
  await tap("#moodSave");
  await wait(240);
  check("logging mood saves the face, tag and note", (await txt("#moodLogCount")).trim() === "1 check-in" && (await txt("#moodFoot")).includes("Last logged") && (await txt("#moodFoot")).includes("Good · Calm · “Slow Sunday”") && (await txt("#toast")).includes("Mood check-in saved: Good.") && (await stored()).wellness.poppy.logs.mood.length === 1 && (await attr('[data-mood-tag="Calm"]', "aria-pressed")) === "false");
  await page.locator("#toastUndo").click();
  await wait(180);
  check("undo removes the mood check-in", (await txt("#moodLogCount")).trim() === "0 check-ins" && (await txt("#moodFoot")).trim() === "Selected: Good (not logged yet)." && (await stored()).wellness.poppy.logs.mood.length === 0);

  // --- movement ---
  await page.locator("#movementQuick").click();
  await page.locator("#movementPhrase").fill("Walked 2.5 km in 30 minutes.");
  await page.locator("#movementParseForm button").click();
  await page.locator("#movementSave").click();
  check("Movement logs a distance from text", (await txt("#movementPageProgress")).includes("2.5 / 3 km"));
  await page.locator("#movementUndo").click();
  check("Movement undo clears the activity", (await stored()).wellness.poppy.logs.move.length === 0);
  await page.locator("#movementClose").click();
  await page.waitForFunction(() => location.hash === "#/care");

  // --- daily basics ---
  check("four default basics in order", (await page.locator("#basicsList").evaluate((el) => el.innerText.replace(/\s+/g, " ").trim())) === "Vitamins Medicine Daylight Stretch" && (await count("#basicsList .basic-btn")) === 4);
  for (const id of ["vitamins", "meds", "daylight"]) { await tap('[data-well-basic="' + id + '"]'); await wait(120); }
  check("ticking basics updates count and foot", (await txt("#basicsCount")).trim() === "3/4" && (await txt("#basicsFoot")).trim() === "3 of 4 ticked." && (await attr('[data-well-basic="vitamins"]', "aria-pressed")) === "true" && (await txt("#toast")).includes("“Daylight” ticked off."));
  await tap('[data-well-basic="stretch"]');
  await wait(180);
  const basicDbg = JSON.stringify({ c: await txt("#basicsCount"), f: await txt("#basicsFoot"), cls: await attr('[data-well-basic="stretch"]', "class"), toast: await txt("#toast"), s: (await stored()).wellness.poppy.basics });
  check("ticking the last basic celebrates once", (await txt("#basicsCount")).trim() === "4/4" && (await txt("#basicsFoot")).trim() === "All 4 ticked." && (await attr('[data-well-basic="stretch"]', "class")).includes("is-done") && (await txt("#toast")).includes("All basics ticked.") && (await stored()).wellness.poppy.checkedBasics.ids.vitamins === true && (await stored()).wellness.poppy.checkedBasics.ids.stretch === true, basicDbg);
  await tap('[data-well-basic="vitamins"]');
  await wait(160);
  check("unticking a basic updates the count", (await txt("#basicsCount")).trim() === "3/4" && (await attr('[data-well-basic="vitamins"]', "aria-pressed")) === "false" && (await txt("#toast")).includes("“Vitamins” unticked."));
  await tap('[data-well-basic="vitamins"]');
  await wait(160);

  // --- body & mind check-in ---
  await setRange("#checkinStress", 2);
  await setRange("#checkinComfort", 5);
  await wait(160);
  check("check-in sliders update labels and live response", (await txt("#checkinStressVal")).trim() === "2/5" && (await txt("#checkinComfortVal")).trim() === "5/5" && (await txt("#checkinResponse")).trim() === "Low stress, comfortable body.");
  await tap('[data-checkin-tag="Feeling fresh"]');
  await wait(100);
  await changeInput("#checkinNote", "Good walk");
  await tap("#checkinSave");
  await wait(240);
  check("saving the check-in stores stress, comfort, tag and note", (await txt("#checkinPct")).trim() === "Logged" && (await txt("#checkinResponse")).trim() === "Low stress, comfortable body." && (await txt("#checkinFoot")).includes("stress 2/5 · comfort 5/5 · Feeling fresh.") && (await txt("#checkinLogCount")).trim() === "1 check-in" && (await txt("#toast")).includes("Check-in saved. Low stress, comfortable body.") && (await stored()).wellness.poppy.logs.checkin.length === 1 && (await stored()).wellness.poppy.logs.checkin[0].note === "Good walk");

  // --- customisation: hide, reorder, resize, targets, custom tracker ---
  await tap("#careCustomizeBtn");
  await wait(320);
  check("customisation modal opens with preview and all 8 trackers", !(await page.locator("#careModal").evaluate((el) => el.hidden)) && (await txt("#careModalEyebrow")).trim() === "Poppy\u2019s Everyday care" && (await count("#carePreview .pv-tile")) === 8 && (await count("#careList .care-row")) === 8 && (await txt("#carePrivacy")).includes("never raw logs or notes") && (await txt("#carePrivacy")).includes("not signed-in accounts"));
  await page.locator('[data-care-vis="mood"]').uncheck();
  await wait(220);
  check("hiding a tracker removes it from the dashboard but keeps its tile state", (await page.locator('.well-card[data-well="mood"]').evaluate((el) => el.hidden)) === true && (await attr('#carePreview [data-pv="mood"]', "class")).includes("is-off") && (await txt("#toast")).includes("“Mood” hidden. History kept.") && (await stored()).wellness.poppy.config.hidden.includes("mood") && (await txt("#moodFoot")).includes("Selected: Good"));
  await page.locator('[data-care-vis="mood"]').check();
  await wait(220);
  check("showing the tracker again restores it", (await page.locator('.well-card[data-well="mood"]').evaluate((el) => el.hidden)) === false && (await txt("#toast")).includes("“Mood” shown.") && (await stored()).wellness.poppy.config.hidden.length === 0);
  await page.locator('[data-care-up="move"]').click();
  await wait(200);
  const pvOrder = await page.locator("#carePreview .pv-tile").evaluateAll((els) => els.slice(0, 4).map((el) => el.dataset.pv).join(","));
  const gridOrder = await page.locator("#wellnessGrid > .well-card[data-well]").evaluateAll((els) => els.slice(0, 4).map((el) => el.dataset.well).join(","));
  check("moving Movement earlier reorders preview and dashboard together", pvOrder === "water,protein,sleep,move" && gridOrder === "water,protein,sleep,move" && (await stored()).wellness.poppy.config.order[3] === "move");
  await page.locator('[data-care-down="move"]').click();
  await wait(200);
  check("moving it later restores the default order", (await page.locator("#wellnessGrid > .well-card[data-well]").evaluateAll((els) => els.slice(0, 4).map((el) => el.dataset.well).join(","))) === "water,protein,sleep,mood");
  await page.locator('[data-care-size="mood"]').selectOption("compact");
  await wait(180);
  check("size selector changes a widget to compact", (await attr('.well-card[data-well="mood"]', "data-size")) === "compact" && (await stored()).wellness.poppy.config.sizes.mood === "compact");
  await page.locator('[data-care-size="mood"]').selectOption("expanded");
  await wait(160);
  check("size selector changes a widget to expanded", (await attr('.well-card[data-well="mood"]', "data-size")) === "expanded" && (await stored()).wellness.poppy.config.sizes.mood === "expanded");
  await page.locator('[data-care-size="mood"]').selectOption("normal");
  await wait(160);
  await changeInput('[data-care-target="water"]', 2500);
  await wait(200);
  check("changing the water target updates goal and capacity", (await stored()).wellness.poppy.config.targets.water === 2500 && (await txt("#waterGoalLabel")).trim() === "/ 2,500 ml" && (await attr('[data-care-target="water"]', "value")) === "2500");
  await changeInput('[data-care-target="water"]', 2000);
  await wait(180);
  await changeInput('[data-care-target="fibre"]', 25);
  await wait(220);
  check("setting a fibre target reveals its tab", (await page.locator('#proteinMetrics [data-protein-metric="fibre"]').evaluate((el) => el.hidden)) === false && (await stored()).wellness.poppy.config.targets.fibre === 25);
  await changeInput('[data-care-target="fibre"]', 0);
  await wait(220);
  check("clearing the fibre target hides its tab again", (await page.locator('#proteinMetrics [data-protein-metric="fibre"]').evaluate((el) => el.hidden)) === true && (await stored()).wellness.poppy.config.targets.fibre === 0);

  // custom tracker: validation, creation, duplicate guard
  await page.locator('#careCustomForm button[type="submit"]').click();
  await wait(180);
  check("custom tracker needs a name", !(await page.locator("#careCustomError").evaluate((el) => el.hidden)) && (await txt("#careCustomError")).includes("Give your tracker a short name first."));
  await page.locator("#careCustomName").fill("Evening walk");
  await page.locator("#careCustomType").selectOption("duration");
  await wait(120);
  await page.locator("#careCustomUnit").fill("min");
  await page.locator("#careCustomTarget").fill("30");
  await page.locator("#careCustomIcon").selectOption("i-heart");
  await page.locator("#careCustomColor").selectOption("sage");
  await page.locator('#careCustomForm button[type="submit"]').click();
  await wait(260);
  check("custom tracker is created and added to layout", (await txt("#toast")).includes("“Evening walk” added.") && (await count("#carePreview .pv-tile")) === 9 && (await count("#careList .care-row")) === 9 && (await count(".well-custom")) === 1 && (await allTxt(".well-custom .well-title")).includes("Evening walk") && (await stored()).wellness.poppy.config.custom.length === 1 && (await stored()).wellness.poppy.config.custom[0].target === 30 && (await stored()).wellness.poppy.config.custom[0].type === "duration");
  await page.locator("#careCustomName").fill("Evening walk");
  await page.locator("#careCustomType").selectOption("duration");
  await page.locator('#careCustomForm button[type="submit"]').click();
  await wait(200);
  check("duplicate custom tracker name is rejected", (await txt("#careCustomError")).includes("already have a tracker with that name") && (await stored()).wellness.poppy.config.custom.length === 1);
  await page.keyboard.press("Escape");
  await wait(320);
  check("Esc closes the customisation modal", await page.locator("#careModal").evaluate((el) => el.hidden));
  const customId = await page.evaluate(() => { const c = JSON.parse(localStorage.getItem("dearme-2027-v1")).wellness.poppy.config.custom; return c.length ? c[0].id : ""; });
  await tap('.well-custom [data-custom-add="' + customId + '"][data-amount="15"]');
  await wait(200);
  check("custom tracker chip adds progress", (await txt('.well-custom [data-custom-figure="' + customId + '"]')).trim() === "15" && (await txt('.well-custom [data-custom-summary="' + customId + '"]')).trim() === "15 / 30 min" && (await txt('.well-custom [data-custom-foot="' + customId + '"]')).trim() === "15 min to go." && (await stored()).wellness.poppy.customValues[customId] === 15);
  await tap('.well-custom [data-custom-add="' + customId + '"][data-amount="15"]');
  await wait(240);
  check("custom tracker target met", (await txt('.well-custom [data-custom-summary="' + customId + '"]')).trim() === "30 / 30 min" && (await txt('.well-custom [data-custom-foot="' + customId + '"]')).trim() === "Target met." && (await attr(".well-custom", "class")).includes("is-target") && (await txt("#toast")).includes("“Evening walk” target met."));
  await tap('.well-custom [data-custom-reset="' + customId + '"]');
  await wait(200);
  check("custom tracker Reset clears its value", (await txt('.well-custom [data-custom-summary="' + customId + '"]')).trim() === "0 / 30 min" && (await txt('.well-custom [data-custom-foot="' + customId + '"]')).trim() === "30 min to go." && (await stored()).wellness.poppy.customValues[customId] === 0);

  // --- sharing is opt-in and per profile ---
  check("nothing is shared by default", (await page.locator("#wellShared").evaluate((el) => el.hidden)) === true && (await stored()).wellness.poppy.config.share.water === false);
  await tap("#careCustomizeBtn");
  await wait(320);
  await page.locator('[data-care-share="water"]').check();
  await wait(220);
  check("ticking a share updates saved config and toast", (await stored()).wellness.poppy.config.share.water === true && (await txt("#toast")).includes("Water will be visible to Tany on their page."));
  await page.keyboard.press("Escape");
  await wait(320);
  check("my own page does not show my shared strip", (await page.locator("#wellShared").evaluate((el) => el.hidden)) === true);
  await tap('.persona-btn[data-persona="tany"]');
  await wait(750);
  check("shared summary appears on Tany's care header", (await page.locator("#wellShared").evaluate((el) => el.hidden)) === false && (await txt("#wellShared")).includes("Poppy chose to share with you") && (await txt("#wellShared")).includes("Water") && (await txt("#wellShared")).includes("nothing logged yet"));
  check("Tany has his own blank care log and no Poppy custom trackers", (await txt("#waterValue")).trim() === "0" && (await txt("#proteinValue")).trim() === "0" && (await txt("#sleepValue")).trim() === "8h 00m" && (await txt("#sleepFoot")).trim() === "No sleep logged yet." && (await txt("#basicsCount")).trim() === "0/4" && (await count(".well-custom")) === 0 && (await txt("#wellnessEyebrow")).trim() === "Tany’s body & being" && (await txt("#moodTitle")).trim() === "How are you, Tany?");
  await tap('.persona-btn[data-persona="poppy"]');
  await wait(750);
  await tap("#careCustomizeBtn");
  await wait(320);
  await page.locator('[data-care-share="water"]').uncheck();
  await wait(220);
  check("unticking the share turns it off", (await stored()).wellness.poppy.config.share.water === false && (await txt("#toast")).includes("Water is no longer shared."));
  await page.keyboard.press("Escape");
  await wait(320);
  await tap('.persona-btn[data-persona="tany"]');
  await wait(750);
  check("unticked tracker disappears from Tany's header", (await page.locator("#wellShared").evaluate((el) => el.hidden)) === true && (await txt("#wellShared")) === "");

  // Tany logs his own day; Poppy's stays separate
  check("Tany's protein tracker uses his dedicated cameo", (await page.locator(".well-protein .body-art").evaluateAll((els) => els.every((el) => el.getAttribute("src") === "public/art/tany-protein.webp"))));
  await tap("#waterGlass");
  await wait(140);
  await tap('.well-protein .well-quick [data-well-add="30"]');
  await wait(140);
  await tap('[data-well-basic="meds"]');
  await wait(140);
  await tap('[data-well-mood="2"]');
  await wait(180);
  check("Tany logs his own water, protein, basics and mood", (await txt("#waterValue")).trim() === "250" && (await txt("#proteinValue")).trim() === "30" && (await txt("#proteinPct")).trim() === "33%" && (await fillData()) === "33.33" && (await txt("#basicsCount")).trim() === "1/4" && (await txt("#moodPct")).trim() === "A bit off" && (await stored()).wellness.tany.water === 250 && (await stored()).wellness.tany.protein === 30 && (await stored()).wellness.tany.checkedBasics.ids.meds === true && (await stored()).wellness.tany.checkedBasics.ids.vitamins !== true && (await stored()).wellness.tany.water === 250 && (await stored()).wellness.poppy.water === 0);
  await page.waitForTimeout(900);
  await page.locator("#wellness").scrollIntoViewIfNeeded();
  await wait(250);
  await page.screenshot({ path: path.join(OUT, "qa-wellness-tany.png") });
  await tap('.persona-btn[data-persona="poppy"]');
  await wait(800);
  check("Poppy's care log is untouched by Tany's", (await txt("#waterValue")).trim() === "0" && (await txt("#proteinValue")).trim() === "0" && (await txt("#basicsCount")).trim() === "4/4" && (await txt("#moodPct")).trim() === "Good" && (await txt("#moodFoot")).includes("Selected: Good") && (await txt("#sleepFoot")).trim() === "No sleep logged yet." && (await txt("#checkinPct")).trim() === "Logged" && (await count(".well-custom")) === 1 && (await stored()).wellness.tany.water === 250 && (await stored()).wellness.tany.protein === 30);

  // --- modal: restore defaults keeps logs and custom trackers ---
  await tap("#careCustomizeBtn");
  await wait(320);
  await page.locator('[data-care-vis="move"]').uncheck();
  await wait(200);
  await page.locator("#careResetBtn").click();
  await wait(260);
  const afterReset = await stored();
  const defOrder = afterReset.wellness.poppy.config.order;
  check("Restore defaults resets order, hidden, sizes and targets but keeps logs", afterReset.wellness.poppy.config.hidden.length === 0 && defOrder[0] === "water" && defOrder[3] === "mood" && defOrder.length === 9 && afterReset.wellness.poppy.config.sizes.mood === "expanded" && afterReset.wellness.poppy.config.sizes.basics === "expanded" && afterReset.wellness.poppy.config.sizes.weight === "expanded" && afterReset.wellness.poppy.config.targets.water === 2000 && afterReset.wellness.poppy.config.targets.protein === 90 && afterReset.wellness.poppy.config.targets.sleep === 480 && afterReset.wellness.poppy.config.targets.runKm === 3 && afterReset.wellness.poppy.config.custom.length === 1 && afterReset.wellness.poppy.water === 0 && (await page.locator('.well-card[data-well="move"]').evaluate((el) => el.hidden)) === false && (await txt("#toast")).includes("Defaults restored. Logs and custom trackers are untouched."));
  await page.keyboard.press("Escape");
  await wait(320);

  // --- palette: jump to care + quick logs ---
  await page.evaluate(() => window.scrollTo(0, 0));
  await wait(220);
  await page.keyboard.press("Control+k");
  await wait(300);
  await page.keyboard.type("everyday care");
  await wait(200);
  check("palette finds Everyday care", (await count(".palette-item")) === 1 && (await txt(".palette-item")).includes("Everyday care"));
  await page.keyboard.press("Enter");
  await wait(1000);
  const palWell = await page.evaluate(() => ({ top: Math.round(document.querySelector("#wellness").getBoundingClientRect().top), page: document.body.dataset.page, hash: location.hash }));
  check("palette Everyday care opens the care page at the top", palWell.page === "care" && palWell.hash === "#/care" && palWell.top >= 0 && palWell.top < 400 && (await attr('.nav-item[data-page="care"]', "class")).includes("is-active"), JSON.stringify(palWell));
  await page.keyboard.press("Control+k");
  await wait(300);
  await page.keyboard.type("glass of water");
  await wait(200);
  check("palette finds the water quick action", (await count(".palette-item")) === 1 && (await txt(".palette-item")).includes("Log a glass of water"));
  await page.keyboard.press("Enter");
  await wait(500);
  check("palette water action logs 250 ml", (await txt("#waterValue")).trim() === "250" && (await txt("#waterPct")).trim() === "13%" && (await txt("#waterStatus")).trim() === "1,750 ml to go." && (await stored()).wellness.poppy.water === 250 && (await stored()).wellness.tany.water === 250);
  await page.keyboard.press("Control+k");
  await wait(300);
  await page.keyboard.type("protein meal");
  await wait(200);
  await page.keyboard.press("Enter");
  await wait(500);
  check("palette protein action logs 30 g", (await txt("#proteinValue")).trim() === "30" && (await txt("#proteinPct")).trim() === "33%" && (await stored()).wellness.poppy.protein === 30 && (await stored()).wellness.tany.protein === 30 && (await txt("#toast")).includes("Added 30 g of protein."));

  // --- Start fresh empties both logs and custom trackers ---
  await page.locator('.profile-btn[data-action="settings"]').click();
  await page.locator("#resetStartBtn").click();
  await page.locator("#resetConfirmBtn").click();
  await wait(600);
  check("Start fresh empties both care logs and custom trackers", (await txt("#waterValue")).trim() === "0" && (await yAt("#waterLiquid")) === 186 && (await fillData()) === "0.00" && (await txt("#sleepValue")).trim() === "8h 00m" && (await txt("#sleepFoot")).trim() === "No sleep logged yet." && (await txt("#movementMiniProgress")).startsWith("0 /") && (await txt("#basicsCount")).trim() === "0/4" && (await count(".well-custom")) === 0 && (await txt("#moodPct")).trim() === "Not set" && (await txt("#checkinPct")).trim() === "Not set" && (await page.locator("#waterReset").evaluate((el) => el.hidden)) === true && (await page.locator("#sleepReset").evaluate((el) => el.hidden)) === true && (await txt("#toast")).includes("Everything cleared."));
  check("Start fresh stores both care logs blank", await page.evaluate(() => { const w = (JSON.parse(localStorage.getItem("dearme-2027-v1") || "{}").wellness) || {}; const blank = (o) => !!o && o.water === 0 && o.protein === 0 && o.sleep === 0 && o.move === 0 && o.mood === 0 && o.energy === 0 && Object.keys(o.checkedBasics.ids).length === 0 && o.config.custom.length === 0 && o.config.share.water === false; return blank(w.poppy) && blank(w.tany); }));

  // --- a hand-edited or corrupted save is clamped on load ---
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem("dearme-2027-v1") || "{}");
    s.wellness = { poppy: { water: 99999, protein: -40, sleep: 5000, move: 9999, mood: 9, energy: -3, basics: { vitamins: 1, meds: "yes", daylight: true }, checkedBasics: { ids: { vitamins: true, meds: true, daylight: true } } }, tany: "broken" };
    localStorage.setItem("dearme-2027-v1", JSON.stringify(s));
  });
  await page.reload({ waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  await wait(450);
  check("out-of-range care values are clamped on load", (await txt("#waterValue")).trim() === "6,000" && (await txt("#waterPct")).trim() === "300%" && (await txt("#waterStatus")).trim() === "Goal reached." && (await yAt("#waterLiquid")) === 26 && (await txt("#proteinValue")).trim() === "0" && (await fillData()) === "0.00" && (await txt("#sleepValue")).trim() === "16h 00m" && (await txt("#sleepHint")).trim() === "11:00 pm → 3:00 pm" && (await txt("#sleepFoot")).trim() === "No sleep logged yet." && (await txt("#movementMiniProgress")).startsWith("0 /") && (await txt("#basicsCount")).trim() === "3/4" && (await txt("#moodPct")).trim() === "Happy");
  await tap('.persona-btn[data-persona="tany"]');
  await wait(800);
  check("a broken care log falls back to a blank one", (await txt("#waterValue")).trim() === "0" && (await txt("#proteinValue")).trim() === "0" && (await txt("#sleepValue")).trim() === "8h 00m" && (await txt("#sleepFoot")).trim() === "No sleep logged yet." && (await txt("#basicsCount")).trim() === "0/4");

  check("no console/page errors during entire run", errors.length === 0, errors.slice(0, 4).join(" | "));
  console.log("\n============================================");
  console.log(`RESULT: ${passed} passed, ${failures.length} failed`);
  if (failures.length) console.log("FAILURES:\n - " + failures.join("\n - "));
  if (errors.length) console.log("CONSOLE ERRORS:\n - " + errors.join("\n - "));
  await browser.close();
  process.exit(failures.length ? 1 : 0);
})().catch((e) => { console.error("TEST RUNNER CRASH:", e); process.exit(2); });
