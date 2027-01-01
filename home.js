window.createLittleHome = function createLittleHome(api) {
  const root = document.createElement("section");
  root.id = "homeStudio";
  root.className = "home-shell";
  root.dataset.page = "today";
  const el = (id) => document.getElementById(id);
  const esc = api.esc;
  const click = (action, label) => `<button class="home-small" type="button" data-home-action="${action}">${label}</button>`;
  const names = {care:"Care today", scene:"Our Little Home", brief:"Upcoming", together:"Together", memories:"Memory shelf"};
  const button = (type, label) => `<button class="btn btn-secondary btn-small" type="${type}">${label}</button>`;
  root.innerHTML = `
    <details class="home-utility today-command" id="homeCommandPanel">
      <summary>Quick command</summary>
      <form class="home-command" id="homeCommand"><label class="sr-only" for="homeInput">Quick command</label><input class="home-input" id="homeInput" required maxlength="160" placeholder="Log 250 ml water or plan dinner together"><button type="submit" class="btn btn-primary btn-small">Open</button></form>
    </details>
    <p class="home-status" id="homeStatus" role="status"></p>
    <section id="homeLayout" class="home-utility" hidden aria-label="Arrange dashboard cards"><div id="homeLayoutRows" class="home-tools"></div></section>
    <div class="home-grid" id="homeGrid">
      <article class="home-tile" data-home-tile="scene">
        <header class="home-tile-head"><h2>Our Little Home</h2><span class="home-meta" id="homeDate"></span></header>
        <button type="button" class="home-cover" id="homeCover" data-home-action="open-home" aria-haspopup="dialog" aria-controls="homeDialog">
          <img src="public/art/little-home.svg" alt="" width="820" height="490"><span>Visit home <span aria-hidden="true">↗</span></span>
        </button>
        <p id="homeSceneStatus" class="home-scene-caption"></p>
        <dialog id="homeDialog" class="home-dialog" aria-labelledby="homeDialogTitle">
        <header class="home-tile-head"><div><h2 id="homeDialogTitle">Our Little Home</h2><p>Grow individually, build together.</p></div>${click("close-home","Close")}</header>
        <div class="home-scene" id="homeScene">
          <img src="public/art/little-home.svg" alt="Isometric cottage with a garden, veranda and two windows" width="820" height="490">
          <svg id="homeGrowth" class="home-growth" viewBox="0 0 820 490" aria-hidden="true"></svg>
          <button type="button" class="home-object" style="--x:45%;--y:53%" data-home-action="poppy" aria-pressed="false">Poppy</button>
          <button type="button" class="home-object" style="--x:63%;--y:48%" data-home-action="tany" aria-pressed="false">Tany</button>
          <button type="button" class="home-object" style="--x:58%;--y:64%" data-home-action="plans" aria-pressed="false">Lamps</button>
          <button type="button" class="home-object" style="--x:36%;--y:70%" data-home-action="garden" aria-pressed="false">Garden</button>
          <button type="button" class="home-object" style="--x:73%;--y:60%" data-home-action="focus" aria-pressed="false">Focus tree</button>
          <button type="button" class="home-object" style="--x:68%;--y:79%" data-home-action="notes">Letter</button>
          <button type="button" class="home-object" style="--x:55%;--y:84%" data-home-action="shelf" aria-pressed="false">Memory shelf</button>
        </div>
        <details><summary>Contribution history</summary><ul class="home-listed" id="homeHistory"></ul></details></dialog>
      </article>
      <article class="home-tile" data-home-tile="brief"><header class="home-tile-head"><h2 id="homeBriefTitle">Upcoming</h2><a href="#/planner" class="home-open-link">Planner ↗</a></header><div id="homeBrief" class="home-upcoming"></div><p id="homeSuggestion" class="home-suggestion"></p>
        <div class="home-line">${click("routine","Plan a pause")}</div>
        <details class="home-secondary" id="todayReflectionTools"><summary>Reflection and insights</summary><details><summary>Evening reflection</summary><p id="homeQuestion"></p><form class="home-line" id="homeReflect"><label>Private reflection<textarea id="homeReflection" rows="3" maxlength="500"></textarea></label>${button("submit","Save reflection")}</form></details>
        <details><summary>This week</summary><div id="homeWeek"></div></details>
        <details><summary>Optional local Ollama prompt</summary><p>Uses plan and habit counts when you request a prompt.</p><form class="home-line" id="homeOllama"><label>Installed model<input class="home-input" id="homeModel" maxlength="100" required></label>${button("submit","Generate a reflection prompt")}</form><p id="homeOllamaResult" role="status"></p></details></details>
      </article>
      <article class="home-tile" data-home-tile="care"><header class="home-tile-head"><h2>Care today</h2><a href="#/care" class="home-open-link">Everyday care ↗</a></header>
        <div id="todayCareMirror" data-compact></div><div class="today-care-links" id="todayCareLinks"></div>
        <button type="button" class="link-btn today-care-expand" id="todayCareExpand" aria-expanded="false" aria-controls="todayCareMirror">Show all trackers</button>
      </article>
      <article class="home-tile" data-home-tile="together"><h2>Together</h2>
        <div class="home-together-summary"><div id="todayMoneyObject"></div><div><p id="homeAnniversary"></p><p id="homeAvailability"></p><p id="todayMoneySummary"></p></div></div>
        <details class="home-secondary"><summary>Shared settings and goals</summary><details><summary>Date ideas and support</summary><p id="homeDateIdea"></p><div class="home-line">${click("dateIdea","Plan this together")}${click("notes","Open letter")}${click("mood","Request support")}</div></details>
        <details><summary>Shared goals and rituals</summary><form id="homeGoalForm" class="home-line">
          <label>Type<select id="homeGoalType"><option value="goal">Goal</option><option value="ritual">Recurring ritual</option><option value="savings">Savings milestone</option></select></label>
          <label>Name<input class="home-input" id="homeGoalName" maxlength="85" required></label><label>Target amount (savings only)<input class="home-input" type="number" min="1" max="100000000" id="homeGoalTarget" step=".01"></label>${button("submit","Add")}
        </form><ul id="homeGoals" class="home-listed"></ul></details>
        <details><summary>Availability and anniversary settings</summary><form class="home-line" id="homeSettings">
          <label><input id="homeShareHouse" type="checkbox"> Share personal contribution counts</label>
          <label><input id="homeShareFree" type="checkbox"> Share only joint free-time results</label>
          <label>Shared anniversary<input class="home-input" type="date" id="homeAnniversaryDate"></label>${button("submit","Save settings")}
        </form></details></details>
      </article>
      <article class="home-tile home-memory-tile" data-home-tile="memories" data-size="wide"><details id="homeMemoryDetails"><summary><span id="todayMemoryObject"></span><span><strong class="home-memory-title">Memory shelf</strong><span class="home-meta" id="todayMemorySummary"></span></span></summary><div class="home-pair">
        <div><h3>Appreciation jar</h3><form id="homeAppreciation" class="home-line"><label>Share a thank-you<input class="home-input" id="homeThanks" maxlength="180" required></label>${button("submit","Add note")}</form><ul id="homeJar" class="home-listed"></ul></div>
        <div><h3>Timeline</h3><form id="homeMemoryForm" class="home-line"><label>Memory<input class="home-input" id="homeMemoryText" maxlength="160" required></label>
          <label>Visibility<select id="homeMemoryVisibility"><option value="private">Only my view</option><option value="shared">Share with partner</option></select></label>
          <label>Link a shared activity<select id="homeMemoryPlan"><option value="">None</option></select></label><label>Optional photo<input class="home-input" id="homeMemoryFile" type="file" accept="image/jpeg,image/png,image/webp"></label>${button("submit","Save")}
        </form><ul id="homeMemories" class="home-listed"></ul></div>
      </div></details></article>
    </div>
    <div id="homeTrackers" class="home-tracker-strip"></div>
    <section class="home-tile consistency today-consistency" id="todayConsistency" data-consistency-scope="today" aria-labelledby="todayConsistencyTitle">
      <header class="consistency-bar">
        <h2 id="todayConsistencyTitle">Consistency</h2>
        <label class="consistency-filter"><span class="sr-only">Filter consistency by category</span>
          <select data-consistency-category aria-label="Filter consistency by category"><option value="">All plans</option><option value="work">Work</option><option value="health">Health</option><option value="home">Home</option><option value="social">Social</option><option value="rest">Rest</option><option value="learn">Learning</option><option value="personal">Personal</option></select>
        </label>
        <div class="consistency-year" role="group" aria-label="Year">
          <button type="button" data-consistency-year="-1" aria-label="Previous year">‹</button>
          <output data-consistency-year-label aria-live="polite">2026</output>
          <button type="button" data-consistency-year="1" aria-label="Next year">›</button>
        </div>
      </header>
      <p class="sr-only" id="todayConsistencyHelp">Use arrow keys to move between dates and Enter to open the selected day.</p>
      <div class="consistency-board">
        <div class="consistency-days" aria-hidden="true"><span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span><span>Sun</span></div>
        <div class="consistency-scroll">
          <div id="todayConsistencyMonths" class="consistency-months" aria-hidden="true"></div>
          <div id="todayConsistencyGrid" class="consistency-grid" role="group" aria-label="Completed plans by scheduled date" aria-describedby="todayConsistencyHelp"></div>
        </div>
      </div>
      <footer class="consistency-foot">
        <p id="todayConsistencySummary" class="consistency-day"></p>
        <div class="consistency-legend" aria-label="Color scale from zero to four or more completed plans"><span>Less</span><i data-level="0"></i><i data-level="1"></i><i data-level="2"></i><i data-level="3"></i><i data-level="4"></i><span>More</span></div>
      </footer>
    </section>
    <dialog id="todayCareLog" class="care-log-dialog home-shell" aria-labelledby="todayCareLogTitle">
      <header class="home-tile-head"><h2 id="todayCareLogTitle"></h2><button class="home-small" type="button" data-care-log-close>Close</button></header>
      <div id="todayCareLogFields" class="care-log-fields"></div>
    </dialog>`;
  document.querySelector("#todayWidgets").after(root);
  el("homeGrid").append(el("homeTrackers"),el("todayConsistency"),el("homeCommandPanel"));
  const mirror = el("todayCareMirror");
  const careExpand = el("todayCareExpand");
  careExpand.addEventListener("click", () => {
    const compact = mirror.toggleAttribute("data-compact");
    careExpand.setAttribute("aria-expanded", String(!compact));
    careExpand.textContent = compact ? "Show all trackers" : "Show fewer trackers";
    el("todayCareLinks").hidden = !compact;
  });
  const careLog = el("todayCareLog");
  const careLogFields = el("todayCareLogFields");
  document.body.append(careLog);
  const careToast = el("toast");
  const toastAnchor = document.createComment("Care feedback");
  careToast.before(toastAnchor);
  let careLogSource = null;
  let careLogTrigger = null;
  let careLogPage = null;
  let careLogDate = null;
  function restoreCareLog() {
    if (!careLogSource) return;
    careLogFields.querySelector("[data-care-log-save]")?.remove();
    careLogSource.append(...careLogFields.childNodes);
    toastAnchor.after(careToast);
    careLogSource.open = false;
    if (document.body.dataset.page === careLogPage) {
      const replacement = careLogDate && el("periodWeek").querySelector(`[data-period-date="${careLogDate}"]`);
      (careLogTrigger?.isConnected ? careLogTrigger : replacement || careLogSource.querySelector("summary"))?.focus({preventScroll:true});
    }
    careLogSource = null;
    careLogTrigger = null;
    careLogDate = null;
    careLogPage = null;
  }
  function closeCareLog() {
    if (careLog.open) careLog.close();
    restoreCareLog();
  }
  careLog.addEventListener("close",() => { if (!careLog.open) restoreCareLog(); });
  careLog.addEventListener("cancel",(event) => { event.preventDefault(); closeCareLog(); });
  careLog.addEventListener("weight-logged",() => { if (careLogPage === "today") closeCareLog(); });
  careLog.querySelector("[data-care-log-close]").addEventListener("click",closeCareLog);
  const logTitles = {water:"Log water",protein:"Log nutrition",sleep:"Sleep details",mood:"Mood details",weight:"Log weight",checkin:"Body & mind check-in"};
  function openCareLog(summary, trigger) {
    closeCareLog();
    careLogSource = summary.parentElement;
    careLogSource.open = false;
    careLogTrigger = trigger || summary;
    careLogDate = careLogTrigger.dataset.periodDate;
    careLogPage = document.body.dataset.page;
    const card = summary.closest("[data-well]");
    el("todayCareLogTitle").textContent = logTitles[card?.dataset.well] || summary.textContent;
    careLogFields.append(...Array.from(careLogSource.children).filter((child) => child !== summary));
    if (card?.dataset.well === "weight") {
      el("bpQuickUnit").value = el("bpQuickUnit").dataset.preferredUnit || "kg";
      if (careLogPage === "today") {
        el("bpQuickInput").value = "";
        el("bpQuickStatus").textContent = "";
      }
    }
    if (careLogPage === "care") {
      const save = card?.dataset.well === "mood" ? el("moodSave") : null;
      if (save) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "btn btn-primary";
        button.dataset.careLogSave = "";
        button.textContent = save.textContent.trim();
        button.onclick = () => save.click();
        careLogFields.append(button);
      }
      careLog.append(careToast);
    }
    careLog.showModal();
    if (["water","protein","weight"].includes(card?.dataset.well)) careLogFields.querySelector("input")?.focus();
  }
  document.addEventListener("click",(event) => {
    const trigger = event.target.closest("#periodWeek [data-period-date], .care-map [data-map-tag]");
    if (trigger?.closest("#wellness, #todayCareMirror")) {
      const details = trigger.closest(".well-card").querySelector(".care-detail > summary");
      openCareLog(details, trigger);
      return;
    }
    const summary = event.target.closest(".care-detail > summary, .mood-details > summary, .sleep-options > summary");
    if (!summary?.closest("#wellness, #todayCareMirror")) return;
    event.preventDefault();
    openCareLog(summary);
  });
  el("todayConsistencyGrid").addEventListener("click",(event) => {
    const cell = event.target.closest("[data-today-heat]");
    if (cell) api.openDay(cell.dataset.todayHeat);
  });
  const careCards = ["wellnessGrid", "periodCard"].map((id) => {
    const card = el(id);
    const anchor = document.createComment("Everyday Care " + id);
    card.before(anchor);
    return {card,anchor};
  });
  const essentials = [["#proteinForm","nutrition","Log a meal"]];
  for (const [selector, type, text] of essentials) {
    const control = document.querySelector(selector);
    if (!control) continue;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn btn-secondary btn-small today-care-extra";
    btn.dataset.homeAction = "quick-" + type;
    btn.textContent = text;
    control.after(btn);
  }
  const careArrowTargets = {
    water: { label: "Water", page: "care", scrollTo: "waterTitle" },
    protein: { label: "Calories", page: "care", scrollTo: "proteinTitle" },
    mood: { label: "Mood Studio", page: "mood" },
    move: { label: "Movement", page: "movement" },
    basics: { label: "Daily basics", page: "care", scrollTo: "basicsTitle" },
    checkin: { label: "Body & mind check-in", page: "care", scrollTo: "checkinTitle" },
    weight: { label: "Body Progress", page: "body" },
    period: { label: "Cycle", page: "care", scrollTo: "careCycleTitle" }
  };
  function decorateCareCards() {
    document.querySelectorAll("#wellness .well-card, #todayCareMirror .well-card, #periodCard").forEach((card) => {
      const key = card.dataset.well || (card.id === "periodCard" ? "period" : "");
      const target = careArrowTargets[key];
      if (!target) return;
      // On Today the food card is just the plate; its arrow still opens the full tracker on Everyday care.
      const label = key === "protein" && card.closest("#todayCareMirror") ? person(profile()) + "’s plate" : target.label;
      const existing = card.querySelector(":scope > .today-care-arrow, :scope > .well-card-head .today-care-arrow");
      if (existing) {
        existing.setAttribute("aria-label", "Open " + label + " to add more");
        existing.title = "Open " + label;
        return;
      }
      const arrow = document.createElement("button");
      arrow.type = "button";
      arrow.className = "today-care-arrow";
      arrow.dataset.careOpen = target.page;
      if (target.scrollTo) arrow.dataset.careScroll = target.scrollTo;
      arrow.setAttribute("aria-label", "Open " + label + " to add more");
      arrow.title = "Open " + label;
      arrow.innerHTML = '<span aria-hidden="true">↗</span>';
      const head = card.querySelector(":scope > .well-card-head");
      const tools = head?.querySelector(":scope > .well-head-tools");
      if (tools) tools.insertBefore(arrow, tools.querySelector("[data-care-drag]"));
      else if (head) { arrow.classList.add("is-head"); head.append(arrow); }
      else { arrow.classList.add("is-floating"); card.append(arrow); }
    });
  }
  function mountCare(page) {
    if (careLogPage && (page !== careLogPage || careLogSource.closest("[hidden]"))) closeCareLog();
    for (const {card,anchor} of careCards) {
      if (page === "today") (card.id === "periodCard" ? el("wellnessGrid") : mirror).append(card);
      else if (anchor.nextSibling !== card) anchor.after(card);
    }
    decorateCareCards();
  }
  document.addEventListener("click", (event) => {
    const weight = event.target.closest("#todayCareMirror .bp-scale, #bpDashboardLog");
    if (weight && !el("bpQuickForm").hidden) {
      const summary = weight.closest(".bp-card").querySelector(".care-detail > summary");
      if (summary) {
        event.preventDefault();
        event.stopPropagation();
        openCareLog(summary, weight);
        return;
      }
    }
    const movement = event.target.closest("#movementQuick");
    if (!movement?.closest("#wellness, #todayCareMirror")) return;
    event.preventDefault();
    event.stopPropagation();
    quick.open("movement", movement);
  }, true);

  const couple = document.createElement("div");
  couple.id = "notesCouplePanels";
  couple.className = "home-shell home-grid";
  couple.append(root.querySelector('[data-home-tile="together"]'), root.querySelector('[data-home-tile="memories"]'));
  const reflection = document.createElement("article");
  reflection.className = "home-tile";
  reflection.id = "notesReflection";
  reflection.append(el("todayReflectionTools"));
  couple.append(reflection);
  document.querySelector("#note").append(couple);
  const layoutSettings = el("homeLayout");
  layoutSettings.classList.add("home-shell");
  layoutSettings.removeAttribute("hidden");
  const layoutDetails = document.createElement("details");
  layoutDetails.className = "home-shell today-settings-details";
  const layoutTitle = document.createElement("summary");
  layoutTitle.textContent = "Today card layout";
  layoutDetails.append(layoutTitle,layoutSettings);
  document.querySelector("#settingsResetBlock").before(layoutDetails);

  const person = (profile) => profile === "tany" ? "Tany" : profile === "poppy" ? "Poppy" : "Together";
  const validPhoto = (value) => typeof value === "string" && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(value);
  const paragraph = (content) => `<p>${esc(content)}</p>`;
  const write = (id, value) => { if (el(id).textContent !== value) el(id).textContent = value; };
  const markup = (id, value) => { const target = el(id); if (target.dataset.homeRender !== value) { target.dataset.homeRender = value; target.innerHTML = value; } };
  const status = (message) => write("homeStatus",message);
  let suggestion = null, lastProfile, lastDate, localAbort;
  const state = () => api.state();
  const shared = () => {
    const s = state();
    return s.littleHome ||= { people:{}, goals:[], jar:[], memories:[], focus:[], anniversary:"" };
  };
  const profile = () => state().view;
  const preference = (who = profile()) => shared().people[who] ||= {};
  const owned = (plan, who) => plan.owner === "us" || plan.owner === "split" || plan.owner === who;
  const isShared = (record) => record.owner === "us" || record.visibility === "shared";
  function committed(message) {
    const didSave = api.persist();
    render();
    status(didSave ? message : "Changes are unsaved. Export a backup from Settings before closing.");
    return didSave;
  }
  function layout() {
    const defaults = Object.keys(names).filter((id) => !["scene","together","memories"].includes(id));
    const prefs = preference();
    const result = Array.isArray(prefs.order) ? prefs.order.filter((id) => defaults.includes(id)) : [];
    return [...new Set([...result,...defaults])].sort((a,b) => Number(!!prefs.tiles?.[b]?.pin) - Number(!!prefs.tiles?.[a]?.pin));
  }
  function renderLayout() {
    const prefs = preference();
    const order = layout();
    el("homeGrid").classList.toggle("home-layout-default", !prefs.order && !Object.keys(prefs.tiles || {}).length);
    order.forEach((id,index) => {
      const tile = root.querySelector(`[data-home-tile="${id}"]`);
      const options = prefs.tiles?.[id] || {};
      const host = el("homeGrid");
      if (host.children[index] !== tile) host.insertBefore(tile, host.children[index] || null);
      tile.hidden = id === "scene" || !!options.hide;
      tile.dataset.size = options.size || (id === "memories" ? "wide" : "normal");
    });
    markup("homeLayoutRows",order.map((id,i) => {
      if (id === "scene") return "";
      const options = prefs.tiles?.[id] || {};
      return `<div data-tile-id="${id}"><strong>${names[id]}</strong><label><input data-tile-field="hide" type="checkbox" ${options.hide ? "checked" : ""}> Hide</label><label><input data-tile-field="pin" type="checkbox" ${options.pin ? "checked" : ""}> Pin</label><label>Width<select data-tile-field="size"><option value="normal">Normal</option><option value="wide" ${(options.size || (id === "memories" ? "wide" : "")) === "wide" ? "selected" : ""}>Wide</option></select></label><button type="button" class="home-small" data-tile-move="-1" aria-label="Move ${names[id]} earlier" ${i ? "" : "disabled"}>↑</button><button type="button" class="home-small" data-tile-move="1" aria-label="Move ${names[id]} later" ${i < order.length-1 ? "" : "disabled"}>↓</button></div>`;
    }).join(""));
  }
  function collect(all, today) {
    const entries = [];
    const eligible = (who) => who === profile() || !!preference(who).shareHouse;
    for (const p of all) {
      if (!api.done(p.id) || p.date > today || p.owner === "split" && !owned(p,profile())) continue;
      if (p.owner === "us") entries.push({date:p.date,who:"us",kind:"Shared plan completed"});
      else if (["poppy","tany"].includes(p.owner) && eligible(p.owner)) entries.push({date:p.date,who:p.owner,kind:"Plan completed"});
      else if (p.owner === "split" && eligible(profile())) entries.push({date:p.date,who:profile(),kind:"Plan completed"});
    }
    for (const who of ["poppy","tany"]) {
      if (!eligible(who)) continue;
      const s = state();
      const history = {...s.anchorDays?.[who],[today]:s.checks?.rituals?.[who] || {}};
      for (const [date,checks] of Object.entries(history)) {
        const count = Object.values(checks).filter(Boolean).length;
        if (count) entries.push({date,who,kind:count === 1 ? "Anchor kept" : count+" anchors kept"});
      }
      for (const f of shared().focus) if (f.who === who) entries.push({date:f.date,who,kind:Math.round(f.ms/60000)+" min of focus"});
    }
    for (const g of shared().goals) {
      if (g.type === "ritual") for (const [date,who] of Object.entries(g.days || {})) entries.push({date,who,kind:"Shared ritual kept"});
      else if (g.completed) entries.push({date:g.completed,who:g.doneBy,kind:g.type === "savings" ? "Savings milestone reached" : "Shared goal reached"});
    }
    for (const item of shared().jar) entries.push({date:item.date,who:item.who,kind:"Appreciation added"});
    for (const item of shared().memories) if (isShared(item)) entries.push({date:item.date,who:item.who,kind:item.photo ? "Shared photo added" : "Shared memory saved"});
    return entries.sort((a,b) => b.date.localeCompare(a.date));
  }
  function anniversary(today) {
    const saved = shared().anniversary;
    if (!api.validDate(saved)) return "Add a shared anniversary date in settings.";
    const [year,month,day] = today.split("-").map(Number);
    const [,annMonth,annDay] = saved.split("-").map(Number);
    const occurrence = (y) => api.dateKey(new Date(y, annMonth-1, Math.min(annDay,new Date(y,annMonth,0).getDate()),12));
    let next = occurrence(year);
    if (next < today) next = occurrence(year+1);
    const days = Math.round((Date.parse(next)-Date.parse(today))/86400000);
    return !days ? "Your anniversary is today." : `Anniversary in ${days} ${days === 1 ? "day" : "days"}.`;
  }
  function availability(all,today) {
    if (!preference("poppy").shareFree || !preference("tany").shareFree) return null;
    const start = Math.max(17*60,Math.ceil(api.mins(api.time())/30)*30);
    for (let minutes=start;minutes<=21*60;minutes+=30) {
      if (!all.some((event) => event.date === today && !api.done(event.id) &&
        api.mins(event.time) < minutes+30 && api.mins(event.time)+api.duration(event) > minutes)) return minutes;
    }
    return null;
  }
  function render() {
    if (!["today","notes"].includes(document.body.dataset.page)) return;
    const today = api.today(), who = profile(), w = api.well(), home = shared(), all = api.plans();
    const now = new Date();
    const hour = now.getHours();
    const light = hour < 6 || hour >= 21 ? "night" : hour < 11 ? "morning" : hour < 17 ? "day" : "evening";
    el("homeScene").dataset.light = light;
    el("homeCover").dataset.light = light;
    write("homeDate", {morning:"Morning",day:"Daylight",evening:"Evening",night:"Night"}[light]);
    const contributions = collect(all,today);
    const progress = {
      plans:contributions.some((r) => r.kind.includes("Plan") || r.kind === "Shared plan completed"),
      garden:contributions.some((r) => /anchor|ritual/.test(r.kind)),
      focus:contributions.some((r) => r.kind.includes("focus")),
      shelf:home.jar.length > 0 || home.memories.some(isShared) || home.goals.some((g) => g.completed)
    };
    for (const [key,on] of Object.entries(progress)) root.querySelector(`.home-object[data-home-action="${key}"]`).setAttribute("aria-pressed",String(on));
    for (const key of ["poppy","tany"]) root.querySelector(`.home-object[data-home-action="${key}"]`).setAttribute("aria-pressed",String(contributions.some((r) => r.who === key)));
    const blooms = contributions.filter((r) => /anchor|ritual/.test(r.kind)).length;
    const garden = Array.from({length:Math.min(blooms,9)},(_,i) => `<g transform="translate(${240+i*13} ${345-(i%4)*11})"><path d="M0 10V0" stroke="#365344" stroke-width="2"/><circle r="5" fill="${i%2 ? "#f4bcaa" : "#e1a8d8"}"/><circle r="1.8" fill="#fff0ad"/></g>`).join("");
    const lights = progress.plans ? '<ellipse cx="513" cy="237" rx="24" ry="27" fill="#ffdc8b" opacity=".55"/><ellipse cx="373" cy="247" rx="20" ry="24" fill="#ffdc8b" opacity=".45"/>' : "";
    const tree = progress.focus ? '<path d="M592 240v49" stroke="#664e46" stroke-width="7"/><circle cx="591" cy="223" r="23" fill="#648a6e"/><circle cx="604" cy="235" r="14" fill="#88a87d"/>' : "";
    const shelf = progress.shelf ? '<path d="M488 373l24-13 16 8-24 13z" fill="#d4a484" stroke="#825c61" stroke-width="2"/>' : "";
    const photo = home.memories.some((item) => isShared(item) && validPhoto(item.photo)) ? '<rect x="515" y="349" width="15" height="13" rx="2" fill="#f7dfb0" stroke="#895c64" stroke-width="2"/>' : "";
    const envelope = home.jar.length ? '<path d="M491 357l16-5 7 7-16 6z" fill="#fbebd4" stroke="#91626d" stroke-width="1.5"/>' : "";
    const decoration = home.goals.some((g) => g.type === "savings" && g.completed) ? '<path d="M537 340l5-11 4 10 12 1-9 8 3 12-11-6-10 5 2-12-9-7z" fill="#eec47f" stroke="#896744" stroke-width="2"/>' : "";
    markup("homeGrowth", lights+garden+tree+shelf+photo+envelope+decoration);
    const unlocked = Object.values(progress).filter(Boolean).length;
    write("homeSceneStatus",unlocked ? [progress.plans && "Lights on",progress.garden && "Garden in bloom",progress.focus && "Focus tree growing",progress.shelf && "Shelf in use"].filter(Boolean).join(" · ") : "The home grows as you keep plans, rituals and memories.");
    markup("homeHistory",contributions.slice(0,24).map((r) => `<li><strong>${esc(person(r.who))}</strong> · ${esc(r.kind)} <span class="home-meta">${esc(r.date)}</span></li>`).join("") || "<li>No contributions recorded.</li>");
    const plans = all.filter((p) => owned(p,who) && p.date === today).sort((a,b) => a.time.localeCompare(b.time));
    const recentMood = w.logs.mood.filter((m) => m.date === today).at(-1);
    const dueReminder = state().notifications.filter((item) => (item.owner === who || item.owner === "us") && !item.readBy.includes(who)).at(-1);
    const wellness = recentMood?.mood <= 2 ? "A quieter pause might suit the mood you logged today." : "";
    const upcoming = all.filter((plan) => owned(plan,who) && !api.done(plan.id) &&
      plan.date > today)
      .sort((a,b) => (a.date+a.time).localeCompare(b.date+b.time)).slice(0,3);
    markup("homeBrief", upcoming.length ? '<ul>'+upcoming.map((plan) =>
      `<li><button type="button" data-home-plan-date="${esc(plan.date)}"><span>${esc(plan.title)}</span><small>${esc(new Date(plan.date + "T12:00:00").toLocaleDateString(undefined,{month:"short",day:"numeric"}))} · ${esc(api.clock(api.mins(plan.time)))}</small></button></li>`).join("")+'</ul>' : paragraph("No plans booked beyond today."));
    write("homeSuggestion", dueReminder?.title || wellness);
    const hiddenCare = w.config.hidden;
    const quickCare = [
      ["move","i-activity","Log movement",`${api.distance(w)} km today`,"quick-movement"],
      ["mood","i-care-mood","Check in",recentMood ? "Mood logged" : "Mood", "quick-mood"]
    ];
    const shortActions = quickCare.filter(([id]) => !hiddenCare.includes(id)).map(([,icon,label,caption,action]) =>
      `<button type="button" class="today-care-link" data-home-action="${action}"><svg class="ico" aria-hidden="true"><use href="#${icon}"></use></svg><span><strong>${label}</strong><small>${esc(caption)}</small></span></button>`);
    careExpand.hidden = !w.config.order.some((id) => !["water","protein","sleep"].includes(id) && !hiddenCare.includes(id)) && who !== "poppy";
    const shortcutMarkup = shortActions.join("");
    if (el("todayCareLinks").dataset.content !== shortcutMarkup) {
      markup("todayCareLinks",shortcutMarkup);
      el("todayCareLinks").dataset.content = shortcutMarkup;
    }
    write("homeQuestion", plans.some((p) => api.done(p.id)) ? "Which part of the day would you like to carry forward?" : "What supported you today, even in a small way?");
    const weekStart = api.shift(today,-6);
    const togetherDone = all.filter((p) => p.owner === "us" && p.date >= weekStart && p.date <= today && api.done(p.id)).length;
    const mineDone = all.filter((p) => owned(p,who) && p.date >= weekStart && p.date <= today && api.done(p.id)).length;
    const jointNotes = home.jar.filter((r) => r.date >= weekStart && r.date <= today).length;
    markup("homeWeek",paragraph(`Past seven days: ${mineDone} plans kept in your view. Together: ${togetherDone} shared plans and ${jointNotes} appreciation notes.`));
    write("homeAnniversary",anniversary(today));
    const slot = availability(all,today);
    const enabled = preference("poppy").shareFree && preference("tany").shareFree;
    write("homeAvailability",enabled ? (slot === null ? "No shared evening opening today." : "Shared opening today at " + api.clock(slot) + ".") : "Both profiles can opt in to find a shared opening.");
    const completedShared = all.some((p) => p.owner === "us" && api.done(p.id) && /walk|park/i.test(p.title));
    suggestion = {title:completedShared ? "A walk together" : slot === null ? "Pick a date together" : "Tea and a catch-up",time:slot};
    write("homeDateIdea",completedShared ? "A date idea based on a shared plan you kept: take another walk together." : "A simple gesture: send a specific thank-you for something your partner did.");
    renderTrackers();
    const previousPlan = el("homeMemoryPlan").value;
    const sharedPlans = all.filter((p) => p.owner === "us" && api.done(p.id)).sort((a,b) => b.date.localeCompare(a.date)).slice(0,40);
    markup("homeMemoryPlan", '<option value="">None</option>' + sharedPlans.map((p) =>
      `<option value="${esc(p.id)}">${esc(p.date+" · "+p.title)}</option>`).join(""));
    el("homeMemoryPlan").value = sharedPlans.some((p) => p.id === previousPlan) ? previousPlan : "";
    renderLists(today);
    write("todayMemorySummary", [(count=>count+" "+(count===1?"memory":"memories"))(home.memories.filter((item)=>isShared(item)||item.who===who).length), home.jar.length+" "+(home.jar.length===1?"note":"notes")].join(" · "));
    write("todayMoneySummary", api.moneyToday());
    markup("todayMoneyObject", '<a href="#/money" aria-label="Open Money">'+objectArt.money+'</a>');
    markup("todayMemoryObject", objectArt.memory);
    renderLayout();
    if (who !== lastProfile || today !== lastDate) {
      localAbort?.abort();
      lastProfile = who; lastDate = today;
      el("homeReflection").value = (preference().reflection || {})[today] || "";
      el("homeShareHouse").checked = !!preference().shareHouse;
      el("homeShareFree").checked = !!preference().shareFree;
      el("homeAnniversaryDate").value = home.anniversary || "";
      el("homeModel").value = preference().model || "";
      write("homeOllamaResult","");
    }
  }
  const objectArt = {
    money:'<svg viewBox="0 0 94 73" aria-hidden="true"><defs><linearGradient id="todLeather" x2=".7" y2="1"><stop stop-color="#ab7865"/><stop offset=".5" stop-color="#875343"/><stop offset="1" stop-color="#55363a"/></linearGradient><linearGradient id="todMetal" x2="1" y2="1"><stop stop-color="#ffe5a8"/><stop offset=".6" stop-color="#ac7f51"/><stop offset="1" stop-color="#d9b177"/></linearGradient></defs><ellipse cx="48" cy="61" rx="34" ry="6" fill="#573e3f" opacity=".17"/><path d="M16 23 78 18l3 35-61 8z" fill="#52393b"/><path d="M14 21q0-6 7-7l53-3q6 0 7 7l3 31q0 6-6 7l-56 5q-6 0-7-6z" fill="url(#todLeather)"/><path d="m20 21 55-5 4 33-56 6z" fill="none" stroke="#e1b093" stroke-opacity=".72" stroke-dasharray="2 2"/><path d="m66 27 18-1 1 14-18 2q-5 0-5-5v-5q0-4 4-5" fill="#9c6854"/><circle cx="73" cy="34.5" r="3.7" fill="url(#todMetal)"/></svg>',
    memory:'<svg viewBox="0 0 94 73" aria-hidden="true"><defs><linearGradient id="todPaper" x2="1" y2="1"><stop stop-color="#fff8e9"/><stop offset="1" stop-color="#d3ae9a"/></linearGradient><radialGradient id="todWax"><stop stop-color="#d395a6"/><stop offset="1" stop-color="#763d58"/></radialGradient></defs><ellipse cx="48" cy="61" rx="33" ry="7" fill="#634257" opacity=".16"/><g transform="rotate(-8 47 39)"><rect x="15" y="18" width="63" height="44" rx="5" fill="url(#todPaper)" stroke="#b99887"/><path d="M16 58 47 34 76 58" fill="#edcdb9" stroke="#c9a598"/><path d="m16 22 30 24 30-24z" fill="#faedda" stroke="#c6a294"/><circle cx="46" cy="45" r="8" fill="url(#todWax)"/><path d="M43 43q2-2 3 1 2-2 4 0l-4 4z" fill="#f1bdc9"/></g></svg>',
    tree:'<svg viewBox="0 0 94 73" aria-hidden="true"><defs><radialGradient id="todLeaves" cx="38%" cy="24%"><stop stop-color="#b9cb9b"/><stop offset=".54" stop-color="#839f78"/><stop offset="1" stop-color="#436250"/></radialGradient><linearGradient id="todPot" x2="1" y2=".8"><stop stop-color="#e2ae95"/><stop offset="1" stop-color="#8c615d"/></linearGradient></defs><ellipse cx="48" cy="61" rx="21" ry="6" fill="#57453e" opacity=".15"/><path d="M46 50V25m0 17-9-12m10 5 10-10" stroke="#826352" stroke-width="4" fill="none" stroke-linecap="round"/><g fill="url(#todLeaves)"><ellipse cx="44" cy="24" rx="15" ry="14"/><ellipse cx="33" cy="31" rx="10" ry="10"/><ellipse cx="55" cy="28" rx="13" ry="10"/></g><path d="M32 50h32l-6 13H37z" fill="url(#todPot)"/><path d="M31 50h34" fill="none" stroke="#eeaf96" stroke-width="2.5" stroke-linecap="round"/></svg>',
    sleep:'<svg viewBox="0 0 94 73" aria-hidden="true"><defs><linearGradient id="todClock" x2="1" y2="1"><stop stop-color="#b6a1af"/><stop offset="1" stop-color="#4c4358"/></linearGradient><radialGradient id="todDial"><stop stop-color="#f9edda"/><stop offset="1" stop-color="#c7aeb4"/></radialGradient></defs><ellipse cx="47" cy="64" rx="28" ry="5" fill="#4c3946" opacity=".19"/><path d="m29 54-5 10m41-10 6 10" stroke="#746071" stroke-width="4" stroke-linecap="round"/><circle cx="47" cy="35" r="27" fill="url(#todClock)"/><circle cx="47" cy="35" r="22" fill="url(#todDial)"/><path d="M47 16v4m0 30v4M28 35h4m30 0h4" stroke="#705669" stroke-linecap="round" stroke-width="2"/><path d="M34 14q12-9 25 0" fill="none" stroke="#f8e7d5" stroke-opacity=".8"/></svg>'
  };
  function renderTrackers() {
    const focus = shared().focus.filter((entry) => entry.who === profile() && entry.date === api.today())
      .reduce((total, entry) => total + entry.ms, 0);
    const timer = api.state().plannerFocus;
    const session = timer?.who === profile() ? timer : null;
    const summary = session ? (session.running ? "Session running" : "Session paused")
      : focus >= 60000 ? Math.floor(focus / 60000) + " min today" : focus ? Math.floor(focus / 1000) + " sec today" : "Start a focus session";
    const timeClock = (ms) => {
      const total = Math.ceil(Math.max(0, ms) / 1000);
      return String(Math.floor(total / 60)).padStart(2,"0") + ":" + String(total % 60).padStart(2,"0");
    };
    let clock = "25:00";
    if (session) {
      const elapsed = Math.max(0, (Number(session.accumulated) || 0) + (session.running && session.startedAt ? Date.now() - session.startedAt : 0));
      const plan = session.planId ? api.plans().find((item) => item.id === session.planId) : null;
      const target = (plan ? api.duration(plan) : Number(session.targetMin) || 25) * 60000;
      clock = timeClock(target - elapsed);
    } else {
      clock = timeClock((Number(el("focusGardenMinutes")?.value) || 25) * 60000);
    }
    const cta = session ? (session.running ? "Focusing" : "Paused") : "Start focus";
    const studyScene = session?.company === "together" ? "together" : profile();
    // The dashboard banner always shows the study in full colour; the focus space is where it gains colour as you focus.
    markup("homeTrackers", `<button type="button" class="today-focus-card" data-home-action="focus-full" aria-label="Open focus session fullscreen">
      <img class="today-focus-bg" src="public/art/focus-desk-${studyScene}.webp" alt="" draggable="false">
      <span class="today-focus-body">
        <strong class="today-focus-title">Focus session</strong>
        <span class="today-focus-clock">${clock}</span>
        <span class="today-focus-cta"><span aria-hidden="true">▶</span> ${cta}</span>
        <small class="today-focus-summary">${summary}</small>
      </span>
    </button>`);
  }
  function renderLists(today) {
    const home = shared();
    markup("homeGoals",home.goals.map((g) => {
      const kept = g.days?.[today];
      const value = g.type === "savings" ? ` · ${esc(g.progress || 0)} / ${esc(g.target)} saved` : "";
      const btn = g.type === "savings" ? `<label>Saved total<input class="home-input" data-home-amount="${esc(g.id)}" type="number" min="0" max="${esc(g.target)}" step=".01" value="${esc(g.progress || 0)}"></label>` : "";
      return `<li><strong>${esc(g.name)}</strong>${value} · ${g.type === "ritual" ? (kept ? "Kept by "+person(kept) : "Open today") : (g.completed ? "Reached" : "Open")}${btn}
        <button type="button" class="home-small" data-home-goal="${esc(g.id)}">${g.type === "savings" ? "Update savings" : g.completed || kept ? "Undo" : "Mark kept"}</button>
        ${g.who === profile() ? `<button type="button" class="home-small" data-home-delete="goals" data-id="${esc(g.id)}">Remove</button>` : ""}</li>`;
    }).join("") || "<li>No shared goals yet.</li>");
    markup("homeJar",home.jar.slice().reverse().map((r) => row(r,"jar")).join("") || "<li>No appreciation notes yet.</li>");
    markup("homeMemories",home.memories.filter((r) => isShared(r) || r.who === profile()).slice().reverse().map((r) => row(r,"memories")).join("") || "<li>No memories saved.</li>");
  }
  function row(r,type) {
    const photo = validPhoto(r.photo) ? `<img class="home-photo" src="${r.photo}" alt="Photo attached to this memory" loading="lazy">` : "";
    const linked = r.planId ? api.plans().find((p) => p.id === r.planId && p.owner === "us") : null;
    return `<li><span class="home-meta">${esc(person(r.who)+" · "+r.date+(r.visibility === "private" ? " · Private" : ""))}</span><br>${esc(r.text)}${linked ? `<span class="home-meta"> · ${esc(linked.title)}</span>` : ""}${photo}
      ${r.who === profile() ? `<button type="button" class="home-small" data-home-delete="${type}" data-id="${esc(r.id)}">Remove</button>` : ""}</li>`;
  }
  function changeGoal(btn) {
    const item = shared().goals.find((g) => g.id === btn.dataset.homeGoal);
    if (!item) return;
    const today = api.today();
    if (item.type === "ritual") {
      item.days ||= {};
      if (item.days[today]) delete item.days[today]; else item.days[today] = profile();
    } else if (item.type === "savings") {
      const amount = btn.parentElement.querySelector("input");
      if (!amount.value || !amount.checkValidity()) { amount.reportValidity(); return; }
      item.progress = Number(amount.value);
      item.completed = item.progress >= item.target ? item.completed || today : "";
      item.doneBy = profile();
    } else {
      item.completed = item.completed ? "" : today;
      item.doneBy = profile();
    }
    committed("Shared goal updated.");
  }
  function animate(btn) {
    if (api.reduced()) return;
    if (window.gsap) window.gsap.fromTo(btn,{scale:.96},{scale:1,duration:.24,clearProps:"transform"});
    else btn.animate?.([{opacity:.7},{opacity:1}],{duration:240});
  }
  function navigate(action) {
    if (el("homeDialog").open) el("homeDialog").close();
    if (action === "garden") {
      const original = document.querySelector('[data-dash-widget="rhythm-anchors"]');
      if (original && !original.hidden) document.querySelector("#rituals").scrollIntoView({behavior:api.reduced() ? "instant" : "smooth"});
      else api.navigate("planner");
    } else if (action === "shelf") {
      const tile = couple.querySelector('[data-home-tile="memories"]');
      api.navigate("notes");
      if (tile.hidden) { el("homeLayout").hidden = false; status("Show Memory shelf in the dashboard layout to open it."); }
      else { el("homeMemoryDetails").open = true; tile.scrollIntoView({behavior:api.reduced() ? "instant" : "smooth"}); }
    } else if (action === "poppy" || action === "tany") {
      if (action === profile()) api.navigate("care");
      else status("Switch profiles from the top bar to open that person’s care view.");
    } else if (["plans","focus"].includes(action)) api.navigate("planner");
    else if (["water-detail","protein-detail","sleep-detail"].includes(action)) api.navigate("care",{scrollTo:{"water-detail":"waterTitle","protein-detail":"proteinTitle","sleep-detail":"sleepTitle"}[action]});
    else api.navigate(action);
  }
  const scene = el("homeScene");
  scene.addEventListener("pointermove", (event) => {
    if (event.pointerType !== "mouse" || api.reduced()) return;
    const bounds = scene.getBoundingClientRect();
    scene.style.setProperty("--tilt-x", (((event.clientX-bounds.left)/bounds.width-.5)*5).toFixed(2)+"deg");
    scene.style.setProperty("--tilt-y", (((event.clientY-bounds.top)/bounds.height-.5)*-4).toFixed(2)+"deg");
  });
  scene.addEventListener("pointerleave", () => {
    scene.style.removeProperty("--tilt-x");
    scene.style.removeProperty("--tilt-y");
  });
  function handleClick(event) {
    const button = event.target.closest("button");
    if (!button || button.type === "submit") return;
    const {homeAction:action,homeDelete:remove,tileMove} = button.dataset;
    if (button.dataset.homePlanDate) { api.openDay(button.dataset.homePlanDate); return; }
    if (button.dataset.homeGoal) { changeGoal(button); return; }
    if (remove && ["goals","jar","memories"].includes(remove)) {
      const collection = shared()[remove];
      const index = collection.findIndex((item) => item.id === button.dataset.id && item.who === profile());
      if (index >= 0 && window.confirm("Remove this item?")) { collection.splice(index,1); committed("Item removed."); }
      return;
    }
    if (tileMove) {
      const row = button.closest("[data-tile-id]");
      const id = row.dataset.tileId;
      const order = layout();
      const i = order.indexOf(id), j = i+Number(tileMove);
      if (j < 0 || j >= order.length) return;
      const pinned = (key) => !!preference().tiles?.[key]?.pin;
      if (pinned(id) !== pinned(order[j])) { status("Unpin the section to move it across the pinned group."); return; }
      [order[i],order[j]] = [order[j],order[i]];
      preference().order = order;
      committed("Dashboard order saved.");
      layoutSettings.querySelector(`[data-tile-id="${id}"] input`)?.focus();
      return;
    }
    if (!action) {
      // The arrow on each Care today card opens that tracker on its own page for fuller logging.
      if (button.dataset.careOpen) {
        animate(button);
        api.navigate(button.dataset.careOpen, button.dataset.careScroll ? { scrollTo: button.dataset.careScroll } : {});
      }
      return;
    }
    if (action.startsWith("quick-")) { quick.open(action.slice(6), button); return; }
    animate(button);
    if (action === "focus-full") { api.openFocus(); return; }
    if (action === "open-home") { el("homeDialog").showModal(); return; }
    if (action === "close-home") { el("homeDialog").close(); return; }
    if (action === "layout") { el("homeLayout").hidden = !el("homeLayout").hidden; button.setAttribute("aria-expanded", String(!el("homeLayout").hidden)); return; }
    if (action === "reflection") {
      el("todayReflectionTools").open = true;
      api.navigate("notes",{scrollTo:"notesReflection"});
      return;
    }
    if (action === "routine") {
      const entry = api.well().logs.mood.filter((item) => item.date === api.today()).at(-1);
      api.openPlan(entry?.mood <= 2 ? "Quiet reset" : "An unhurried break", entry?.mood <= 2 ? 10 : 15);
      return;
    }
    if (action === "dateIdea") { api.usePlanner(suggestion.time === null ? suggestion.title+" with "+person(profile()==="poppy" ? "tany" : "poppy")+" tomorrow" : suggestion.title+" with "+person(profile()==="poppy" ? "tany" : "poppy")+" today at "+api.clock(suggestion.time)); return; }
    if (action === "water") { api.water(api.well().config.glass); render(); return; }
    if (action === "protein") { api.protein(20); render(); return; }
    navigate(action);
  }
  root.addEventListener("click",handleClick);
  careLog.addEventListener("click",handleClick);
  el("wellness").addEventListener("click",handleClick);
  couple.addEventListener("click",handleClick);
  layoutSettings.addEventListener("click",handleClick);
  el("homeLayout").addEventListener("change",(event) => {
    const field = event.target.dataset.tileField;
    if (!["hide","pin","size"].includes(field)) return;
    const id = event.target.closest("[data-tile-id]").dataset.tileId;
    const tiles = preference().tiles ||= {};
    const options = tiles[id] ||= {};
    options[field] = field === "size" ? event.target.value : event.target.checked;
    committed("Dashboard layout saved.");
    layoutSettings.querySelector(`[data-tile-id="${id}"] [data-tile-field="${field}"]`)?.focus();
  });
  el("homeCommand").onsubmit = (event) => {
    event.preventDefault();
    const field = el("homeInput");
    const value = field.value.trim();
    const water = /^\s*(?:add|log|drank)?\s*(\d+(?:\.\d+)?)\s*(ml|l)\s+(?:of\s+)?water$/i.exec(value);
    const protein = /^\s*(?:add|log|ate)?\s*(\d+(?:\.\d+)?)\s*g\s+(?:of\s+)?protein$/i.exec(value);
    const action = /^(?:open\s+)?(planner|care|sleep|movement|mood|money|notes|body|focus)$/i.exec(value);
    if (water) {
      const amount = Number(water[1])*(water[2].toLowerCase() === "l" ? 1000 : 1);
      if (amount < 1 || amount > 3000) { status("Enter 1 to 3,000 ml for one water log."); return; }
      api.water(amount); status(api.saveIssue() || "Water tracker updated.");
    } else if (protein) {
      const amount = Number(protein[1]);
      if (amount < 1 || amount > 300) { status("Enter 1 to 300 g for one protein log."); return; }
      api.protein(amount); status(api.saveIssue() || "Nutrition tracker updated.");
    } else if (action) navigate(action[1].toLowerCase());
    else if (/^(?:log\s+)?(walked|ran|cycled|exercised)\b/i.test(value)) api.useMovement(value.replace(/^log\s+/i,""));
    else api.usePlanner(value.replace(/^(?:plan|schedule)\s+/i,""));
    field.value = "";
    render();
  };
  el("homeSettings").onsubmit = (event) => {
    event.preventDefault();
    preference().shareHouse = el("homeShareHouse").checked;
    preference().shareFree = el("homeShareFree").checked;
    shared().anniversary = el("homeAnniversaryDate").value;
    committed("Sharing choices saved.");
  };
  el("homeGoalForm").onsubmit = (event) => {
    event.preventDefault();
    const type = el("homeGoalType").value;
    const name = el("homeGoalName").value.trim();
    const target = Number(el("homeGoalTarget").value);
    if (!name || type === "savings" && !(target >= 1 && target <= 100000000)) { status("Enter a name and a valid target for a savings milestone."); return; }
    shared().goals.push({id:api.uid("goal"),type,name,target:type === "savings" ? target : 0,progress:0,who:profile(),days:{}});
    event.target.reset();
    committed("Shared goal added.");
  };
  el("homeAppreciation").onsubmit = (event) => {
    event.preventDefault();
    const value = el("homeThanks").value.trim();
    if (!value) return;
    shared().jar.push({id:api.uid("jar"),text:value,who:profile(),date:api.today()});
    event.target.reset(); committed("Appreciation shared.");
  };
  el("homeReflect").onsubmit = (event) => {
    event.preventDefault();
    const reflections = preference().reflection ||= {};
    reflections[api.today()] = el("homeReflection").value.trim();
    committed("Private reflection saved.");
  };
  el("homeMemoryForm").onsubmit = async (event) => {
    event.preventDefault();
    const field = el("homeMemoryText");
    const file = el("homeMemoryFile").files[0], who = profile(), value = field.value.trim(), visibility = el("homeMemoryVisibility").value, date = api.today();
    const planId = el("homeMemoryPlan").value;
    if (!value) return;
    let photo = "";
    const btn = event.target.querySelector("button");
    btn.disabled = true;
    try {
      if (file) {
        if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > 8*1024*1024) throw Error("Use a JPEG, PNG or WebP image under 8 MB.");
        const bitmap = await createImageBitmap(file);
        const canvas = document.createElement("canvas"), scale = Math.min(1,640 / Math.max(bitmap.width,bitmap.height));
        canvas.width = Math.max(1,Math.round(bitmap.width*scale)); canvas.height = Math.max(1,Math.round(bitmap.height*scale));
        const context = canvas.getContext("2d");
        context.fillStyle = "#faf4e9"; context.fillRect(0,0,canvas.width,canvas.height);
        context.drawImage(bitmap,0,0,canvas.width,canvas.height); bitmap.close();
        photo = canvas.toDataURL("image/jpeg",.65);
        if (photo.length > 200000) throw Error("Try a smaller photo.");
      }
      if (who !== profile()) { status("Profile changed. Open the original view to save the memory."); return; }
      shared().memories.push({id:api.uid("mem"),text:value,who,date,visibility,photo,planId});
      event.target.reset(); committed(visibility === "shared" ? "Memory shared." : "Private memory saved.");
    } catch (error) { status(error.message || "The photo could not be saved."); }
    finally { btn.disabled = false; }
  };
  el("homeOllama").onsubmit = async (event) => {
    event.preventDefault();
    const model = el("homeModel").value.trim();
    if (!/^[a-z0-9][a-z0-9._/:-]{0,99}$/i.test(model) || /cloud|https?/i.test(model)) { write("homeOllamaResult","Choose an installed local model."); return; }
    localAbort?.abort();
    const controller = new AbortController();
    localAbort = controller;
    const signal = AbortSignal.any([controller.signal,AbortSignal.timeout(90000)]);
    const who = profile(), base = "http://127.0.0.1:11434/api/";
    const show = (value) => { if (profile() === who && !controller.signal.aborted) write("homeOllamaResult",value); };
    preference().model = model;
    api.persist();
    show("Waiting for your local model…");
    try {
      const inventory = await fetch(base+"tags",{signal});
      const {models} = await inventory.json();
      if (!inventory.ok || !models?.some((item) => [model,model+":latest"].includes(item.name) && item.size > 1000000 && !item.remote_host && !item.remote_model)) throw Error("Model unavailable");
      const plans = api.plans().filter((p) => p.date === api.today() && owned(p,who));
      const count = plans.filter((p) => api.done(p.id)).length;
      const response = await fetch(base+"generate",{method:"POST",headers:{"Content-Type":"application/json"},signal,body:JSON.stringify({
        model,stream:false,format:"json",
        prompt:`Return JSON {"question":"..."} with one warm introspection question up to 150 characters for a journal. No medical or relationship advice and no diagnoses. Context: ${count} of ${plans.length} plans completed today. Do not reveal the numbers.`
      })});
      if (!response.ok) throw Error("Model unavailable");
      const result = JSON.parse((await response.json()).response).question;
      if (typeof result !== "string" || result.length > 150 || !result.trim().endsWith("?")) throw Error("Model unavailable");
      show(result);
    } catch { show("Local reflection is unavailable. What would make tomorrow feel a little easier?"); }
  };
  function recordFocus(ms, who, target) {
    if (Number.isFinite(ms) && ms >= 1000 && ["poppy","tany"].includes(who)) {
      shared().focus.push({ who, date:api.today(), ms, ...(Number.isFinite(target) && target > 0 ? {target} : {}) });
    }
  }
  const quick = window.mountTodayQuick(api);
  return {render,recordFocus,closeQuick:quick.close,mountCare,closeCareLog};
};
