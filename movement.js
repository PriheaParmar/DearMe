window.createMovement = function createMovement(api) {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const isOpen = () => document.body.dataset.page === "movement" || !!document.querySelector("#todayQuick[open] #movementLogForm");
  const environments = {
    "Lavender Garden": ["#c2a5dc", "#76629b", "#595d77", "#dda9e1"],
    "Mountains": ["#abc1ca", "#59768b", "#436572", "#f1d7a5"],
    "Coastal Walk": ["#9bd2d9", "#468f9e", "#74886e", "#f0bf87"],
    "Midnight Park": ["#6673a8", "#3b456e", "#303b57", "#b8a9f2"],
    "Cherry Blossom": ["#eab5cb", "#946984", "#657b70", "#ffc7dc"],
    "Autumn Woodland": ["#e2a375", "#a46b56", "#745747", "#f0b85a"]
  };
  const actions = { walked: "Walk", walk: "Walk", ran: "Run", run: "Run", cycled: "Cycle", biked: "Cycle", cycle: "Cycle", exercised: "Exercise", exercise: "Exercise" };
  const sceneNodes = [$("movementMiniScene"), $("movementBigScene")];
  const dateFormat = new Intl.DateTimeFormat("en", { month: "short", day: "numeric" });
  const dayFormat = new Intl.DateTimeFormat("en", { weekday: "short" });
  const monthFormat = new Intl.DateTimeFormat("en", { month: "long", year: "numeric" });
  const dateObject = (date) => new Date(date + "T12:00:00");
  const kmText = (number) => String(Math.round(number * 100) / 100);
  const distance = (entry) => Math.max(0, Number(entry.km) || 0);
  let editId = null;
  let undo = null;
  let quickOpen = false;
  let formProfile = "";
  let lastDistance = null;
  let monthOffset = 0;

  function config(w) {
    w.config.movement = w.config.movement && typeof w.config.movement === "object" ? w.config.movement : {};
    return w.config.movement;
  }

  function timerSeconds(settings) {
    const timer = settings.timer || {};
    const elapsed = Math.max(0, Number(timer.seconds) || 0);
    return elapsed + (Number.isFinite(timer.started) ? Math.max(0, (Date.now() - timer.started) / 1000) : 0);
  }

  function renderTimer(settings = config(api.wellState())) {
    const seconds = Math.floor(timerSeconds(settings));
    $("movementElapsed").textContent = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60].map((part) => String(part).padStart(2, "0")).join(":");
    $("movementTimer").textContent = settings.timer?.started ? "Pause" : seconds ? "Resume" : "Start";
    $("movementUseTimer").disabled = !seconds;
    $("movementClearTimer").disabled = !seconds && !settings.timer?.started;
  }

  function gardenMarkup() {
    // Points follow the photographed trail at half the source image's resolution.
    const route = "M174 338C236 299 336 280 461 266C510 263 540 250 565 236C603 210 642 211 675 219C701 225 720 237 752 240C803 243 895 226 876 209C856 194 764 191 738 179C697 161 769 149 820 146C872 143 948 140 951 127C955 116 892 109 889 103C886 96 921 92 944 91";
    return `<svg class="movement-garden" viewBox="0 0 1086 362" aria-hidden="true">
      <image width="1086" height="362" href="public/art/movement-lavender-garden.webp"/>
      <rect class="movement-photo-light" width="1086" height="362"/>
      <path class="movement-route" d="${route}" fill="none"/>
      <ellipse class="movement-flag movement-garden-goal" cx="944" cy="91" rx="12" ry="3.5"/>
      <g class="movement-walker"><ellipse rx="17" ry="4.5" fill="#32263e" opacity=".32"/><image width="79" height="100" x="-39.5" y="-98"/></g>
    </svg>`;
  }

  function sceneMarkup(index, env) {
    if (env === "Lavender Garden") return gardenMarkup();
    const [far, mid, ground, flower] = environments[env];
    const ridges = {
      Mountains: "M0 164L94 60l42 44 95-84 100 98 83-56 106 105v58H0Z",
      "Coastal Walk": "M0 162Q110 85 225 142T520 139v94H0Z"
    };
    const ridge = ridges[env] || "M0 147Q91 47 194 111T380 109Q453 77 520 132v101H0Z";
    const details = {
      "Mountains": '<path d="M194 56l37-36 48 47-29-12-16 11-12-14Z M76 80l18-20 22 23-13-5-8 6-7-7Z" fill="#f6edf0" opacity=".93"/>',
      "Coastal Walk": '<path d="M0 144q98-18 183 6t170-2 167-7v26q-80 12-167 12t-170 1Q77 162 0 172Z" fill="#75bec7"/><path d="M6 155q93-13 180 8t168 0 161-7" fill="none" stroke="#e5f9ed" stroke-width="3" opacity=".7"/>',
      "Cherry Blossom": '<path class="movement-butterfly" d="M190 113l4-3 3 6-5 1zm80-20 5-2 2 4-4 3zm54 15 4-2 2 5-5 1z" fill="#ffe0e9"/>',
      "Autumn Woodland": '<path class="movement-butterfly" d="M100 177l13 4-6 6zm64 8 8-1-1 6zm242-1 12-5-3 8z" fill="#efaa59"/>'
    }[env] || "";
    const trees = [[28,158,.8],[111,147,.68],[415,143,.88],[487,178,1.05]];
    const path = "M35 196C96 201 106 162 175 173S248 206 310 177 403 151 480 158";
    return `<svg viewBox="0 0 520 225" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id="movementSky${index}" x2="0" y2="1"><stop class="movement-sky-top"/><stop offset="1" class="movement-sky-bottom"/></linearGradient>
        <linearGradient id="movementGround${index}" x2="0" y2="1"><stop stop-color="${mid}"/><stop offset="1" stop-color="${ground}"/></linearGradient>
        <linearGradient id="movementRidge${index}" x2=".25" y2="1"><stop stop-color="${far}"/><stop offset="1" stop-color="${mid}"/></linearGradient>
        <radialGradient id="movementLeaves${index}" cx="34%" cy="19%" r="78%"><stop stop-color="${env === "Cherry Blossom" ? flower : far}"/><stop offset="1" stop-color="${ground}"/></radialGradient>
        <linearGradient id="movementGravel${index}" x2=".1" y2="1"><stop stop-color="#ece0c6"/><stop offset="1" stop-color="#bbaa90"/></linearGradient>
      </defs>
      <path fill="url(#movementSky${index})" d="M0 0h520v225H0z"/>
      <circle class="movement-sun" cx="386" cy="62" r="27"/>
      <path class="movement-stars" d="M41 28h2m80 30h2m68-33h2m59 50h2m182-31h2m52 24h2m-175-54h2" stroke="#fff8de" stroke-width="2" stroke-linecap="round"/>
      <path d="${ridge}" fill="url(#movementRidge${index})"/>
      <path d="M0 141Q75 114 168 149T315 133Q422 102 520 149V225H0Z" fill="${mid}"/>
      ${details}
      <path d="M0 179Q112 145 227 169T397 162Q482 153 520 180V225H0Z" fill="url(#movementGround${index})"/>
      <path class="movement-route" d="${path}" fill="none" stroke="#463b47" stroke-opacity=".32" stroke-width="14" stroke-linecap="round"/>
      <path class="movement-route-surface" d="${path}" fill="none" stroke="url(#movementGravel${index})" stroke-width="11" stroke-linecap="round"/>
      <path class="movement-route-grain" d="${path}" fill="none" stroke="#f4ecdb" stroke-width="2" stroke-opacity=".49" stroke-dasharray="1 5 2 7 1 4" stroke-linecap="round"/>
      <g class="movement-plants">${trees.map(([x,y,scale]) => `<g transform="translate(${x} ${y}) scale(${scale})"><g class="movement-tree"><ellipse cy="1" rx="15" ry="3" fill="#25263a" opacity=".3"/><path d="M-2 0v-27h4V0" fill="#5b4550"/><path d="M-19-23q-5-5 1-11-1-10 10-12 9-9 17 1 9 1 10 11 6 9-1 12-3 8-18 7-15 2-19-8" fill="url(#movementLeaves${index})"/><path d="M-10-29q-2-10 10-15m-11 21q12-6 23-2" fill="none" stroke="${far}" stroke-width="3" stroke-opacity=".28" stroke-linecap="round"/></g></g>`).join("")}
      ${Array.from({length:14},(_,i) => `<g transform="translate(${16+i*37} ${207+i%3*5})"><g class="movement-flower" style="--flower-delay:${-i*.22}s"><path d="M0 0v-8" stroke="#466259"/><circle cy="-8" r="3" fill="${flower}"/><circle cy="-8" r="1" fill="#fff2b2"/></g></g>`).join("")}
      </g>
      <g class="movement-butterfly" transform="translate(225 128)"><path fill="${flower}" d="M0 2c-12-10-14 0 0 3 14-3 12-13 0-3Z"/></g>
      <g class="movement-flag" transform="translate(480 158)"><path d="M0 0v-27" stroke="#392d48" stroke-width="2"/><path d="M1-27l21 6-21 6Z" fill="${flower}"/></g>
      <g class="movement-walker"><ellipse rx="11" ry="3.5" fill="#32263e" opacity=".32"/><image width="49" height="63" x="-24.5" y="-61"/></g>
    </svg>`;
  }

  function renderScenes(env, progress) {
    const garden = env === "Lavender Garden";
    sceneNodes.forEach((host, i) => {
      if (host.dataset.environment !== env) {
        host.innerHTML = sceneMarkup(i, env);
        host.dataset.environment = env;
        delete host.dataset.progress;
      }
      const route = host.querySelector(".movement-route");
      const walker = host.querySelector(".movement-walker");
      const portrait = api.profile() === "tany" ? "tany-stand.png" : "poppy-running.webp";
      walker.querySelector("image").setAttribute("href", "public/art/" + portrait);
      let length;
      try { length = route.getTotalLength(); } catch { return; }
      const position = (ratio) => {
        const point = route.getPointAtLength(length * ratio);
        const scale = garden ? ` scale(${1 - ratio * .67})` : "";
        return `translate(${point.x}px, ${point.y - 3}px)${scale}`;
      };
      const previous = Number(host.dataset.progress ?? progress);
      walker.style.transform = position(progress);
      if (previous !== progress) {
        walker.getAnimations?.().forEach((effect) => effect.cancel());
        if (!api.reduced() && walker.animate) {
          const steps = garden ? 36 : 16;
          walker.animate(Array.from({length:steps + 1},(_,frame) => ({
            transform: position(previous + (progress - previous) * frame / steps) + ` translateY(${frame % 2 ? -3 : 0}px)`
          })), { duration: 880, easing: "ease-out" });
        }
      }
      host.dataset.progress = progress;
    });
    updateLighting();
  }

  function updateLighting() {
    const hour = new Date().getHours();
    const light = hour < 6 || hour >= 20 ? "night" : hour < 11 ? "morning" : hour < 17 ? "afternoon" : "evening";
    sceneNodes.forEach((host) => {
      const next = host.dataset.environment === "Midnight Park" ? "night" : light;
      if (host.dataset.light !== next) host.dataset.light = next;
    });
  }

  function renderHistory(entries) {
    const host = $("movementHistory");
    host.replaceChildren();
    if (!entries.length) { host.textContent = "No activities logged."; return; }
    entries.slice().sort((a,b) => String(b.date).localeCompare(String(a.date))).forEach((entry) => {
      const row = document.createElement("div");
      row.className = "movement-history-row";
      const text = document.createElement("span");
      text.textContent = [entry.date, entry.type || "Activity", entry.km ? kmText(distance(entry)) + " km" : "", entry.min ? kmText(entry.min) + " min" : "", entry.steps ? entry.steps + " steps" : "", entry.note].filter(Boolean).join(" · ");
      row.append(text);
      for (const label of ["Edit", "Remove"]) {
        const button = document.createElement("button");
        button.type = "button"; button.className = "btn btn-secondary btn-small"; button.textContent = label;
        button.onclick = () => label === "Edit" ? editEntry(entry) : mutate("Activity removed.", (w) => { w.logs.move = w.logs.move.filter((item) => item.id !== entry.id); });
        row.append(button);
      }
      host.append(row);
    });
  }

  function renderStats(entries, settings) {
    const today = api.today(), date = dateObject(today);
    const mondayOffset = (date.getDay() + 6) % 7;
    const byDate = new Map();
    entries.forEach((entry) => byDate.set(entry.date, (byDate.get(entry.date) || 0) + distance(entry)));
    const week = Array.from({length:7},(_,i) => api.shiftDate(today, i - mondayOffset));
    const weekly = week.reduce((sum, key) => sum + (byDate.get(key) || 0), 0);
    $("movementWeeklyTotal").textContent = kmText(weekly) + " / " + (settings.weekly || 15) + " km";
    const largest = Math.max(1, ...week.map((key) => byDate.get(key) || 0));
    $("movementTrend").innerHTML = week.map((key) => {
      const km = byDate.get(key) || 0, label = dayFormat.format(dateObject(key));
      return `<div aria-label="${label}: ${kmText(km)} km"><span>${kmText(km)}</span><i style="--bar:${Math.round(100*km/largest)}%"></i><span>${label}</span></div>`;
    }).join("");
    const displayMonth = new Date(date.getFullYear(), date.getMonth() + monthOffset, 1, 12);
    $("movementMonth").textContent = monthFormat.format(displayMonth);
    const days = new Date(displayMonth.getFullYear(),displayMonth.getMonth()+1,0).getDate();
    const firstOffset = (displayMonth.getDay()+6)%7;
    const prefix = displayMonth.getFullYear() + "-" + String(displayMonth.getMonth()+1).padStart(2,"0") + "-";
    $("movementNextMonth").disabled = monthOffset >= 0;
    $("movementHeatmap").innerHTML = "<span></span>".repeat(firstOffset) + Array.from({length:days},(_,i) => {
      const key = prefix + String(i+1).padStart(2,"0");
      const km = byDate.get(key) || 0;
      const label = dateFormat.format(dateObject(key)) + ": " + kmText(km) + " km";
      return `<span data-level="${Math.min(4,Math.ceil(km))}" title="${label}" aria-label="${label}">${i+1}</span>`;
    }).join("");
    const total = entries.reduce((sum, entry) => sum + distance(entry), 0);
    const next = [5,10,25,50,100,250,500,1000].find((milestone) => milestone > total);
    $("movementMilestone").textContent = kmText(total) + " km total" + (next ? " · Next milestone: " + next + " km" : " · 1,000 km milestone reached");
  }

  function render(w) {
    const settings = config(w);
    const today = api.today();
    const km = w.logs.move.filter((entry) => entry.date === today).reduce((sum,entry) => sum+distance(entry),0);
    const goal = w.config.targets.runKm;
    const ratio = Math.min(1,km/goal);
    const env = Object.hasOwn(environments, settings.environment) ? settings.environment : "Lavender Garden";
    renderScenes(env,ratio);
    const progress = kmText(km) + " / " + kmText(goal) + " km today";
    $("movementMiniProgress").textContent = progress;
    $("movementPageProgress").textContent = progress;
    if (lastDistance !== null && lastDistance < goal && km >= goal && !api.reduced()) {
      sceneNodes.forEach((host) => host.querySelector(".movement-flag").animate?.([{opacity:1},{opacity:.3},{opacity:1}],{duration:240,iterations:3}));
    }
    lastDistance = km;
    if (!isOpen()) return;
    if (formProfile !== api.profile()) {
      formProfile = api.profile();
      resetForm();
      status("");
      undo = null;
      $("movementUndo").hidden = true;
    }
    $("movementEnvironment").value = env;
    $("movementDaily").value = goal;
    $("movementWeekly").value = settings.weekly || 15;
    const anchor = $("movementAnchor");
    anchor.replaceChildren(new Option("None", ""), ...api.anchors().map((item) => new Option(item.title, item.id)));
    anchor.value = settings.anchor || "";
    if (anchor.selectedIndex < 0) anchor.value = "";
    renderHistory(w.logs.move);
    renderStats(w.logs.move,settings);
    renderTimer(settings);
    const presetHost = $("movementPresets");
    presetHost.replaceChildren();
    const presets = [["Walk",1,0],["Run",3,0],...(Array.isArray(settings.presets) ? settings.presets : [])];
    presets.filter((preset) => Array.isArray(preset) && typeof preset[0] === "string").forEach(([type,km,minutes,custom]) => {
      const btn = document.createElement("button");
      btn.type = "button"; btn.className = "chip-btn";
      btn.textContent = (custom || type) + " " + (km ? km + " km" : minutes + " min");
      btn.onclick = () => fillActivity({type, km, min:minutes, custom});
      presetHost.append(btn);
    });
  }

  function status(message) { $("movementStatus").textContent = message; }

  function mutate(message, change) {
    const w = api.wellState();
    const profile = api.profile();
    const before = JSON.parse(JSON.stringify({ logs:w.logs.move, km:w.config.targets.runKm, settings:config(w) }));
    change(w);
    const changedLogs = JSON.stringify(before.logs) !== JSON.stringify(w.logs.move);
    const changedKm = before.km !== w.config.targets.runKm;
    const currentSettings = config(w);
    const changedSettings = [...new Set([...Object.keys(before.settings), ...Object.keys(currentSettings)])]
      .filter((key) => JSON.stringify(before.settings[key]) !== JSON.stringify(currentSettings[key]));
    const saved = api.persist();
    api.refresh();
    status(saved ? message : "Changes are unsaved. See the storage notice.");
    undo = () => {
      if (profile !== api.profile()) return;
      const current = api.wellState();
      if (changedLogs) current.logs.move = before.logs;
      if (changedKm) current.config.targets.runKm = before.km;
      const settings = config(current);
      changedSettings.forEach((key) => {
        if (Object.hasOwn(before.settings, key)) settings[key] = before.settings[key];
        else delete settings[key];
      });
      const saved = api.persist(); api.refresh(); status(saved ? "Change undone." : "Undo is unsaved. See the storage notice.");
    };
    $("movementUndo").hidden = false;
  }

  function typeChanged() {
    const custom = $("movementType").value === "Custom";
    $("movementCustomLabel").hidden = !custom;
    $("movementCustomName").required = custom;
  }

  function fillActivity(entry) {
    const select = $("movementType");
    const type = entry.type || "Walk";
    const standard = [...select.options].some((option) => option.value === type);
    select.value = standard ? type : "Custom";
    $("movementCustomName").value = entry.custom || (standard ? "" : type);
    $("movementKm").value = entry.km || "";
    $("movementMinutes").value = entry.seconds ? entry.seconds / 60 : entry.min || "";
    typeChanged();
  }

  function resetForm() {
    editId = null;
    $("movementLogForm").reset();
    $("movementDate").value = api.today();
    $("movementLogTitle").textContent = "Log activity";
    $("movementSave").textContent = "Log activity";
    $("movementCancelEdit").hidden = true;
    typeChanged();
  }

  function editEntry(entry) {
    editId = entry.id;
    fillActivity(entry);
    $("movementDate").value = entry.date || api.today();
    $("movementNote").value = entry.note || "";
    $("movementLogTitle").textContent = "Edit activity";
    $("movementSave").textContent = "Save changes";
    $("movementCancelEdit").hidden = false;
    $("movementType").focus();
  }

  function readActivity() {
    const type = $("movementType").value;
    const custom = $("movementCustomName").value.trim();
    const km = Number($("movementKm").value);
    const min = Number($("movementMinutes").value);
    if (!(km > 0 || min > 0) || !Number.isFinite(km + min) || km < 0 || km > 10000 || min < 0 || min > 10080 || (type === "Custom" && !custom)) return null;
    return { type, custom, km, min };
  }

  function open(quick = false) {
    quickOpen = quick;
    api.navigate("movement");
  }

  function enter() {
    $("movementDate").max = api.today();
    $("movementPhrase").value = "";
    status(""); undo = null; $("movementUndo").hidden = true;
    resetForm();
    render(api.wellState());
    if (quickOpen) $("movementPhrase").focus({ preventScroll: true });
    quickOpen = false;
  }

  $("movementEnvironment").replaceChildren(...Object.keys(environments).map((name) => new Option(name)));
  $("movementOpen").onclick = () => open();
  $("movementQuick").onclick = () => open(true);
  $("movementClose").onclick = () => api.navigate("care");
  $("movementPrevMonth").onclick = () => { monthOffset--; renderStats(api.wellState().logs.move, config(api.wellState())); };
  $("movementNextMonth").onclick = () => { monthOffset = Math.min(0, monthOffset + 1); renderStats(api.wellState().logs.move, config(api.wellState())); };
  $("movementAnchor").onchange = (event) => {
    const anchor = event.target.value;
    mutate(anchor ? "Anchor linked to your daily distance goal." : "Anchor unlinked.", (w) => { config(w).anchor = anchor; });
  };
  $("movementType").onchange = typeChanged;
  $("movementCancelEdit").onclick = resetForm;
  $("movementUndo").onclick = () => { undo?.(); undo = null; $("movementUndo").hidden = true; };
  $("movementEnvironment").onchange = (event) => {
    const w = api.wellState(); config(w).environment = event.target.value;
    api.persist(); render(w);
  };
  $("movementParseForm").onsubmit = (event) => {
    event.preventDefault();
    const phrase = $("movementPhrase").value.trim().toLowerCase();
    const action = phrase.match(/^([a-z]+)/)?.[1];
    const km = Number(phrase.match(/(\d+(?:[.,]\d+)?)\s*(?:km\b|kilomet(?:er|re)s?\b)/)?.[1]?.replace(",", ".")) || 0;
    const minutes = Number(phrase.match(/(\d+(?:[.,]\d+)?)\s*(?:min\b|minutes?\b)/)?.[1]?.replace(",", ".")) || 0;
    const hours = Number(phrase.match(/(\d+(?:[.,]\d+)?)\s*(?:h\b|hours?\b)/)?.[1]?.replace(",", ".")) || 0;
    if (!actions[action] || (!km && !minutes && !hours)) { status("Try “Walked 2.5 km in 30 minutes” or enter details below."); return; }
    fillActivity({type:actions[action],km,min:minutes+hours*60}); status("Review the details, then log your activity.");
  };
  $("movementLogForm").onsubmit = (event) => {
    event.preventDefault();
    const entry = readActivity(), date = $("movementDate").value;
    if (!entry || !api.validDate(date) || date > api.today()) { status("Enter a valid date and a distance or duration."); return; }
    const fields = { kind:"move", type:entry.type === "Custom" ? entry.custom : entry.type, km:entry.km, min:entry.min, seconds:Math.round(entry.min*60), date, note:$("movementNote").value.trim() };
    const duplicate = api.wellState().logs.move.some((item) =>
      item.id !== editId && item.date === fields.date && item.at === api.nowHM() && item.type === fields.type &&
      item.km === fields.km && item.min === fields.min && (item.note || "") === fields.note);
    if (duplicate && !window.confirm("A matching activity was just logged. Add another entry?")) return;
    mutate(editId ? "Activity updated." : "Activity logged.", (w) => {
      const existing = w.logs.move.find((item) => item.id === editId);
      if (existing) Object.assign(existing, fields);
      else w.logs.move.push({ ...fields, id:api.uid("mv"), at:api.nowHM() });
    });
    resetForm();
  };
  $("movementSavePreset").onclick = () => {
    const entry = readActivity();
    if (!entry) { status("Enter an activity and distance or duration first."); return; }
    const preset = [entry.type,entry.km,entry.min,entry.custom];
    const existing = config(api.wellState()).presets || [];
    if (existing.some((item) => JSON.stringify(item) === JSON.stringify(preset))) { status("Preset already saved."); return; }
    mutate("Preset saved.", (w) => { config(w).presets = [...existing, preset]; });
  };
  $("movementGoalsForm").onsubmit = (event) => {
    event.preventDefault();
    const daily = Number($("movementDaily").value), weekly = Number($("movementWeekly").value);
    if (daily < .1 || daily > 200 || weekly < .1 || weekly > 1400) return;
    mutate("Goals saved.", (w) => { w.config.targets.runKm = daily; config(w).weekly = weekly; });
  };
  $("movementTimer").onclick = () => {
    const settings = config(api.wellState());
    settings.timer = { seconds:timerSeconds(settings), started:settings.timer?.started ? null : Date.now() };
    api.persist(); renderTimer(settings);
  };
  $("movementUseTimer").onclick = () => {
    const settings = config(api.wellState());
    const seconds = Math.floor(timerSeconds(settings));
    settings.timer = { seconds, started:null };
    $("movementMinutes").value = seconds/60;
    api.persist(); renderTimer(settings); status("Timer duration copied. Log it when you’re ready.");
  };
  $("movementClearTimer").onclick = () => {
    const settings = config(api.wellState());
    delete settings.timer; api.persist(); renderTimer(settings);
  };
  setInterval(() => {
    if (isOpen()) renderTimer();
    updateLighting();
  }, 1000);
  return {render, enter};
};
