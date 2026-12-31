window.DearMeOnboarding = (() => {
  "use strict";

  const profiles = { poppy: "Poppy", tany: "Tanishk" };
  const coupleSpace = "https://dear-me-couple.mintyhyssop256.chatgpt.site";
  const activities = [
    { id: "wake", label: "Wake up", time: "07:00", icon: "i-sun" },
    { id: "brush", label: "Brush teeth", time: "07:10", after: 10, icon: "i-sparkles" },
    { id: "bath", label: "Bath or shower", time: "07:30", after: 30, icon: "i-droplet" },
    { id: "lunch", label: "Lunch", time: "12:30", icon: "i-utensils" },
    { id: "dinner", label: "Dinner", time: "19:30", icon: "i-utensils" },
    { id: "bed", label: "Bedtime", time: "22:30", icon: "i-moon" }
  ];
  const anchors = [
    { id: "water", title: "Water before coffee", icon: "i-droplet" },
    { id: "stretch", title: "Stretch for 5 minutes", icon: "i-sun" },
    { id: "read", title: "Read 10 pages", icon: "i-book" },
    { id: "walk", title: "Take a short walk", icon: "i-leaf" },
    { id: "pause", title: "A quiet minute", icon: "i-heart" },
    { id: "winddown", title: "Put the phone away before bed", icon: "i-moon" }
  ];
  const isProfile = (profile) => profile === "poppy" || profile === "tany";
  const validTime = (time) => typeof time === "string" && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time);
  const validDate = (date) => typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date);
  const cleanName = (name) => typeof name === "string" ? name.trim().replace(/\s+/g, " ").slice(0, 36) : "";
  const minutes = (time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
  const hm = (value) => String(Math.floor(value / 60)).padStart(2, "0") + ":" + String(value % 60).padStart(2, "0");
  const icon = (name) => `<svg class="ico" aria-hidden="true"><use href="#${name}"></use></svg>`;

  function sanitize(value) {
    if (!value || !isProfile(value.profile)) return null;
    const routine = {};
    for (const { id, after } of activities) {
      const item = value.routine?.[id];
      if (!validTime(item?.time)) continue;
      routine[id] = { time: item.time };
      if (after && Number.isInteger(item.afterWake) && item.afterWake >= 0 && item.afterWake <= 180) {
        routine[id].afterWake = item.afterWake;
      }
    }
    const completed = {};
    for (const [date, list] of Object.entries(value.completed || {})) {
      if (!validDate(date) || !Array.isArray(list)) continue;
      const known = activities.filter(({ id }) => list.includes(id)).map(({ id }) => id);
      if (known.length) completed[date] = known;
    }
    const override = value.override;
    return {
      profile: value.profile,
      name: cleanName(value.name) || profiles[value.profile],
      routine,
      weekendWake: validTime(value.weekendWake) && routine.wake ? value.weekendWake : "",
      completed,
      override: validDate(override?.date) && validTime(override.wake) && routine.wake
        ? { date: override.date, wake: override.wake } : null
    };
  }

  function scheduled(setup, date, weekday) {
    if (!setup) return [];
    const wake = setup.override?.date === date ? setup.override.wake
      : ((weekday === 0 || weekday === 6) && setup.weekendWake) || setup.routine.wake?.time;
    return activities.filter(({id}) => setup.routine[id]).map((activity) => {
      const item = setup.routine[activity.id];
      const fromWake = wake && item.afterWake != null ? minutes(wake) + item.afterWake : null;
      const time = activity.id === "wake" ? wake
        : fromWake != null && fromWake < 1440 ? hm(fromWake) : item.time;
      return { ...activity, time, relative: fromWake != null && fromWake < 1440 };
    }).sort((a, b) => a.time.localeCompare(b.time));
  }

  function inviteUrl(text) {
    try {
      const url = new URL(text.trim());
      const codes = url.searchParams.getAll("code");
      if (url.origin === coupleSpace && url.pathname === "/join" && !url.username && !url.password &&
          codes.length === 1 && /^[a-f0-9]{64}$/i.test(codes[0])) {
        return coupleSpace + "/join?code=" + codes[0];
      }
    } catch { /* An invalid link can be corrected in the form. */ }
    return "";
  }

  function create(api) {
    const el = (id) => document.getElementById(id);
    const dialog = el("onboarding");
    const form = el("onboardingForm");
    const roles = el("onboardingRoles");
    const name = el("onboardingName");
    const panels = Array.from(form.querySelectorAll("[data-setup-step]"));
    const steps = ["Make yourself at home", "My usual day", "Make it yours"];
    const routineFields = el("onboardingRoutine");
    const adjustment = el("dailyRoutineAdjust");
    const wakeField = el("dailyWakeToday");
    const customAnchors = el("onboardingCustomAnchors");
    const addAnchor = el("onboardingAddAnchor");
    let step = 0, editing = false, initialized = false, returnFocus;

    routineFields.innerHTML = activities.map(({ id, label, time, after }) =>
      `<div class="setup-routine-row" data-setup-activity="${id}">
        <label class="setup-check"><input name="${id}" type="checkbox"><span>${label}</span></label>
        <div class="setup-routine-time">
          ${after ? `<select name="${id}Mode" aria-label="${label} timing"><option value="wake">After waking</option><option value="time">Set time</option></select>` : ""}
          <input type="time" name="${id}Time" aria-label="${label} time" value="${time}">
          ${after ? `<label class="setup-offset"><input type="number" name="${id}After" min="0" max="180" step="1" value="${after}" aria-label="Minutes after waking for ${label}"><span>min after waking</span></label>` : ""}
        </div>
      </div>`).join("");
    el("onboardingAnchors").innerHTML = anchors.map(({ id, title, icon: glyph }) =>
      `<label class="setup-anchor"><input type="checkbox" value="${id}"><span>${icon(glyph)}${title}</span></label>`).join("");

    const field = (key) => form.elements.namedItem(key);
    const showIssue = (message = "") => { el("onboardingIssue").textContent = message; };
    const selected = () => editing ? api.profile() : field("profile").value;

    function refreshRole() {
      const profile = selected();
      if (!isProfile(profile)) return;
      dialog.dataset.theme = profile;
      name.placeholder = profiles[profile];
      el("onboardingPartner").textContent = "Invite " + profiles[profile === "poppy" ? "tany" : "poppy"];
    }

    function routineFromForm() {
      const routine = {};
      for (const { id, after } of activities) {
        if (!field(id).checked) continue;
        const time = field(id + "Time").value;
        const relative = after && field("wake").checked && field(id + "Mode").value === "wake";
        routine[id] = { time: validTime(time) ? time : activities.find((item) => item.id === id).time };
        if (relative) routine[id].afterWake = field(id + "After").valueAsNumber;
      }
      return routine;
    }

    function refreshRoutine() {
      const hasWake = field("wake").checked;
      field("weekendWake").disabled = !hasWake;
      for (const { id, after } of activities) {
        const enabled = field(id).checked;
        const mode = after ? field(id + "Mode") : null;
        if (mode && !hasWake) mode.value = "time";
        const relative = Boolean(mode && mode.value === "wake");
        if (mode) {
          mode.disabled = !enabled || !hasWake;
          const offset = field(id + "After");
          offset.disabled = !enabled || !relative;
          offset.parentElement.hidden = !relative;
        }
        const time = field(id + "Time");
        time.disabled = !enabled || relative;
        time.hidden = relative;
      }
      const preview = scheduled({ routine: routineFromForm() }, "", 1);
      el("onboardingPreview").textContent = preview.length
        ? preview.map((item) => api.clock(item.time)).join(" · ")
        : "Add the things you’d like to see on Today.";
    }

    function go(next) {
      step = next;
      panels.forEach((panel, index) => { panel.hidden = index !== step; });
      el("onboardingTitle").textContent = steps[step];
      el("onboardingStep").textContent = (step + 1) + " of " + steps.length;
      el("onboardingBack").hidden = step === 0;
      el("onboardingInvite").hidden = editing || step !== 0;
      el("onboardingRestore").hidden = editing || step !== 0;
      el("onboardingNext").textContent = step === 2 ? (editing ? "Save changes" : "Open my day") : "Continue";
      showIssue();
      dialog.querySelector(".setup-content").scrollTop = 0;
      el("onboardingTitle").focus({ preventScroll: true });
    }

    function open(firstRun) {
      if (dialog.open) return;
      editing = !firstRun;
      returnFocus = document.activeElement;
      const setup = api.setup();
      if (firstRun) document.documentElement.setAttribute("data-setup-needed", "");
      form.reset();
      customAnchors.replaceChildren();
      addCustomAnchor();
      roles.hidden = editing;
      el("onboardingInvite").hidden = editing;
      el("onboardingRestore").hidden = editing;
      el("onboardingCancel").hidden = !editing;
      el("onboardingWeight").hidden = editing;
      el("onboardingLocked").hidden = !editing;
      el("onboardingLocked").textContent = "Your profile is " + profiles[api.profile()] + ".";
      const role = Array.from(roles.querySelectorAll("input")).find((input) => input.value === api.profile());
      role.checked = editing || api.hasSavedProfile();
      name.value = setup?.name || "";
      for (const { id, time, after } of activities) {
        const item = setup?.routine[id];
        field(id).checked = !!item;
        field(id + "Time").value = item?.time || time;
        if (after) {
          field(id + "Mode").value = !item || item.afterWake != null ? "wake" : "time";
          field(id + "After").value = item?.afterWake ?? after;
        }
      }
      field("weekendWake").value = setup?.weekendWake || "";
      el("onboardingLink").value = "";
      el("onboardingInviteIssue").textContent = "";
      refreshRoutine();
      refreshRole();
      dialog.showModal();
      go(0);
    }

    function close() {
      dialog.close();
      document.documentElement.removeAttribute("data-setup-needed");
      const target = editing ? returnFocus : el("heroTitle");
      if (!editing) target.tabIndex = -1;
      if (target?.isConnected) target.focus({ preventScroll: true });
    }

    function selectedAnchors() {
      const chosen = anchors.filter(({ id }) => el("onboardingAnchors").querySelector(`[value="${id}"]`).checked);
      for (const input of customAnchors.querySelectorAll("input")) {
        const title = input.value.trim().replace(/\s+/g, " ");
        if (title) chosen.push({ title, icon: "i-sparkles" });
      }
      return chosen;
    }

    function refreshAnchorRows() {
      const rows = Array.from(customAnchors.children);
      rows.forEach((row, index) => {
        const label = "Custom anchor " + (index + 1);
        row.querySelector("label span").textContent = label;
        const remove = row.querySelector("button");
        remove.hidden = rows.length === 1;
        remove.setAttribute("aria-label", "Remove " + label.toLowerCase());
      });
      addAnchor.disabled = rows.length >= api.maxAnchors;
    }

    function addCustomAnchor(focus = false) {
      if (customAnchors.children.length >= api.maxAnchors) return;
      const row = el("onboardingAnchorRow").content.cloneNode(true);
      const input = row.querySelector("input");
      customAnchors.append(row);
      refreshAnchorRows();
      if (focus) input.focus();
    }

    function validateRoutine() {
      for (const { id, label } of activities) {
        if (!field(id).checked) continue;
        const fields = [field(id + "Time"), field(id + "After")].filter(Boolean);
        const invalid = fields.find((input) => !input.disabled && (!input.value || !input.checkValidity()));
        if (invalid) { showIssue("Choose a valid time for " + label.toLowerCase() + "."); invalid.focus(); return false; }
      }
      return true;
    }

    function renderRoutineControls() {
      const setup = api.setup();
      const today = api.today();
      const items = scheduled(setup, today, new Date().getDay());
      el("dailyRoutineEdit").hidden = !items.length;
      const wake = items.find((item) => item.id === "wake");
      adjustment.hidden = !wake;
      if (wake && document.activeElement !== wakeField) wakeField.value = wake.time;
      el("dailyWakeReset").hidden = setup?.override?.date !== today;
    }

    function init() {
      if (initialized) return;
      initialized = true;
      el("editPersonalSetup").addEventListener("click", () => open(false));
      el("dailyRoutineEdit").addEventListener("click", () => { open(false); go(1); });
      el("onboardingBack").addEventListener("click", () => go(step - 1));
      el("onboardingCancel").addEventListener("click", close);
      addAnchor.addEventListener("click", () => addCustomAnchor(true));
      customAnchors.addEventListener("click", (event) => {
        const remove = event.target.closest("[data-remove-setup-anchor]");
        if (!remove || customAnchors.children.length <= 1) return;
        const row = remove.closest(".setup-custom-anchor");
        const nextRow = row.nextElementSibling || row.previousElementSibling;
        row.remove();
        refreshAnchorRows();
        nextRow.querySelector("input").focus();
      });
      dialog.addEventListener("cancel", (event) => { event.preventDefault(); if (editing) close(); });
      dialog.addEventListener("keydown", (event) => event.stopPropagation());
      roles.addEventListener("change", refreshRole);
      routineFields.addEventListener("input", refreshRoutine);
      el("onboardingSuggest").addEventListener("click", () => {
        for (const { id, after } of activities) {
          field(id).checked = true;
          if (after) field(id + "Mode").value = "wake";
        }
        refreshRoutine();
      });
      form.addEventListener("submit", (event) => {
        event.preventDefault();
        if (step === 0 && !isProfile(selected())) { showIssue("Choose your profile to continue."); roles.querySelector("input").focus(); return; }
        if (step === 1 && !validateRoutine()) return;
        if (step !== 2) { go(step + 1); return; }
        const current = api.setup();
        const setup = sanitize({ ...current, profile: selected(), name: name.value,
          routine: routineFromForm(), weekendWake: field("weekendWake").value });
        const weight = editing ? "" : field("weight").value.trim();
        const error = api.save(setup, selectedAnchors(), weight, field("weightUnit").value);
        if (error) { showIssue(error); return; }
        close();
      });
      el("onboardingInviteForm").addEventListener("submit", (event) => {
        event.preventDefault();
        const link = inviteUrl(el("onboardingLink").value);
        if (!link) { el("onboardingInviteIssue").textContent = "Paste the complete Dear Me invite link from your partner."; return; }
        location.assign(link);
      });
      el("onboardingRestoreFile").addEventListener("change", async (event) => {
        const file = event.target.files[0];
        event.target.value = "";
        if (!file) return;
        showIssue("Opening your backup…");
        const result = await api.restore(file);
        if (result && api.setup()) { close(); return; }
        if (result) {
          openRestoredProfile();
          return;
        }
        showIssue(el("backupStatus").textContent);
      });
      adjustment.addEventListener("submit", (event) => {
        event.preventDefault();
        if (validTime(wakeField.value)) api.adjust(wakeField.value);
      });
      el("dailyWakeReset").addEventListener("click", () => api.adjust(""));
      if (!api.setup()) open(true);
      else document.documentElement.removeAttribute("data-setup-needed");
      renderRoutineControls();
    }

    function openRestoredProfile() {
      roles.querySelector(`[value="${api.profile()}"]`).checked = true;
      refreshRole();
      go(0);
      showIssue("Backup restored. Choose the profile you’ll use here.");
    }

    return { init, renderRoutineControls, get open() { return dialog.open; } };
  }

  return { create, sanitize, scheduled, isProfile, profiles };
})();
