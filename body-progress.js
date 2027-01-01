window.createBodyProgress = function createBodyProgress(api) {
  const el = (id) => document.getElementById(id);
  const section = el("bodyProgress");
  const sites = { chest: "Chest", arm: "Upper arm", waist: "Waist", hips: "Hips", thigh: "Thigh" };
  const metricNames = { sleep: "Sleep duration (hours)", protein: "Nourish · protein (g)", water: "Hydration (ml)", move: "Movement (km)", cycle: "Cycle · logged flow intensity" };
  const options = (items) => Object.entries(items).map(([key, value]) => `<option value="${key}">${value}</option>`).join("");
  const label = (title, field) => `<label>${title} ${field}</label>`;
  const input = (id, attrs = "") => `<input id="${id}" ${attrs}>`;
  const select = (id, items = {}) => `<select id="${id}">${options(items)}</select>`;
  const save = (id, caption) => `<button id="${id}" class="btn btn-secondary">${caption}</button>`;
  const action = (name, caption, attrs = "") => `<button type="button" data-bp-action="${name}" ${attrs}>${caption}</button>`;
  const status = (id) => `<p class="bp-status" id="${id}" role="status"></p>`;
  const dateTime = (prefix) => `<div class="bp-row">${label("Date", input(prefix+"Date", 'type="date" required'))}${label("Time", input(prefix+"Time", 'type="time" required'))}</div>`;
  section.innerHTML = `
    <header class="bp-header">
      ${action("back", "← Everyday Care", 'class="link-btn"')}
      <h1 id="bpTitle">Body Progress</h1><p id="bpGreeting"></p>
      <div class="bp-row">${label("Scale units", select("bpUnits", { kg:"kg", lb:"lb" }))}<label class="bp-toggle"><input id="bpPrivacy" type="checkbox"> Privacy mode</label></div>
    </header>
    <p id="bpPrivate" hidden>Measurements, insights and photos are hidden on this screen.</p>
    <div class="bp-grid" id="bpContent">
      <article class="bp-panel bp-wide">
        <div class="bp-overview"><button type="button" class="bp-scale bp-main-scale" data-bp-action="weigh"><span>Digital scale</span><strong id="bpValue">—</strong><small>Log a measurement</small></button><div class="bp-stats" id="bpStats"></div></div>
        <div class="bp-heading"><h2>Weight trends</h2><div class="bp-row" aria-label="Trend range">${[7, 30, 90].map((n) => `<button type="button" data-bp-days="${n}">${n} days</button>`).join("")}</div></div>
        <div id="bpTrend"></div>${status("bpTrendDetail")}
      </article>
      <article class="bp-panel" id="bpLogPanel"><h2>Log weight</h2><form id="bpWeightForm" class="bp-form">
        ${label("Weight or natural-language entry", input("bpEntry", 'maxlength="180" required placeholder="Weighed 62.4 kg yesterday at 8 am"'))}
        ${dateTime("bp")}
        ${label("Clothing", input("bpClothing", 'maxlength="60" placeholder="Optional"'))}
        ${label("Context", '<textarea id="bpNote" rows="2" maxlength="500" placeholder="Optional"></textarea>')}
        <div class="bp-row">${save("bpSave", "Save weight")}${action("cancel", "Cancel edit", 'id="bpCancel" hidden')}</div>${status("bpStatus")}
      </form></article>
      <article class="bp-panel"><h2>Body measurements</h2><div class="bp-measures">
        <div class="bp-map" aria-label="Body measurement locations">
          <svg viewBox="0 0 120 200" aria-hidden="true"><ellipse cx="60" cy="23" rx="15" ry="18"/><path d="M53 42h14l8 10 15 6 15 60-9 5-17-43-1 30 8 26-8 57h-12l-6-48-6 48H42l-8-57 8-26-1-30-17 43-9-5 15-60 15-6z"/></svg>
          ${Object.entries(sites).map(([key, value]) => `<button type="button" data-bp-site="${key}">${value}</button>`).join("")}
        </div>
        <form id="bpMeasureForm" class="bp-form">${label("Location", select("bpSite", sites))}
          ${label("Measurement (cm)", input("bpCm", 'type="number" min="1" max="350" step="0.1" required'))}
          ${dateTime("bpMeasure")}${label("Context", input("bpMeasureNote", 'maxlength="200" placeholder="Optional"'))}
          <div class="bp-row">${save("bpMeasureSave", "Save")}${action("cancel-measure", "Cancel edit", 'id="bpMeasureCancel" hidden')}</div>${status("bpMeasureStatus")}
        </form>
      </div><ul class="bp-list" id="bpMeasurements"></ul></article>
      <article class="bp-panel"><h2>Goals &amp; reminders</h2><form class="bp-form" id="bpGoalForm">
        ${label("Direction", select("bpGoal", { none:"No scale goal", maintain:"Maintain", gain:"Gain", loss:"Lose" }))}
        ${label('<span id="bpTargetTitle">Optional reference</span>', input("bpTarget", 'type="number" step="0.1"'))}
        ${label("In-app reminder", select("bpReminder", { 0:"Off", 7:"Weekly", 30:"Monthly" }))}
        ${save("bpGoalSave", "Save preferences")}${status("bpGoalStatus")}
      </form><div id="bpGoalProgress"></div><p id="bpReminderCopy"></p></article>
      <article class="bp-panel"><h2>Weekly wellness report</h2><div id="bpRings" class="bp-rings"></div><div id="bpReport"></div>
        <form id="bpVictoryForm" class="bp-form">${label("Non-scale victory", input("bpVictory", 'required maxlength="140" placeholder="e.g. I felt stronger on my walk"'))}${save("bpVictorySave", "Save victory")}</form>
        <ul id="bpVictories" class="bp-list"></ul>
      </article>
      <article class="bp-panel bp-wide"><h2>Wellness correlations</h2><p>Matches measurements on recorded dates. Associations can reflect other factors.</p>
        ${label("Compare with", select("bpMetric", metricNames))}<div id="bpCorrelation"></div>${status("bpCorrelationCopy")}${status("bpCorrelationPoint")}
        <details class="bp-ollama"><summary>Optional local reflection</summary><p>Uses aggregate statistics with an installed Ollama model when you ask.</p><div class="bp-row">${label("Local model", input("bpModel", 'maxlength="100" placeholder="Installed model name"'))}${action("reflect", "Generate reflection")}</div>${status("bpReflection")}</details>
      </article>
      <article class="bp-panel bp-wide"><h2>Compare progress</h2><div class="bp-row">${label("First date", select("bpCompareA"))}${label("Second date", select("bpCompareB"))}</div><div id="bpCompare" class="bp-comparison"></div></article>
      <article class="bp-panel bp-wide"><h2>Private photo album</h2><p>Photos stay in this browser for the active profile. JPEG, PNG or WebP up to 10 MB.</p>
        <form class="bp-form bp-photo-form" id="bpPhotoForm">
          ${label("Photo", input("bpPhoto", 'type="file" required accept="image/jpeg,image/png,image/webp"'))}
          ${label("Date", input("bpPhotoDate", 'type="date" required'))}
          ${label("Caption", input("bpCaption", 'maxlength="140" placeholder="Optional"'))}
          ${save("bpPhotoSave", "Add photo")}
        </form>${status("bpPhotoStatus")}
        <div id="bpPhotoControls" class="bp-row" hidden>${label("First photo", select("bpPhotoA"))}${label("Second photo", select("bpPhotoB"))}</div>
        <div id="bpPhotoCompare" class="bp-comparison"></div><div id="bpPhotos" class="bp-photos"></div>
      </article>
      <article class="bp-panel bp-wide"><h2>Weight history</h2><p id="bpHistoryEmpty"></p><ul id="bpHistory" class="bp-list"></ul></article>
    </div>`;

  const pounds = 2.20462262185;
  const dateLabel = (date) => new Date(date+"T12:00:00").toLocaleDateString(undefined, { month:"short", day:"numeric", year:"numeric" });
  const average = (values) => values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
  const key = (entry) => entry.date + "T" + entry.at;
  const ordered = (entries) => entries.slice().sort((a,b) => key(a).localeCompare(key(b)));
  const validDate = (date) => api.validDate(date) && date <= api.today();
  const safe = api.esc;
  const setting = () => {
    const config = api.wellState().config;
    return config.bodyProgress ||= { measurements:[], victories:[] };
  };
  const weights = () => api.wellState().logs.weight;
  const unit = () => setting().unit === "lb" ? "lb" : "kg";
  const convert = (value) => value * (unit() === "lb" ? pounds : 1);
  const format = (value) => value == null ? "—" : `${convert(value).toFixed(1)} ${unit()}`;
  const set = (id, value) => { el(id).textContent = value; };
  const span = (days, end = api.today()) => api.shift(end, 1 - days);
  let profile, range = 30, editingWeight, editingMeasure, photoVersion = 0;
  let photos = [], photoUrls = new Map(), dbPromise, reflection, albumGeneration = 0;
  let priorReadout = "";

  function parseWeight(raw, fallback) {
    const normalized = raw.trim().toLowerCase().replace(/(\d),(\d)/g, "$1.$2");
    const plain = /^([+\-]?\d+(?:\.\d+)?)$/.exec(normalized);
    const matches = [...normalized.matchAll(/([+\-]?\d+(?:\.\d+)?)\s*(kilograms?|kgs?|pounds?|lbs?)\b/g)];
    const match = plain || (matches.length === 1 ? matches[0] : null);
    if (!match || (!plain && /[\d.]/.test(normalized[match.index-1] || ""))) throw Error("Enter one weight, such as 62.4 kg or 138 lb.");
    const kg = Number(match[1]) / ((match[2] || fallback.unit || unit()).startsWith("k") ? 1 : pounds);
    if (kg < 20 || kg > 500) throw Error("Use a reading between 20 and 500 kg (44.1–1102.3 lb).");
    const dates = normalized.match(/\b\d{4}-\d{2}-\d{2}\b/g) || [];
    const relative = normalized.match(/\b(today|yesterday)\b/g) || [];
    if (dates.length + relative.length > 1) throw Error("Use one date.");
    const date = dates[0] || (relative.length ? api.shift(api.today(), relative[0] === "yesterday" ? -1 : 0) : fallback.date);
    const time = /\bat\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/.exec(normalized);
    let at = fallback.at;
    if (time) {
      const hours = Number(time[1]), minutes = Number(time[2] || 0);
      if (minutes > 59 || (time[3] ? hours < 1 || hours > 12 : hours > 23)) throw Error("Check the time in your entry.");
      at = String(time[3] ? hours % 12 + (time[3] === "pm" ? 12 : 0) : hours).padStart(2,"0") + ":" + String(minutes).padStart(2,"0");
    }
    if (!validDate(date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(at) || (date === api.today() && at > api.nowHM())) throw Error("Choose a valid date and time in the past or present.");
    return {kg: Math.round(kg * 1000) / 1000, date, at};
  }

  function change(list, entry, message) {
    const index = list.findIndex((item) => item.id === entry.id);
    const previous = list[index];
    const owner = api.profile();
    if (entry.deleted) list.splice(index,1);
    else if (previous) list[index] = entry;
    else list.push(entry);
    const saved = api.persist();
    render();
    api.toast(message, () => {
      if (owner !== api.profile()) { api.toast("Switch to the original profile to review its history."); return; }
      const current = list.findIndex((item) => item.id === entry.id);
      if (previous && current === -1) list.splice(index,0,previous);
      else if (previous) list[current] = previous;
      else if (current !== -1) list.splice(current,1);
      api.persist();
      render();
      api.toast("Change undone.");
    });
    return saved;
  }

  function saveWeight(quick) {
    const message = quick ? "bpQuickStatus" : "bpStatus";
    const field = el(quick ? "bpQuickInput" : "bpEntry");
    try {
      const old = !quick && weights().find((entry) => entry.id === editingWeight);
      const fallback = quick ? {date:api.today(), at:api.nowHM(), unit:el("bpQuickUnit").value} : {date:el("bpDate").value, at:el("bpTime").value};
      const record = { ...makeWeightRecord(field.value, fallback, old),
        clothing: quick ? "" : el("bpClothing").value.trim(), note:quick ? "" : el("bpNote").value.trim() };
      if (quick) field.value = ""; else resetWeight();
      const saved = change(weights(), record, old ? "Measurement updated." : "Measurement saved.");
      set(message, saved ? (old ? "Measurement updated." : "Measurement saved.") : "Measurement is unsaved. See the storage notice.");
      if (!api.reduced()) {
        const display = el(quick ? "bpQuickValue" : "bpValue");
        if (window.gsap) window.gsap.fromTo(display, { y:6, opacity:.5 }, { y:0, opacity:1, duration:.3, clearProps:"transform,opacity" });
        else display.animate([{transform:"translateY(6px)",opacity:.5},{transform:"none",opacity:1}],{duration:300,easing:"ease-out"});
      }
      if (quick && saved) field.dispatchEvent(new Event("weight-logged", { bubbles:true }));
    } catch (error) { set(message, error.message); }
  }

  function makeWeightRecord(raw, fallback, old) {
    const parsed = parseWeight(raw, fallback);
    if (old && raw.trim() === convert(old.kg).toFixed(1)) parsed.kg = old.kg;
    const duplicate = weights().find((entry) => entry.id !== old?.id && entry.date === parsed.date &&
      (entry.at === parsed.at || Math.abs(entry.kg - parsed.kg) < 0.05 && Math.abs(minutes(entry.at) - minutes(parsed.at)) <= 10));
    if (duplicate) throw Error("A similar reading already exists. Open Weight history to review or edit it.");
    return { ...parsed, id: old?.id || api.uid("wt"), kind: "weight" };
  }

  function initialWeight(raw, chosenUnit) {
    if (!/^\d+(?:[.,]\d+)?$/.test(raw)) throw Error("Enter a number for your starting weight, or leave it blank.");
    return { ...makeWeightRecord(raw, { date: api.today(), at: api.nowHM(), unit: chosenUnit }), clothing: "", note: "" };
  }
  const minutes = (at) => Number(at.slice(0,2))*60 + Number(at.slice(3));
  function resetWeight() {
    editingWeight = null;
    el("bpLogPanel").append(el("bpWeightForm"));
    el("bpWeightForm").reset();
    el("bpDate").value = api.today();
    el("bpTime").value = api.nowHM();
    el("bpCancel").hidden = true;
    set("bpSave", "Save weight");
    set("bpStatus", "");
  }
  function resetMeasure() {
    editingMeasure = null;
    const site = el("bpSite").value;
    el("bpMeasureForm").reset();
    el("bpSite").value = site;
    el("bpMeasureDate").value = api.today();
    el("bpMeasureTime").value = api.nowHM();
    el("bpMeasureCancel").hidden = true;
    set("bpMeasureSave","Save");
    set("bpMeasureStatus","");
  }

  function daily(list) {
    const groups = new Map();
    list.forEach((entry) => {
      if (entry.date > api.today()) return;
      if (!groups.has(entry.date)) groups.set(entry.date,[]);
      groups.get(entry.date).push(entry.kg);
    });
    return [...groups].sort(([a],[b]) => a.localeCompare(b)).map(([date,values]) => ({date, kg:average(values)}));
  }
  const recent = (list, window) => list.filter((entry) => entry.date >= span(window) && entry.date <= api.today());
  function trendDelta(list, window) {
    const middle = span(window);
    const start = span(window*2);
    const current = list.filter((entry) => entry.date >= middle);
    const prior = list.filter((entry) => entry.date >= start && entry.date < middle);
    if (current.length < 2 || prior.length < 2) return null;
    return average(current.map((e) => e.kg)) - average(prior.map((e) => e.kg));
  }
  function direction(delta) {
    return Math.abs(delta) < .1 ? "roughly level" : `${format(Math.abs(delta))} ${delta > 0 ? "higher" : "lower"}`;
  }
  function insight(list) {
    const weekly = trendDelta(list, 7);
    if (weekly !== null) return `Weekly average was ${direction(weekly)} compared with the previous week.`;
    if (list.length >= 2) return "Several readings can help put day-to-day variation in context.";
    return list.length ? "Your first reading is saved." : "Log a reading when it suits you.";
  }
  const dayIndex = (date) => Date.parse(date+"T00:00:00Z")/86400000;
  function plot(id, points, opts) {
    const container = el(id);
    if (!points.length) { container.innerHTML = `<p class="bp-empty">${safe(opts.empty)}</p>`; return; }
    const w = 680, h = opts.mini ? 104 : 202;
    const pad = opts.mini ? 8 : 26;
    const xs = points.map((p) => p.x), ys = points.map((p) => p.y);
    const minX = opts.minX ?? Math.min(...xs), maxX = opts.maxX ?? Math.max(...xs);
    const minY = Math.min(...ys), maxY = Math.max(...ys), marginY = Math.max(.25,(maxY-minY)*.16);
    const project = (value, low, high, length) => pad + (length-2*pad)*(high === low ? .5 : (value-low)/(high-low));
    const x = (value) => project(value,minX,maxX,w);
    const y = (value) => h-project(value,minY-marginY,maxY+marginY,h);
    const poly = (list, cls) => `<polyline class="${cls}" points="${list.map((point) => `${x(point.x)},${y(point.y)}`).join(" ")}" />`;
    const markers = points.map((point) => {
      const attributes = opts.mini ? "" : ` tabindex="0" role="img" aria-label="${safe(point.label)}" data-bp-point="${safe(point.label)}"`;
      return `<circle cx="${x(point.x)}" cy="${y(point.y)}" r="${opts.mini ? 4 : 6}"${attributes}><title>${safe(point.label)}</title></circle>`;
    }).join("");
    container.innerHTML = `<svg class="bp-plot" viewBox="0 0 ${w} ${h}" aria-label="${safe(opts.title)}" role="${opts.mini ? "img" : "group"}">
      ${[.2,.5,.8].map((f) => `<line x1="${pad}" x2="${w-pad}" y1="${h*f}" y2="${h*f}"/>`).join("")}
      ${opts.connect ? poly(points,"bp-raw") : ""}${opts.smooth?.length > 1 ? poly(opts.smooth,"bp-smooth") : ""}${markers}</svg>`;
    if (opts.legend) container.insertAdjacentHTML("beforeend",`<div class="bp-axis"><span>${safe(opts.legend[0])}</span><span>${safe(opts.legend[1])}</span></div>`);
  }
  function drawTrend(list, days, mini = false) {
    const start = span(days), end = api.today();
    const entries = recent(list,days);
    const points = entries.map((entry) => ({
      x:dayIndex(entry.date), y:convert(entry.kg), label:`${dateLabel(entry.date)} · ${format(entry.kg)} daily average`
    }));
    const smooth = entries.map((entry,index) => ({
      x:points[index].x,
      y:convert(average(list.filter((e) => e.date >= api.shift(entry.date,-6) && e.date <= entry.date).map((e) => e.kg)))
    }));
    plot(mini ? "bpMini" : "bpTrend", points, { title:`${days}-day weight trend`, mini,
      connect:true, smooth, minX:dayIndex(start), maxX:dayIndex(end), empty:mini ? "No readings this week" : "No readings in this range. Your graph appears after you log a measurement.",
      legend:mini ? null : [dateLabel(start), dateLabel(end)] });
  }

  function wellness() {
    const logs = api.wellState().logs;
    const sum = (entries, field, multiplier = 1) => {
      const byDate = new Map();
      entries.forEach((entry) => {
        const value = Number(entry[field]);
        if (entry.date && entry[field] != null && Number.isFinite(value)) byDate.set(entry.date,(byDate.get(entry.date) || 0)+value*multiplier);
      });
      return byDate;
    };
    const sleep = new Map(logs.sleep.filter((entry) => !entry.nap && entry.date && Number.isFinite(entry.actual)).map((entry) => [entry.date,entry.actual/60]));
    const flow = new Map((api.period() || []).filter((entry) => ["Light","Medium","Heavy"].includes(entry.flow)).map((entry) => [entry.date,["Light","Medium","Heavy"].indexOf(entry.flow)+1]));
    return { sleep, protein:sum(logs.protein,"amount"), water:sum(logs.water,"ml"),
      move:sum(logs.move.filter((entry) => entry.km > 0),"km"), cycle:flow };
  }
  function correlation(list, metrics) {
    set("bpCorrelationPoint","");
    const metric = el("bpMetric").value;
    el("bpMetric").querySelector('[value="cycle"]').hidden = !api.period();
    if (metric === "cycle" && !api.period()) { el("bpMetric").value = "sleep"; return correlation(list,metrics); }
    const points = recent(list, range).filter((entry) => metrics[metric].has(entry.date)).map((entry) => {
      const x = metrics[metric].get(entry.date);
      const label = metric === "cycle" ? ["","Light","Medium","Heavy"][x] + " flow" : `${Number(x.toFixed(1))} · ${metricNames[metric]}`;
      return {x,y:convert(entry.kg),label:`${dateLabel(entry.date)} · ${format(entry.kg)} · ${label}`};
    });
    const xs = average(points.map((p) => p.x)), ys = average(points.map((p) => p.y));
    const vx = points.reduce((sum,p) => sum+(p.x-xs)**2,0), vy = points.reduce((sum,p) => sum+(p.y-ys)**2,0);
    const pearson = points.length >= 7 && vx && vy ? points.reduce((sum,p) => sum+(p.x-xs)*(p.y-ys),0)/Math.sqrt(vx*vy) : null;
    plot("bpCorrelation",points,{ title:`Weight and ${metricNames[metric]}`,empty:"No dated readings match this metric in the selected range.",
      legend:points.length ? [`${metricNames[metric]} · ${Math.min(...points.map((p) => p.x)).toFixed(1)}`,Math.max(...points.map((p) => p.x)).toFixed(1)] : null });
    const copy = points.length < 7 ? "At least 7 matched days are needed to summarize an association." :
      pearson === null ? "There is too little variation to estimate an association." :
      metric === "cycle" ? "Flow comparisons describe recorded flow intensity only." :
      `Pearson r = ${pearson.toFixed(2)}. ${Math.abs(pearson) < .35 ? "No clear linear association in this sample." : "This sample shows a " + (pearson > 0 ? "positive" : "negative") + " association."}`;
    set("bpCorrelationCopy",`${points.length} matched days · ${copy}`);
  }
  function reports(list, metrics) {
    const thisWeek = recent(list,7), weekMean = average(thisWeek.map((entry) => entry.kg));
    const weekly = trendDelta(list,7), monthly = trendDelta(list,30);
    const counts = [["Sleep",metrics.sleep],["Nourish",metrics.protein],["Movement",metrics.move]].map(([name,map]) => [name,[...map.keys()].filter((date) => date >= span(7) && date <= api.today()).length]);
    el("bpRings").innerHTML = counts.map(([name,n]) => `<div><span class="bp-ring" style="--sweep:${n/7*360}deg" aria-label="${n} of 7 days logged">${n}<small>/7</small></span><strong>${name}</strong></div>`).join("");
    const last = ordered(weights()).at(-1);
    const previous = ordered(weights()).filter((entry) => entry.date < (last?.date || "")).at(-1);
    let context = "Optional notes and clothing can help you compare readings taken under similar conditions.";
    if (previous && last) {
      if (previous.clothing && last.clothing && previous.clothing.toLowerCase() !== last.clothing.toLowerCase()) context = "The last two dates have different clothing notes. Compare under similar conditions if consistency matters to you.";
      else if (Math.abs(minutes(previous.at)-minutes(last.at)) >= 180) context = "The last two dates were logged at different times of day. Use the rolling average for a wider view.";
      else if (metrics.cycle.has(last.date)) context = "Flow was logged on the same date as your latest reading. You can compare recorded days in Wellness correlations.";
    }
    el("bpReport").innerHTML = `<p>${thisWeek.length ? `${thisWeek.length} days with readings this week · average ${format(weekMean)}.` : "No weight readings this week."}</p>
      <p>${weekly === null ? "Weekly comparison needs two recorded days in each week." : `Weekly average was ${direction(weekly)} compared with the prior week.`}</p>
      <p>${monthly === null ? "Monthly comparison needs two recorded days in each 30-day period." : `30-day average was ${direction(monthly)} compared with the prior 30 days.`}</p><p>${context}</p>`;
    const victories = setting().victories || [];
    el("bpVictories").innerHTML = victories.length ? victories.slice().reverse().map((entry) => `<li><div><strong>${safe(entry.text)}</strong><small>${dateLabel(entry.date)}</small></div>${recordAction("delete-victory","Delete",entry.id)}</li>`).join("") : "<li>Add something you noticed away from the scale.</li>";
  }
  function goals(list) {
    const cfg = setting(), reference = cfg.target, mode = cfg.goal || "none";
    const baseline = cfg.baseline ?? list.find((entry) => cfg.goalDate && entry.date >= cfg.goalDate)?.kg;
    const sample = recent(list,7), current = sample.length >= 2 ? average(sample.map((entry) => entry.kg)) : null;
    let message = "A scale goal is optional. You can use the weekly report and record non-scale victories at any time.";
    let percent = null;
    if (mode !== "none") {
      message = `${mode === "maintain" ? "Maintain" : mode === "gain" ? "Gain" : "Lose"} · ${reference ? format(reference) + " reference." : "No numeric reference set."}`;
      if (current == null) message += " Add readings on two different days to see a weekly comparison.";
      else if (reference && mode === "maintain") message += ` The latest weekly average is ${format(current)} · ${direction(current-reference)} relative to your reference.`;
      else if (reference && baseline != null && baseline !== reference) {
        percent = Math.max(0,Math.min(100,Math.round((current-baseline)/(reference-baseline)*100)));
        message += ` ${percent}% of the distance from your starting average toward your reference.`;
      } else {
        const delta = trendDelta(list,7);
        message += delta === null ? " Review your current average as you gather more readings." : ` Your weekly average is ${direction(delta)} versus the previous week. Revisit the reference whenever it stops being useful.`;
      }
    }
    el("bpGoalProgress").innerHTML = `<p>${message}</p>${percent === null ? "" : `<progress max="100" value="${percent}" aria-label="Progress toward your reference">${percent}%</progress>`}`;
    const lastDate = list.at(-1)?.date;
    const reminderStart = [cfg.reminderStart,lastDate].filter(Boolean).sort().at(-1);
    set("bpReminderCopy",cfg.reminder && reminderStart && api.shift(reminderStart,cfg.reminder) <= api.today() ?
      "If it’s useful today, you can add a reading or record a non-scale victory." : "");
  }
  function syncChoices(id, values, fallback) {
    const control = el(id), current = control.value;
    control.innerHTML = values.map(([value,caption]) => `<option value="${safe(value)}">${safe(caption)}</option>`).join("");
    if (values.length) control.value = values.some(([value]) => value === current) ? current : values.at(fallback)[0];
  }
  function compare() {
    const all = ordered(weights());
    const measurements = ordered(setting().measurements || []);
    el("bpCompare").innerHTML = ["bpCompareA","bpCompareB"].map((id) => {
      const date = el(id).value;
      if (!date) return "";
      const entry = all.filter((item) => item.date === date).at(-1);
      const rows = Object.entries(sites).flatMap(([site,label]) => {
        const item = measurements.filter((m) => m.site === site && m.date === date).at(-1);
        return item ? [`<li>${label} · ${item.cm} cm at ${item.at}</li>`] : [];
      });
      return `<div><h3>${dateLabel(date)}</h3><strong>${entry ? format(entry.kg) : "No scale reading"}</strong>${entry ? `<small>${entry.at}${entry.clothing ? " · "+safe(entry.clothing) : ""}</small>` : ""}<ul>${rows.join("")}</ul></div>`;
    }).join("") || '<p class="bp-empty">Log weight or a body measurement to compare dates.</p>';
  }
  const recordAction = (kind,title,id) => action(kind,title,`data-bp-id="${safe(id)}"`);
  function history(all) {
    const form = el("bpWeightForm");
    el("bpLogPanel").append(form);
    set("bpHistoryEmpty",all.length ? "" : "Your recorded weights and their context will appear here.");
    el("bpHistory").innerHTML = all.slice().reverse().map((entry) => `<li data-bp-record="${safe(entry.id)}"><div><strong>${format(entry.kg)}</strong><small>${dateLabel(entry.date)} · ${entry.at}${entry.clothing ? " · "+safe(entry.clothing) : ""}</small>${entry.note ? `<small>${safe(entry.note)}</small>` : ""}</div><div class="bp-row">${recordAction("edit-weight","Edit",entry.id)}${recordAction("delete-weight","Delete",entry.id)}</div></li>`).join("");
    placeWeightEditor();
    const measurements = ordered(setting().measurements || []);
    const site = el("bpSite").value;
    section.querySelectorAll("[data-bp-site]").forEach((button) => button.setAttribute("aria-pressed",String(button.dataset.bpSite === site)));
    const selected = measurements.filter((entry) => entry.site === site);
    el("bpMeasurements").innerHTML = selected.length ? selected.slice().reverse().map((entry) => `<li><div><strong>${entry.cm} cm</strong><small>${dateLabel(entry.date)} · ${entry.at}${entry.note ? " · "+safe(entry.note) : ""}</small></div><div class="bp-row">${recordAction("edit-measure","Edit",entry.id)}${recordAction("delete-measure","Delete",entry.id)}</div></li>`).join("") : `<li>No ${sites[site].toLowerCase()} measurements yet.</li>`;
    const dateChoices = [...new Set([...all,...measurements].map((entry) => entry.date))].sort().map((date) => [date,dateLabel(date)]);
    syncChoices("bpCompareA",dateChoices,0);
    syncChoices("bpCompareB",dateChoices,-1);
    compare();
  }
  function resetSettings() {
    const cfg = setting();
    el("bpUnits").value = unit();
    el("bpPrivacy").checked = !!cfg.privacy;
    el("bpGoal").value = cfg.goal || "none";
    el("bpReminder").value = cfg.reminder || 0;
    el("bpTarget").value = cfg.target ? convert(cfg.target).toFixed(1) : "";
    set("bpTargetTitle",`Optional reference (${unit()})`);
    el("bpModel").value = cfg.model || "";
  }
  function render() {
    const next = api.profile();
    if (profile !== next) {
      profile = next;
      range = 30;
      reflection?.abort();
      el("bpQuickInput").value = "";
      el("bpPhotoForm").reset();
      el("bpVictoryForm").reset();
      el("bpPhotoDate").value = api.today();
      ["bpCompareA","bpCompareB","bpPhotoA","bpPhotoB"].forEach((id) => { el(id).innerHTML = ""; });
      ["bpGoalStatus","bpReflection","bpQuickStatus","bpPhotoStatus","bpTrendDetail"].forEach((id) => set(id,""));
      el("bpMetric").value = "sleep";
      resetWeight();
      resetMeasure();
      resetSettings();
    }
    const cfg = setting();
    const all = ordered(weights());
    const list = daily(all), last = all.at(-1);
    set("bpGreeting",`${api.name()}’s private wellness journal`);
    el("bpContent").hidden = !!cfg.privacy;
    el("bpPrivate").hidden = !cfg.privacy;
    el("bpQuickForm").hidden = el("bpDashboardLog").hidden = !!cfg.privacy;
    if (!cfg.privacy && card.closest("#todayCareMirror")) scale.setAttribute("aria-haspopup", "dialog");
    else scale.removeAttribute("aria-haspopup");
    el("bpQuickUnit").dataset.preferredUnit = unit();
    if (cfg.privacy) {
      set("bpQuickValue","•••"); set("bpLastDate","Private"); set("bpQuickInsight","Privacy mode is on.");
      el("bpMini").replaceChildren();
      set("bpQuickStatus","");
      clearPhotos();
      return;
    }
    set("bpQuickValue",format(last?.kg)); set("bpValue",format(last?.kg));
    set("bpLastDate",last ? dateLabel(last.date) : "No reading yet");
    set("bpQuickInsight",insight(list));
    drawTrend(list,7,true);
    if (document.body.dataset.page !== "body") {
      clearPhotos();
      return;
    }
    section.querySelectorAll("[data-bp-days]").forEach((button) => button.setAttribute("aria-pressed",String(Number(button.dataset.bpDays) === range)));
    const window = recent(list,range);
    el("bpStats").innerHTML = [[`${range}-day mean`,format(average(window.map((entry) => entry.kg)))],["Days recorded",String(window.length)],["Latest reading",last ? dateLabel(last.date) : "—"]].map(([name,value]) => `<div><small>${name}</small><strong>${value}</strong></div>`).join("");
    drawTrend(list,range);
    set("bpTrendDetail","Points show daily averages. The solid line shows a trailing 7-day average of recorded days.");
    const metrics = wellness();
    correlation(list,metrics);
    reports(list,metrics);
    goals(list);
    history(all);
    if (photoOwner !== profile) loadPhotos();
    const readout = profile + format(last?.kg);
    if (priorReadout !== readout && !api.reduced()) el("bpValue").animate([{opacity:.45},{opacity:1}],{duration:260});
    priorReadout = readout;
  }

  let photoOwner = null;
  function database() {
    if (!dbPromise) dbPromise = new Promise((resolve,reject) => {
      const request = indexedDB.open("dearme-body-progress",1);
      request.onupgradeneeded = () => request.result.createObjectStore("photos",{keyPath:"id"}).createIndex("profile","profile");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    }).catch((error) => { dbPromise = null; throw error; });
    return dbPromise;
  }
  async function photoRequest(mode, operation) {
    const db = await database();
    return new Promise((resolve,reject) => {
      const transaction = db.transaction("photos",mode);
      const request = operation(transaction.objectStore("photos"));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  }
  function clearPhotos() {
    photoVersion++;
    photoOwner = null;
    photoUrls.forEach((url) => URL.revokeObjectURL(url));
    photoUrls.clear();
    photos = [];
    el("bpPhotos").replaceChildren();
    el("bpPhotoCompare").replaceChildren();
  }
  function photoMarkup(photo, controls) {
    return `<figure><img loading="lazy" src="${photoUrls.get(photo.id)}" alt="${safe(photo.caption || "Private progress photo")}"><figcaption>${dateLabel(photo.date)}${photo.caption ? " · "+safe(photo.caption) : ""}</figcaption>${controls ? recordAction("delete-photo","Delete",photo.id) : ""}</figure>`;
  }
  function comparePhotos() {
    el("bpPhotoCompare").innerHTML = ["bpPhotoA","bpPhotoB"].map((id) => photos.find((photo) => photo.id === el(id).value)).filter(Boolean).map((photo) => photoMarkup(photo,false)).join("");
  }
  async function loadPhotos() {
    const owner = api.profile();
    clearPhotos();
    const version = photoVersion;
    photoOwner = owner;
    el("bpPhotoControls").hidden = true;
    try {
      const list = await photoRequest("readonly",(store) => store.index("profile").getAll(owner));
      if (version !== photoVersion || setting().privacy) return;
      photos = list.filter((item) => (item.album || "") === api.photoAlbum()).sort((a,b) => a.date.localeCompare(b.date) || a.created-b.created);
      photos.forEach((photo) => photoUrls.set(photo.id,URL.createObjectURL(photo.blob)));
      const choices = photos.map((photo) => [photo.id,dateLabel(photo.date)+(photo.caption ? " · "+photo.caption : "")]);
      syncChoices("bpPhotoA",choices,0);
      syncChoices("bpPhotoB",choices,-1);
      el("bpPhotoControls").hidden = photos.length < 2;
      el("bpPhotos").innerHTML = photos.length ? photos.slice().reverse().map((photo) => photoMarkup(photo,true)).join("") : '<p class="bp-empty">Add a photo whenever you want a visual record.</p>';
      if (photos.length > 1) comparePhotos();
    } catch {
      if (version === photoVersion) set("bpPhotoStatus","This browser could not open the local photo album.");
    }
  }
  async function savePhoto() {
    const blob = el("bpPhoto").files[0], date = el("bpPhotoDate").value, owner = api.profile();
    if (!blob || !["image/jpeg","image/png","image/webp"].includes(blob.type) || blob.size > 10*1024*1024 || !validDate(date)) {
      set("bpPhotoStatus","Choose a valid JPEG, PNG or WebP up to 10 MB and a date through today.");
      return;
    }
    const caption = el("bpCaption").value.trim(), generation = albumGeneration, album = api.photoAlbum();
    el("bpPhotoSave").disabled = true;
    try {
      const bitmap = await createImageBitmap(blob);
      bitmap.close();
      if (generation !== albumGeneration || album !== api.photoAlbum() || !api.photoWritable()) {
        set("bpPhotoStatus","The active save changed. Reload before adding photos.");
        return;
      }
      await photoRequest("readwrite",(store) => store.add({id:api.uid("bp-photo"),profile:owner,album,date,caption,blob,created:Date.now()}));
      if (owner === api.profile() && !setting().privacy) {
        el("bpPhotoForm").reset();
        el("bpPhotoDate").value = api.today();
        set("bpPhotoStatus","Photo saved on this browser.");
        if (document.body.dataset.page === "body") await loadPhotos();
      }
    } catch { if (api.profile() === owner) set("bpPhotoStatus","Could not save this image. Check the file and available browser storage."); }
    finally { el("bpPhotoSave").disabled = false; }
  }
  async function deletePhoto(id) {
    const photo = photos.find((item) => item.id === id);
    if (!photo) return;
    if (!api.photoWritable()) { set("bpPhotoStatus","Reload before removing photos from another save."); return; }
    try {
      await photoRequest("readwrite",(store) => store.delete(id));
      if (api.profile() !== photo.profile || setting().privacy) return;
      if (document.body.dataset.page === "body") await loadPhotos();
      api.toast("Photo removed.", async () => {
        if ((photo.album || "") !== api.photoAlbum() || !api.photoWritable()) return;
        try {
          await photoRequest("readwrite",(store) => store.put(photo));
          if (api.profile() === photo.profile && !setting().privacy && document.body.dataset.page === "body") await loadPhotos();
          api.toast("Photo restored.");
        } catch { api.toast("This browser could not restore the photo."); }
      });
    } catch { set("bpPhotoStatus","This browser could not remove the photo."); }
  }

  async function reflect() {
    const model = el("bpModel").value.trim();
    if (!/^[a-z0-9][a-z0-9_./:\-]{0,99}$/i.test(model) || /cloud|https?/i.test(model)) {
      set("bpReflection","Enter the name of an installed local model.");
      return;
    }
    const list = daily(ordered(weights()));
    const week = recent(list,7), month = recent(list,30);
    if (week.length < 2) {
      set("bpReflection","Log readings on two different days this week to generate a reflection.");
      return;
    }
    reflection?.abort();
    const controller = new AbortController();
    reflection = controller;
    const signal = AbortSignal.any([controller.signal,AbortSignal.timeout(90000)]);
    const base = "http://127.0.0.1:11434/api/";
    const owner = api.profile();
    const show = (value) => {
      if (!controller.signal.aborted && owner === api.profile() && !setting().privacy) set("bpReflection",value);
    };
    setting().model = model;
    api.persist();
    show("Waiting for your local model…");
    try {
      const inventory = await fetch(base+"tags",{signal});
      if (!inventory.ok) throw Error("Model inventory unavailable");
      const payload = await inventory.json();
      const available = payload.models?.some((item) => [model,model+":latest"].includes(item.name) && item.size > 1000000 && !item.remote_host && !item.remote_model);
      if (!available) throw Error("Model unavailable");
      const weekly = trendDelta(list,7), monthly = trendDelta(list,30), goal = setting().goal || "none";
      const response = await fetch(base+"generate", {method:"POST", headers:{"Content-Type":"application/json"}, signal, body:JSON.stringify({
        model, stream:false, format:"json",
        prompt:`Return JSON {"question":"..."} containing one supportive open-ended reflection question up to 160 characters for a private wellness journal. No diagnoses, medical, weight, calorie, activity or nutrition recommendations, predictions or numerical values. Context: ${week.length} reading days this week, ${month.length} days in 30 days, weekly average direction ${weekly === null ? "insufficient data" : direction(weekly)}, monthly comparison ${monthly === null ? "insufficient data" : direction(monthly)}, preference ${goal}. Do not reveal these statistics in the question.`
      })});
      if (!response.ok) throw Error("Generation unavailable");
      const result = await response.json();
      const question = JSON.parse(result.response).question;
      if (typeof question !== "string" || question.length > 160 || !question.trim().endsWith("?") || /\d|calorie|restrict|BMI|diagnos|medicat|fasting|fast\s+(?:for|until)|skip\s+(?:a|your|meals)|should you (?:lose|gain)/i.test(question)) throw Error("Unusable question");
      show(question);
    } catch {
      show("Local reflection is unavailable. What helped you feel comfortable and supported this week?");
    }
  }

  function saveMeasurement() {
    const cm = Number(el("bpCm").value), site = el("bpSite").value;
    const date = el("bpMeasureDate").value, at = el("bpMeasureTime").value;
    const items = setting().measurements ||= [];
    if (!sites[site] || cm < 1 || cm > 350 || !validDate(date) || !at || (date === api.today() && at > api.nowHM())) {
      set("bpMeasureStatus","Choose a valid measurement, date and time.");
      return;
    }
    if (items.some((entry) => entry.id !== editingMeasure && entry.site === site && entry.date === date && (entry.at === at || Math.abs(entry.cm-cm) < .05 && Math.abs(minutes(entry.at)-minutes(at)) <= 10))) {
      set("bpMeasureStatus","A similar measurement already exists. Edit it in this location’s history.");
      return;
    }
    const entry = {id:editingMeasure || api.uid("bp-m"),site,cm,date,at,note:el("bpMeasureNote").value.trim()};
    resetMeasure();
    const saved = change(items,entry,"Body measurement saved.");
    set("bpMeasureStatus",saved ? "Body measurement saved." : "Measurement is unsaved. See the storage notice.");
  }
  function saveGoals() {
    const cfg = setting(), mode = el("bpGoal").value, field = el("bpTarget");
    const target = mode !== "none" && field.value ? Number(field.value)/(unit() === "lb" ? pounds : 1) : null;
    const recentData = recent(daily(ordered(weights())),7);
    const baseline = average(recentData.map((entry) => entry.kg));
    if (target !== null && (target < 20 || target > 500)) {
      set("bpGoalStatus","Enter an optional reference between 20 and 500 kg (44.1–1102.3 lb).");
      return;
    }
    const changed = cfg.goal !== mode || Math.abs((cfg.target || 0)-(target || 0)) > .06;
    if (changed && baseline !== null && target !== null && ((mode === "gain" && target <= baseline) || (mode === "loss" && target >= baseline))) {
      set("bpGoalStatus","Choose a reference consistent with your selected direction and latest average.");
      return;
    }
    const reminder = Number(el("bpReminder").value);
    if (cfg.reminder !== reminder) cfg.reminderStart = api.today();
    Object.assign(cfg,{ goal:mode, target:changed ? target : (cfg.target ?? target), reminder });
    if (changed) { cfg.baseline = baseline; cfg.goalDate = api.today(); }
    const saved = api.persist();
    render();
    resetSettings();
    set("bpGoalStatus",saved ? "Preferences saved." : "Preferences are unsaved. See the storage notice.");
  }
  function placeWeightEditor() {
    if (!editingWeight) return;
    const row = [...el("bpHistory").children].find((item) => item.dataset.bpRecord === editingWeight);
    if (row) row.append(el("bpWeightForm"));
  }
  function editWeight(entry) {
    editingWeight = entry.id;
    el("bpEntry").value = convert(entry.kg).toFixed(1);
    el("bpDate").value = entry.date;
    el("bpTime").value = entry.at;
    el("bpClothing").value = entry.clothing || "";
    el("bpNote").value = entry.note || "";
    el("bpCancel").hidden = false;
    set("bpSave","Update weight");
    set("bpStatus","Editing an existing entry.");
    placeWeightEditor();
    el("bpEntry").focus();
  }
  function editMeasure(entry) {
    editingMeasure = entry.id;
    el("bpSite").value = entry.site;
    el("bpCm").value = entry.cm;
    el("bpMeasureDate").value = entry.date;
    el("bpMeasureTime").value = entry.at;
    el("bpMeasureNote").value = entry.note || "";
    el("bpMeasureCancel").hidden = false;
    set("bpMeasureSave","Update");
    set("bpMeasureStatus","Editing an existing measurement.");
    el("bpCm").focus();
  }
  function routeQuick() {
    if (card.querySelector("input:focus")) return;
    api.navigate("body");
  }
  const card = document.querySelector(".bp-card");
  const scale = card.querySelector(".bp-scale");
  card.addEventListener("click",(event) => {
    if (event.target.closest("[data-bp-action='open']")) { api.navigate("body"); return; }
    if (!card.closest("#todayCareMirror") && !event.target.closest("button,input,form,a,summary,details")) routeQuick();
  });
  el("bpQuickForm").addEventListener("input",() => set("bpQuickStatus", ""));
  el("bpQuickForm").addEventListener("submit",(event) => { event.preventDefault(); if (!setting().privacy) saveWeight(true); });
  const forms = {
    bpWeightForm:() => saveWeight(false), bpMeasureForm:saveMeasurement, bpGoalForm:saveGoals, bpPhotoForm:savePhoto,
    bpVictoryForm:() => {
      const field = el("bpVictory"), text = field.value.trim();
      if (!text) return;
      const victories = setting().victories ||= [];
      field.value = "";
      change(victories,{id:api.uid("bp-v"),date:api.today(),text},"Victory saved.");
    }
  };
  section.addEventListener("submit",(event) => {
    event.preventDefault();
    if (!setting().privacy) forms[event.target.id]?.();
  });
  section.addEventListener("change",(event) => {
    const id = event.target.id;
    if (id === "bpPhotoA" || id === "bpPhotoB") comparePhotos();
    if (id === "bpCompareA" || id === "bpCompareB") compare();
    if (id === "bpSite") { resetMeasure(); history(ordered(weights())); }
    if (id === "bpMetric") correlation(daily(ordered(weights())),wellness());
    if (id === "bpPrivacy") {
      setting().privacy = event.target.checked;
      reflection?.abort();
      resetWeight();
      resetMeasure();
      ["bpQuickInput","bpReflection","bpPhotoStatus","bpCaption","bpVictory"].forEach((field) => {
        if (el(field).matches("input")) el(field).value = ""; else set(field,"");
      });
      el("bpPhotoForm").reset();
      el("bpPhotoDate").value = api.today();
      api.persist();
      render();
    }
    if (id === "bpUnits") {
      const entry = weights().find((item) => item.id === editingWeight);
      const oldPrefill = entry && convert(entry.kg).toFixed(1);
      setting().unit = event.target.value;
      if (entry && el("bpEntry").value === oldPrefill) el("bpEntry").value = convert(entry.kg).toFixed(1);
      api.persist();
      resetSettings();
      render();
    }
  });
  section.addEventListener("click",(event) => {
    const button = event.target.closest("button");
    if (!button) return;
    const { bpDays, bpSite, bpAction, bpId } = button.dataset;
    if (bpAction === "back") { api.navigate("care"); return; }
    if (setting().privacy) return;
    if (bpDays) { range = Number(bpDays); render(); }
    if (bpSite) { el("bpSite").value = bpSite; resetMeasure(); history(ordered(weights())); }
    if (bpAction === "weigh") { resetWeight(); el("bpEntry").focus(); }
    if (bpAction === "cancel") resetWeight();
    if (bpAction === "cancel-measure") resetMeasure();
    if (bpAction === "reflect") reflect();
    if (bpAction === "delete-photo") deletePhoto(bpId);
    const collection = bpAction?.endsWith("weight") ? weights() : bpAction?.endsWith("measure") ? setting().measurements : bpAction?.endsWith("victory") ? setting().victories : null;
    const entry = collection?.find((item) => item.id === bpId);
    if (!entry) return;
    if (bpAction === "edit-weight") editWeight(entry);
    if (bpAction === "edit-measure") editMeasure(entry);
    if (bpAction.startsWith("delete-")) {
      if (editingWeight === bpId) resetWeight();
      if (editingMeasure === bpId) resetMeasure();
      change(collection,{id:bpId,deleted:true},"Entry removed.");
    }
  });
  ["pointerover","focusin","click"].forEach((type) => section.addEventListener(type,(event) => {
    if (!event.target.dataset?.bpPoint) return;
    set(event.target.closest("#bpTrend") ? "bpTrendDetail" : "bpCorrelationPoint",event.target.dataset.bpPoint);
  }));
  async function exportPhotos() {
    const album = api.photoAlbum();
    const entries = await photoRequest("readonly", (store) => store.getAll());
    return entries.filter((entry) => (entry.album || "") === album);
  }

  async function stagePhotos(entries, album) {
    const db = await database();
    await new Promise((resolve, reject) => {
      const transaction = db.transaction("photos", "readwrite");
      transaction.oncomplete = resolve;
      transaction.onabort = () => reject(transaction.error);
      const store = transaction.objectStore("photos");
      entries.forEach((entry) => store.add({ ...entry, id: api.uid("bp-photo"), album }));
    });
  }

  async function discardAlbum(album) {
    const db = await database();
    await new Promise((resolve, reject) => {
      const transaction = db.transaction("photos", "readwrite");
      transaction.oncomplete = resolve;
      transaction.onabort = () => reject(transaction.error);
      const cursor = transaction.objectStore("photos").openCursor();
      cursor.onsuccess = () => {
        const entry = cursor.result;
        if (!entry) return;
        if ((entry.value.album || "") === album) entry.delete();
        entry.continue();
      };
    });
  }

  function refreshAlbum() {
    albumGeneration++;
    clearPhotos();
    profile = null;
  }

  return {render,exportPhotos,stagePhotos,discardAlbum,refreshAlbum,initialWeight};
};
