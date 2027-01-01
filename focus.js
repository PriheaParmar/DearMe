window.createFocusGarden = function createFocusGarden(api) {
  const el = (id) => document.getElementById(id);
  const setup = el("focusGardenSetup");
  const actions = el("focusGardenActions");
  const minutes = el("focusGardenMinutes");
  const plans = el("focusGardenPlan");
  const pause = el("focusGardenPause");
  const scene = el("focusGardenScene");
  const full = el("focusFullscreen");
  const fullSetup = el("focusFullSetup");
  const fullActions = el("focusFullActions");
  const fullMinutes = el("focusFullMinutes");
  const fullPlans = el("focusFullPlan");
  const fullPause = el("focusFullPause");
  const company = el("focusGardenCompany");
  const fullCompany = el("focusFullCompany");
  const defaultTarget = 25 * 60 * 1000;
  const deskImages = {
    poppy: "public/art/focus-desk-poppy.webp",
    tany: "public/art/focus-desk-tany.webp",
    together: "public/art/focus-desk-together.webp"
  };
  let lastPlans = "", lastHistory = "", lastFullPlans = "", lastFullHistory = "";
  let returnFocus = null;

  const driftingWeather = Array.from({ length: 26 }, (_, index) => {
    const x = (index * 43 + 11) % 100;
    return `<i style="--x:${x}%;--still-y:${(index * 37 + 8) % 95}%;--travel:${24 + index % 6 * 11}px;--delay:${-(index * 1.17 % 8)}s;--speed:${1 + (index % 7) * .2}"></i>`;
  }).join("");
  for (const world of document.querySelectorAll("[data-focus-world]")) {
    world.dataset.scene = api.profile();
    world.innerHTML = `<div class="focus-art">
      <img class="focus-room" src="${deskImages[world.dataset.scene]}" alt="" loading="lazy" draggable="false">
      <div class="focus-window-weather">${driftingWeather}</div>
      <div class="focus-room-glow"></div>
      <img class="focus-vine focus-vine-near" src="public/art/focus-vine.webp" alt="" loading="lazy" draggable="false">
      <img class="focus-vine focus-vine-far" src="public/art/focus-vine.webp" alt="" loading="lazy" draggable="false">
      <div class="focus-air"><i></i><i></i><i></i><i></i></div>
    </div>`;
  }

  const visible = () => !document.hidden && (!full.hidden || document.body.dataset.page === "focus");
  const atmosphere = window.createFocusAtmosphere(visible, () => api.timer()?.running === false);

  function formatTime(ms) {
    const seconds = Math.ceil(Math.max(0, ms) / 1000);
    return String(Math.floor(seconds / 60)).padStart(2,"0") + ":" + String(seconds % 60).padStart(2,"0");
  }

  function shortDuration(ms) {
    const seconds = Math.floor(ms / 1000);
    const mins = Math.floor(seconds / 60);
    return mins >= 60 ? Math.floor(mins / 60) + " h " + (mins % 60) + " min" : mins ? mins + " min" : seconds + " sec";
  }

  function render() {
    const status = api.timer();
    const other = !!(status && status.other);
    const active = status && !status.other ? status : null;
    const today = api.today();
    const profile = api.profile();
    const all = api.history().filter((entry) => entry.who === profile && entry.ms > 0);
    const saved = all.reduce((sum,entry) => sum + entry.ms,0);
    const last = all.at(-1);
    const recent = last?.date === today ? last : null;
    const elapsed = active ? active.elapsed : recent?.ms || 0;
    const goal = active?.target ?? recent?.target;
    const target = Number.isFinite(goal) && goal > 0 ? goal : defaultTarget;
    const colour = Math.min(1, Math.max(0, elapsed / target));
    const saturation = .76 + .24 * colour;
    const stageText = colour >= 1 ? "Full colour" : colour > 0 ? Math.min(99, Math.round(saturation * 100)) + "% colour" : "Soft colour";
    const state = active ? (active.running ? "running" : "paused") : "idle";
    if (active && company.value !== active.company) company.value = fullCompany.value = active.company;
    const studyMode = active?.company || company.value;
    const desk = studyMode === "together" ? "together" : profile;
    for (const surface of [scene, full]) {
      surface.style.setProperty("--focus-color", colour.toFixed(4));
      surface.style.setProperty("--focus-saturation", saturation.toFixed(4));
      surface.dataset.state = state;
      const world = surface.querySelector("[data-focus-world]");
      if (world.dataset.scene !== desk) {
        world.dataset.scene = desk;
        world.querySelector(".focus-room").src = deskImages[desk];
      }
    }
    el("focusGardenStage").textContent = stageText;
    el("focusFullStage").textContent = stageText;
    const studying = studyMode === "together" ? "Poppy and Tany studying together." : (profile === "tany" ? "Tany" : "Poppy") + " studying at the desk.";
    scene.setAttribute("aria-label", studying + " " + atmosphere.weatherLabel() + " outside. " + stageText + ".");
    atmosphere.syncPlayback();
    const sessionTitle = active?.title || (active ? "Focus session" : "Make time to focus");
    el("focusGardenSession").textContent = sessionTitle;
    el("focusFullSession").textContent = sessionTitle;
    const selectedPlan = api.plans().find((plan) => plan.id === plans.value);
    const previewMs = selectedPlan ? api.duration(selectedPlan) * 60000 : Number(minutes.value) * 60000;
    el("focusGardenClock").textContent = formatTime(active ? active.target - active.elapsed : previewMs);
    const selectedFullPlan = api.plans().find((plan) => plan.id === fullPlans.value);
    const fullPreviewMs = selectedFullPlan ? api.duration(selectedFullPlan) * 60000 : Number(fullMinutes.value) * 60000;
    el("focusFullClock").textContent = formatTime(active ? active.target - active.elapsed : fullPreviewMs);
    const todayTotal = all.filter((entry) => entry.date === today).reduce((sum,entry) => sum + entry.ms,0);
    const statusText = other ? "The other profile has a session open." : active ?
      (active.running ? "Focusing" : "Paused") + " · " + shortDuration(active.elapsed) + " elapsed" : todayTotal ? shortDuration(todayTotal) + " focused today" : "Your room gains colour as you focus.";
    el("focusGardenStatus").textContent = statusText;
    el("focusFullStatus").textContent = statusText;
    setup.hidden = !!status;
    actions.hidden = !active;
    fullSetup.hidden = !!status;
    fullActions.hidden = !active;
    pause.textContent = active?.running ? "Pause" : "Resume";
    fullPause.textContent = active?.running ? "Pause" : "Resume";
    minutes.disabled = !!selectedPlan;
    fullMinutes.disabled = !!selectedFullPlan;

    const available = api.plans();
    const planKey = JSON.stringify(available.map(({id,title}) => [id,title]));
    if (lastPlans !== planKey) {
      const selected = plans.value;
      plans.replaceChildren(new Option("No plan",""), ...available.map((plan) => new Option(plan.title,plan.id)));
      if (available.some((plan) => plan.id === selected)) plans.value = selected;
      lastPlans = planKey;
    }
    if (lastFullPlans !== planKey) {
      const selected = fullPlans.value;
      fullPlans.replaceChildren(new Option("No plan",""), ...available.map((plan) => new Option(plan.title,plan.id)));
      if (available.some((plan) => plan.id === selected)) fullPlans.value = selected;
      lastFullPlans = planKey;
    }

    const historyKey = JSON.stringify([api.profile(),all.length,saved,api.today()]);
    if (historyKey !== lastHistory) {
      lastHistory = historyKey;
      const list = el("focusGardenHistory");
      list.replaceChildren();
      for (const entry of all.slice(-5).reverse()) {
        const row = document.createElement("li");
        const date = document.createElement("span");
        date.textContent = entry.date === api.today() ? "Today" : new Date(entry.date + "T12:00").toLocaleDateString(undefined,{day:"numeric",month:"short"});
        const time = document.createElement("strong");
        time.textContent = shortDuration(entry.ms);
        row.append(date,time);
        list.append(row);
      }
      if (!all.length) {
        const row = document.createElement("li");
        row.textContent = "Finished sessions will appear here.";
        list.append(row);
      }
      const last = all.slice(-1)[0];
      const fullHistory = last ? "Last session " + shortDuration(last.ms) : "";
      if (lastFullHistory !== fullHistory) {
        lastFullHistory = fullHistory;
        el("focusFullHistory").textContent = fullHistory;
      }
    }
  }

  function focusable() {
    return [...full.querySelectorAll("button, select, input, a[href]")].filter((node) => !node.disabled && node.getClientRects().length);
  }

  function openFullscreen() {
    if (!full.hidden) return;
    returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    // Carry the choices made on the Focus page into the focus space.
    if ([...fullMinutes.options].some((option) => option.value === minutes.value)) fullMinutes.value = minutes.value;
    if ([...fullPlans.options].some((option) => option.value === plans.value)) fullPlans.value = plans.value;
    full.hidden = false;
    document.documentElement.classList.add("focus-full-open");
    render();
    try {
      const request = full.requestFullscreen?.({ navigationUI: "hide" });
      if (request && typeof request.catch === "function") request.catch(() => {});
    } catch (error) {}
    const target = fullSetup.hidden ? fullPause : fullSetup.querySelector('button[type="submit"]');
    requestAnimationFrame(() => target?.focus({ preventScroll: true }));
  }

  function closeFullscreen() {
    if (full.hidden) return;
    full.hidden = true;
    document.documentElement.classList.remove("focus-full-open");
    atmosphere.syncPlayback();
    if (document.fullscreenElement) {
      try {
        const exit = document.exitFullscreen();
        if (exit && typeof exit.catch === "function") exit.catch(() => {});
      } catch (error) {}
    }
    const back = returnFocus && returnFocus.isConnected ? returnFocus : document.querySelector(".today-focus-card, #focusOpenFull");
    returnFocus = null;
    back?.focus?.({ preventScroll: true });
  }

  setup.addEventListener("change",render);
  company.addEventListener("change", () => { fullCompany.value = company.value; });
  setup.addEventListener("submit",(event) => {
    event.preventDefault();
    api.action("start",plans.value || null,Number(minutes.value),company.value);
    render();
    if (!actions.hidden) pause.focus();
  });
  pause.addEventListener("click",() => { api.action(api.timer()?.running ? "pause" : "resume"); render(); });
  el("focusGardenStop").addEventListener("click",() => { api.action("stop"); render(); setup.querySelector('button[type="submit"]').focus(); });

  fullSetup.addEventListener("change",render);
  fullCompany.addEventListener("change", () => { company.value = fullCompany.value; });
  fullSetup.addEventListener("submit",(event) => {
    event.preventDefault();
    api.action("start",fullPlans.value || null,Number(fullMinutes.value),fullCompany.value);
    render();
    if (!fullActions.hidden) fullPause.focus();
  });
  fullPause.addEventListener("click",() => { api.action(api.timer()?.running ? "pause" : "resume"); render(); });
  el("focusFullStop").addEventListener("click",() => { api.action("stop"); render(); fullSetup.querySelector('button[type="submit"]')?.focus({ preventScroll: true }); });
  el("focusFullExit").addEventListener("click",closeFullscreen);
  el("focusOpenFull")?.addEventListener("click",openFullscreen);
  full.addEventListener("keydown",(event) => {
    if (event.key !== "Tab") return;
    const items = focusable();
    if (!items.length) return;
    const first = items[0], last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  });
  document.addEventListener("keydown",(event) => {
    if (event.key === "Escape" && !full.hidden) { event.preventDefault(); closeFullscreen(); }
  });
  document.addEventListener("fullscreenchange",() => {
    // Leaving the browser's fullscreen view (for example with Esc) also closes the focus space.
    if (!document.fullscreenElement && !full.hidden) closeFullscreen();
  });

  window.addEventListener("hashchange", () => queueMicrotask(atmosphere.syncPlayback));
  setInterval(() => {
    if (visible()) render();
    else atmosphere.syncPlayback();
  }, 500);
  return {render, openFullscreen, closeFullscreen, isFullscreenOpen: () => !full.hidden};
};
