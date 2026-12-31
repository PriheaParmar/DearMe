/* ==========================================================================
   Dear Me - Planner intelligence (planner.js)
   The Planner page (#week) is rendered by this standalone module. app.js owns
   the saved state and calls planner.render() whenever plans change. Everything
   here is rule-based and local: natural-language quick add, smart time-blocking,
   conflict and workload handling, a 24-hour timeline, goals, insights, shared
   availability, subtasks, a focus timer and reminders.
   ========================================================================== */
(function () {
  "use strict";

  window.createPlanner = function createPlanner(H) {
    const $ = (id) => document.getElementById(id);
    const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
    const state = () => H.state();
    const view = () => H.view();
    const esc = H.esc;
    const icon = H.icon;

    const CATEGORIES = ["work", "health", "home", "social", "rest", "learn", "personal"];
    const CAT_LABEL = { work: "Work", health: "Health", home: "Home", social: "Social", rest: "Rest", learn: "Learning", personal: "Personal" };
    const CAT_ICON = { work: "i-laptop", health: "i-activity", home: "i-home", social: "i-heart", rest: "i-moon", learn: "i-book", personal: "i-sparkles" };
    const DEFAULT_DUR = { work: 60, health: 45, home: 30, social: 90, rest: 30, learn: 45, personal: 30 };
    // Preferred windows (hours) used by the energy-aware slot finder.
    const PREF = { work: [9, 12], learn: [9, 12], health: [7, 9], home: [14, 17], social: [17, 20], rest: [20, 22], personal: [10, 12] };
    const DEFAULT_ENERGY = { work: "high", health: "high", home: "medium", social: "medium", rest: "low", learn: "medium", personal: "medium" };
    const OWNER_LABEL = { poppy: "Poppy", tany: "Tany", us: "Together", split: "Together" };
    const PRIORITY_LABEL = { low: "Low priority", normal: "Normal priority", high: "High priority" };
    const ENERGY_LABEL = { low: "Low energy", medium: "Medium energy", high: "High energy" };
    const GOAL_LABELS = { work: "Work", health: "Health", home: "Home", social: "Social", rest: "Rest", learn: "Learning", personal: "Personal", together: "Together", any: "Any plan" };
    const GOAL_ORDER = ["work", "health", "home", "social", "rest", "learn", "personal", "together", "any"];
    const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    const WEEKDAY_LONG = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
    const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const MONTHS_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    const REMINDER_OPTIONS = [["auto", "Auto (10 min before)"], ["-1", "No reminder"], ["0", "At start"], ["5", "5 min before"], ["10", "10 min before"], ["15", "15 min before"], ["30", "30 min before"], ["60", "1 hour before"]];
    const DAY_START = 6 * 60;
    const RANGE_MIN = { day: 6 * 60, full: 0 };
    const RANGE_MAX = 24 * 60;
    const HOUR_PX = { day: 58, full: 42 };

    let selectedPlanId = null;
    let zoom = "day";
    let drag = null;
    let suppressClick = false;
    let lastTimelineClick = { id: "", at: 0 };
    let quickDurationOverride = null;
    let quickEdits = null;
    let rebalancePreview = null;
    let firedReminders = new Set();
    let alertsBusy = false;
    let tickCount = 0;
    let intervalId = null;
    let lastRenderedDate = "";
    let suppressFocusRestore = false;

    /* ---------- Small utilities ---------- */
    const pad2 = (n) => String(n).padStart(2, "0");
    const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
    const cssEsc = (v) => (window.CSS && CSS.escape ? CSS.escape(String(v)) : String(v).replace(/["\\]/g, "\\$&"));
    const dateObj = (key) => new Date(key + "T12:00:00");
    const wdIndex = (key) => (dateObj(key).getDay() + 6) % 7;
    const weekStart = (key) => H.shiftDate(key, -wdIndex(key));
    const weekDates = (key) => { const start = weekStart(key); return Array.from({ length: 7 }, (_, i) => H.shiftDate(start, i)); };
    const monthKey = (key) => key.slice(0, 7);
    const sameMonth = (a, b) => a.slice(0, 7) === b.slice(0, 7);
    const nowMinutes = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
    const plural = (n, word) => n + " " + word + (n === 1 ? "" : "s");
    const fmtDur = (mins) => {
      const m = Math.max(0, Math.round(mins));
      if (m < 60) return m + "m";
      const h = Math.floor(m / 60), r = m % 60;
      return r ? h + "h " + r + "m" : h + "h";
    };
    const fmtLongDur = (mins) => {
      const m = Math.max(0, Math.round(mins));
      const h = Math.floor(m / 60), r = m % 60;
      if (!h) return m + " min";
      return h + " hr" + (h === 1 ? "" : "s") + (r ? " " + r + " min" : "");
    };
    const clock = (mins) => H.minToClock(((mins % 1440) + 1440) % 1440);
    const fullDate = (key) => { const d = dateObj(key); return WEEKDAY_LONG[wdIndex(key)] + ", " + d.getDate() + " " + MONTHS_LONG[d.getMonth()]; };
    const shortDate = (key) => { const d = dateObj(key); return WEEKDAYS[wdIndex(key)] + " " + d.getDate() + " " + MONTHS_SHORT[d.getMonth()]; };
    const shortDateYear = (key) => { const d = dateObj(key); return d.getDate() + " " + MONTHS_SHORT[d.getMonth()] + " " + d.getFullYear(); };

    function relDay(key, today) {
      const diff = H.dateDistance(today, key);
      if (diff === 0) return "Today";
      if (diff === 1) return "Tomorrow";
      if (diff === -1) return "Yesterday";
      return shortDate(key);
    }

    /* ---------- Plan metadata ---------- */
    function inferCategory(title) {
      const t = String(title || "").toLowerCase();
      const rules = [
        ["health", /\b(gym|workout|work out|exercise|run|running|jog|walk|walking|yoga|pilates|stretch|stretching|swim|swimming|cycle|cycling|doctor|dentist|meditat\w*|check-?up|physio|therapy|massage|vitamins?|skincare|hospital)\b/],
        ["learn", /\b(study|studying|read|reading|book|books|chapter|course|lesson|class|learn|learning|practice|revise|revision|homework|assignment|language|guitar|piano|coursework|research)\b/],
        ["work", /\b(deep work|work|meeting|meet|sync|stand-?up|standup|team|email|emails|inbox|report|presentation|project|client|call|review|deadline|code|coding|bug|fix|deploy|ticket|ship|launch|interview|submit|proposal|invoice|admin|planning|brainstorm|write|writing|slides|deck|demo)\b/],
        ["home", /\b(clean|cleaning|laundry|groceries|grocery|cook|cooking|tidy|dishes|vacuum|repair|garden|gardening|plants|declutter|errand|errands|bills?|rent|iron|sweep|recycling|bin|organi[sz]e|meal prep)\b/],
        ["rest", /\b(rest|relax|wind[- ]down|unwind|tea|break|downtime|journal|journaling|bath|breathe|breathing|quiet|leisure|nap|nothing)\b/],
        ["social", /\b(dinner|lunch|brunch|breakfast|coffee|drinks|party|birthday|date night|date|friends?|family|visit|movie|game night|picnic|hangout|hang out|celebrate|anniversary|wedding|reunion)\b/]
      ];
      for (let i = 0; i < rules.length; i++) if (rules[i][1].test(t)) return rules[i][0];
      return "personal";
    }

    function inferPriority(title) {
      const t = String(title || "").toLowerCase();
      if (/\b(urgent|asap|deadline|exam|interview|important|must do|final|submit|tax|taxes|presentation|surgery|hospital)\b/.test(t)) return "high";
      if (/\b(someday|maybe|optional|whenever|idea|someday)\b/.test(t)) return "low";
      return "normal";
    }

    function inferEnergy(title, category) {
      const t = String(title || "").toLowerCase();
      if (/\b(deep work|hard|intense|focus|sprint|hiit|run|workout)\b/.test(t)) return "high";
      if (/\b(light|gentle|easy|slow|relax|wind[- ]down|break|tea|stretch)\b/.test(t)) return "low";
      return DEFAULT_ENERGY[category] || "medium";
    }

    const catOf = (plan) => (plan && CATEGORIES.indexOf(plan.category) >= 0 ? plan.category : inferCategory(plan ? plan.title : ""));
    const priorityOf = (plan) => (plan && (plan.priority === "high" || plan.priority === "low" || plan.priority === "normal") ? plan.priority : "normal");
    const energyOf = (plan) => (plan && (plan.energy === "low" || plan.energy === "medium" || plan.energy === "high") ? plan.energy : DEFAULT_ENERGY[catOf(plan)]);
    const ownerOf = (plan) => (plan && (plan.owner === "poppy" || plan.owner === "tany" || plan.owner === "us" || plan.owner === "split") ? plan.owner : "us");
    const colorOf = (plan) => (catOf(plan) === "work" ? "#6C57A6" : catOf(plan) === "health" ? "#4E8A70" : catOf(plan) === "home" ? "#BF874C" : catOf(plan) === "social" ? "#D07A62" : catOf(plan) === "rest" ? "#6E7CA8" : catOf(plan) === "learn" ? "#4C84A0" : "#9A7AA8");
    const planStart = (plan) => { const m = H.timeToMins(plan.time); return m === null ? 9 * 60 : m; };
    const planEnd = (plan) => planStart(plan) + H.planDuration(plan);

    function planDates() {
      const s = state();
      return Array.isArray(s.plannerGoals) ? s : s;
    }

    function prefs() {
      const p = state().plannerPrefs;
      return p && typeof p === "object" ? p : { capacityMin: 480, energyAware: true };
    }

    function visibleOn(date, includeDone) {
      const include = includeDone !== false;
      return H.allEvents().filter((p) => p.date === date && H.belongs(p, view()) && (include || !H.isDone(p.id)));
    }

    function rawPlan(id) {
      const s = state();
      return (s.customEvents || []).find((p) => p.id === id) || null;
    }

    /* ---------- Duration memory ---------- */
    function predictedDuration(category) {
      const stats = state().plannerStats;
      const list = stats && stats.durations && Array.isArray(stats.durations[category]) ? stats.durations[category].slice().sort((a, b) => a - b) : [];
      if (!list.length) return null;
      const mid = Math.floor(list.length / 2);
      const median = list.length % 2 ? list[mid] : (list[mid - 1] + list[mid]) / 2;
      return clamp(Math.round(median / 5) * 5, 5, 720);
    }

    /* ---------- Energy & smart placement ---------- */
    const peopleFor = (owner) => owner === "poppy" || owner === "tany" ? [owner] : ["poppy", "tany"];
    const personalPrefs = (person) => prefs().byProfile[person];
    const inWindow = (time, start, end) => start === end ? false : start < end ? time >= start && time < end : time >= start || time < end;

    function energyAt(minute, owner = view()) {
      const time = ((minute % 1440) + 1440) % 1440;
      const people = peopleFor(owner).map(personalPrefs);
      if (people.some((p) => inWindow(time, p.quietStart, p.quietEnd))) return "low";
      return people.every((p) => inWindow(time, p.focusStart, p.focusEnd)) ? "high" : "medium";
    }

    function energyFit(planEnergy, start, duration, owner) {
      const target = planEnergy === "high" ? 3 : planEnergy === "low" ? 1 : 2;
      let sum = 0, n = 0;
      for (let m = start + 15; m < start + duration; m += 30) { const e = energyAt(m, owner); sum += e === "high" ? 3 : e === "low" ? 1 : 2; n += 1; }
      if (!n) { const e = energyAt(start + Math.floor(duration / 2), owner); sum = e === "high" ? 3 : e === "low" ? 1 : 2; n = 1; }
      return Math.abs(sum / n - target);
    }

    // Which existing plans block a new plan for the given owner on a date.
    function busyFor(date, owner, ignoreId) {
      const people = peopleFor(owner);
      const previous = H.shiftDate(date, -1), next = H.shiftDate(date, 1);
      const offsets = { [previous]: -1440, [date]: 0, [next]: 1440 };
      return H.allEvents().filter((p) => offsets[p.date] !== undefined && p.id !== ignoreId && people.some((person) => H.belongs(p, person)))
        .map((p) => ({ start: planStart(p) + offsets[p.date], end: planEnd(p) + offsets[p.date], plan: p }));
    }

    function overlapsAny(busy, start, duration) {
      return busy.some((b) => start < b.end && start + duration > b.start);
    }

    function slotCandidates(date, spec, opts) {
      const options = opts || {};
      const duration = clamp(Math.round(spec.duration || 30), 5, 720);
      const category = CATEGORIES.indexOf(spec.category) >= 0 ? spec.category : "personal";
      const energy = spec.energy || DEFAULT_ENERGY[category];
      const energyAware = options.energyAware != null ? !!options.energyAware : prefs().energyAware !== false;
      const owner = spec.owner || "us";
      const profiles = peopleFor(owner).map(personalPrefs);
      const buffer = Math.max(...profiles.map((p) => p.buffer));
      const busy = busyFor(date, owner, options.ignoreId || null).map(({start,end}) => ({start:start-buffer,end:end+buffer}));
      for (const profile of profiles) {
        const {quietStart, quietEnd} = profile;
        if (quietStart < quietEnd) busy.push({start:quietStart,end:quietEnd});
        if (quietStart > quietEnd) busy.push({start:0,end:quietEnd}, {start:quietStart,end:1440});
      }
      for (const booked of options.reserved || []) {
        if (peopleFor(booked.owner).some((person) => peopleFor(owner).includes(person))) busy.push({start:booked.start-buffer,end:booked.end+buffer});
      }
      busy.sort((a,b) => a.start-b.start);
      let earliest = 0;
      if (date === H.today() && !options.allowPast) earliest = Math.max(earliest, Math.ceil(nowMinutes() / 5) * 5);
      const latest = 24 * 60;
      if (earliest + duration > latest) return [];
      const merged = [];
      busy.forEach((b) => {
        if (b.end <= earliest || b.start >= latest) return;
        const last = merged[merged.length - 1];
        if (last && b.start <= last.end) last.end = Math.max(last.end, b.end); else merged.push({ start: b.start, end: b.end });
      });
      const free = [];
      let cursor = earliest;
      merged.forEach((b) => {
        if (b.start > cursor) free.push([cursor, Math.min(b.start, latest)]);
        cursor = Math.max(cursor, b.end);
      });
      if (cursor < latest) free.push([cursor, latest]);
      const pref = PREF[category] || [9, 18];
      const center = (pref[0] + pref[1]) / 2 * 60;
      const candidates = [];
      free.forEach(([from, to]) => {
        for (let t = Math.ceil(from / 5) * 5; t + duration <= to; t += 5) {
          let score = 0;
          // Preferred window fit: strongest signal when energy-aware timing is on.
          const dist = (t + duration / 2 - center) / 60;
          score += (energyAware ? 2.2 : 0.6) * Math.abs(dist);
          if (t < pref[0] * 60) score += (energyAware ? 1.4 : 0.4) * ((pref[0] * 60 - t) / 60);
          if (t + duration > pref[1] * 60) score += (energyAware ? 1.4 : 0.4) * ((t + duration - pref[1] * 60) / 60);
          // Energy curve alignment.
          if (energyAware) score += 4.5 * energyFit(energy, t, duration, owner);
          // Quarter-hour starts feel tidier than 5-minute offsets.
          score += (t % 15 === 0 ? 0 : 0.8);
          // Prefer earlier among equal scores, and don't leave a tiny sliver before another plan.
          score += (t - earliest) / 10000;
          candidates.push({ start: t, score, gapEnd: to, buffer });
        }
      });
      return candidates.sort((a,b) => a.score-b.score);
    }

    function smartSlot(date, spec, opts) {
      return slotCandidates(date, spec, opts)[0]?.start ?? null;
    }

    /* ---------- Natural-language quick add parser ---------- */
    const WD_FULL = "monday|tuesday|wednesday|thursday|friday|saturday|sunday";
    const WD_SHORT = "mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun";
    const WD_ALIASES = { mon: 0, monday: 0, tue: 1, tues: 1, tuesday: 1, wed: 2, wednesday: 2, thu: 3, thur: 3, thurs: 3, thursday: 3, fri: 4, friday: 4, sat: 5, saturday: 5, sun: 6, sunday: 6 };
    const MONTH_ALIASES = { jan: 0, january: 0, feb: 1, february: 1, mar: 2, march: 2, apr: 3, april: 3, may: 4, jun: 5, june: 5, jul: 6, july: 6, aug: 7, august: 7, sep: 8, sept: 8, september: 8, oct: 9, october: 9, nov: 10, november: 10, dec: 11, december: 11 };
    const MONTH_PAT = "january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sept|sep|oct|nov|dec";
    const NUM_WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12 };
    const REPEAT_LIST_RE = new RegExp("\\b(?:every|each)\\s+((?:" + WD_FULL + "|" + WD_SHORT + ")(?:\\s*(?:,|and|&|\\/)\\s*(?:" + WD_FULL + "|" + WD_SHORT + "))*)\\b", "i");
    const NEXT_WD_RE = new RegExp("\\bnext\\s+(" + WD_FULL + "|" + WD_SHORT + ")\\b", "i");
    const BARE_WD_RE = new RegExp("\\b(" + WD_FULL + "|" + WD_SHORT + ")\\b", "i");

    function addMonthsClamped(key, months) {
      const base = dateObj(key);
      const target = new Date(base.getFullYear(), base.getMonth() + months, 1, 12);
      const last = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
      target.setDate(Math.min(base.getDate(), last));
      return [target.getFullYear(), pad2(target.getMonth() + 1), pad2(target.getDate())].join("-");
    }

    function monthDayDate(month, day, base) {
      const b = dateObj(base);
      let year = b.getFullYear();
      let d = new Date(year, month, day, 12);
      if (d.getMonth() !== month || d.getDate() !== day) return null;
      if (d.getTime() < b.getTime()) { year += 1; d = new Date(year, month, day, 12); }
      return [d.getFullYear(), pad2(d.getMonth() + 1), pad2(d.getDate())].join("-");
    }

    function cutMatch(text, match) {
      if (!match) return text;
      return (text.slice(0, match.index) + " " + text.slice(match.index + match[0].length)).replace(/\s+/g, " ").trim();
    }

    function expandQuickDates(parsed) {
      if (!parsed.repeat) {
        parsed.dates = [parsed.date];
        parsed.repeat = null;
      } else {
        const dates = [];
        const count = parsed.repeatCount;
        if (parsed.repeat.type === "daily") {
          const n = count || 21;
          for (let i = 0; i < n; i++) dates.push(H.shiftDate(parsed.date, i));
          parsed.repeatLabel = "Daily";
        } else if (parsed.repeat.type === "weekday") {
          const n = count || 30;
          let cursor = parsed.date;
          let guard = 0;
          while (dates.length < n && guard < 400) { if (wdIndex(cursor) <= 4) dates.push(cursor); cursor = H.shiftDate(cursor, 1); guard += 1; }
          parsed.repeatLabel = "Every weekday";
        } else if (parsed.repeat.type === "weekly") {
          const n = count || 4;
          for (let i = 0; i < n; i++) dates.push(H.shiftDate(parsed.date, i * 7));
          parsed.repeatLabel = "Weekly";
        } else if (parsed.repeat.type === "monthly") {
          const n = count || 12;
          for (let i = 0; i < n; i++) dates.push(addMonthsClamped(parsed.date, i));
          parsed.repeatLabel = "Monthly";
        } else {
          const days = parsed.repeat.days || [];
          const wanted = count || (days.length === 1 ? 8 : 12);
          let cursor = parsed.date;
          let guard = 0;
          while (dates.length < wanted && guard < 500) { if (days.indexOf(wdIndex(cursor)) >= 0) dates.push(cursor); cursor = H.shiftDate(cursor, 1); guard += 1; }
          parsed.repeatLabel = "Every " + days.map((d) => WEEKDAYS[d]).join(", ");
          if (dates.length) parsed.date = dates[0];
        }
        parsed.dates = dates.length ? dates : [parsed.date];
      }
    }

    function parseQuickAdd(raw, anchor) {
      let work = String(raw == null ? "" : raw).replace(/\s+/g, " ").trim();
      if (!work) return null;
      const base = H.validDate(anchor) ? anchor : selectedDate();
      const realToday = H.today();
      const parsed = {
        title: "", category: null, categoryExplicit: false, priority: null, priorityExplicit: false,
        energy: null, energyExplicit: false, owner: "me", ownerExplicit: false,
        reminder: undefined, reminderExplicit: false, explicitTime: false, time: null,
        duration: null, explicitDuration: false, rangeDuration: null, date: base, dates: [base], explicitDate: false,
        repeat: null, repeatLabel: null, repeatCount: 0
      };

      // 1. Tags: #work #health #home #social #rest #learn #personal #poppy #tany #us #high #low
      work = work.replace(/(^|\s)#([a-z]+)\b/gi, (all, lead, rawTag) => {
        const tag = rawTag.toLowerCase();
        const cat = tag === "learning" ? "learn" : tag;
        if (CATEGORIES.indexOf(cat) >= 0) { parsed.category = cat; parsed.categoryExplicit = true; return lead; }
        if (tag === "poppy" || tag === "tany") { parsed.owner = tag; parsed.ownerExplicit = true; return lead; }
        if (tag === "us" || tag === "together") { parsed.owner = "us"; parsed.ownerExplicit = true; return lead; }
        if (tag === "high" || tag === "urgent") { parsed.priority = "high"; parsed.priorityExplicit = true; return lead; }
        if (tag === "low" || tag === "someday") { parsed.priority = "low"; parsed.priorityExplicit = true; return lead; }
        if (tag === "normal") { parsed.priority = "normal"; parsed.priorityExplicit = true; return lead; }
        return lead + "#" + rawTag;
      });

      // Shorthand priority: !high, !low, !normal.
      work = work.replace(/(^|\s)!(high|low|normal|urgent)\b/gi, (all, lead, rawLevel) => {
        const level = rawLevel.toLowerCase();
        parsed.priority = level === "low" ? "low" : level === "normal" ? "normal" : "high";
        parsed.priorityExplicit = true;
        return lead;
      });

      // 2. Who it is for: "with Tany" / "together" means shared.
      work = work.replace(/\b(?:with\s+(?:poppy|tany|both)|together|both\s+of\s+us)\b/gi, () => {
        parsed.owner = "us"; parsed.ownerExplicit = true; return " ";
      });
      work = work.replace(/\bfor\s+(poppy|tany)\b/gi, (all, who) => {
        if (!parsed.ownerExplicit) { parsed.owner = who.toLowerCase(); parsed.ownerExplicit = true; }
        return " ";
      });

      // 3. Priority and energy words.
      work = work.replace(/\b(?:high\s+priority|top\s+priority|urgent|asap|important|must[- ]do|p1)\b/gi, () => {
        if (!parsed.priorityExplicit) { parsed.priority = "high"; parsed.priorityExplicit = true; } return " ";
      });
      work = work.replace(/\b(?:low\s+priority|whenever|someday|optional)\b/gi, () => {
        if (!parsed.priorityExplicit) { parsed.priority = "low"; parsed.priorityExplicit = true; } return " ";
      });
      work = work.replace(/(^|\s)~(low|medium|high)\b/gi, (all, lead, level) => {
        parsed.energy = level.toLowerCase(); parsed.energyExplicit = true; return lead;
      });
      work = work.replace(/\b(?:energy\s+(low|medium|high)|(low|high)\s+energy)\b/gi, (all, a, b) => {
        if (!parsed.energyExplicit) { parsed.energy = (a || b).toLowerCase(); parsed.energyExplicit = true; } return " ";
      });

      // 4. Reminder: "remind 15m before", "remind me at start", "no reminder".
      work = work.replace(/\bno\s+reminder\b/gi, () => { parsed.reminder = -1; parsed.reminderExplicit = true; return " "; });
      work = work.replace(/\bremind(?:er)?(?:\s+me)?\s+at\s+(?:the\s+)?start\b/gi, () => { parsed.reminder = 0; parsed.reminderExplicit = true; return " "; });
      work = work.replace(/\bremind(?:er)?(?:\s+me)?\s+(\d{1,3})\s*(m|mins?|minutes?|h|hrs?|hours?)\s*(?:before|early|ahead)?\b/gi, (all, num, unit) => {
        const n = Number(num) * (/^h/i.test(unit) ? 60 : 1);
        parsed.reminder = clamp(Math.round(n), 0, 240); parsed.reminderExplicit = true; return " ";
      });
      work = work.replace(/\s+/g, " ").trim();

      // 5. Repeat phrases.
      let m = REPEAT_LIST_RE.exec(work);
      if (m) {
        const list = m[1].split(/\s*(?:,|and|&|\/)\s*/i).map((w) => WD_ALIASES[w.toLowerCase()]).filter((n, i, arr) => n != null && arr.indexOf(n) === i);
        if (list.length) { parsed.repeat = { type: "weekdays-list", days: list }; work = cutMatch(work, m); }
      }
      if (!parsed.repeat) {
        // "every day" wins over a bare "daily" so a title like "Daily review
        // every day" keeps its first word; the same goes for weekly/monthly.
        const find = (type, primary, secondary) => {
          let hit = primary.exec(work);
          if (!hit && secondary) hit = secondary.exec(work);
          return hit ? { type, hit } : null;
        };
        const rules = [
          ["weekday", /\bevery\s+(?:weekdays?|working\s+day)\b/i, null],
          ["daily", /\bevery\s+day\b/i, /\bdaily\b/i],
          ["weekly", /\bevery\s+week\b/i, /\bweekly\b/i],
          ["monthly", /\bevery\s+month\b/i, /\bmonthly\b/i]
        ];
        let earliest = null;
        rules.forEach(([type, primary, secondary]) => { const found = find(type, primary, secondary); if (found && (!earliest || found.hit.index < earliest.hit.index)) earliest = found; });
        if (earliest) { parsed.repeat = { type: earliest.type }; work = cutMatch(work, earliest.hit); }
      }
      if (parsed.repeat) {
        const countMatch = /\b(?:for\s+)?(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|twelve)\s*(?:times|occurrences?|weeks?|days?|months?)\b/i.exec(work);
        if (countMatch) {
          const n = NUM_WORDS[countMatch[1].toLowerCase()] || Number(countMatch[1]);
          if (Number.isFinite(n) && n >= 1) { parsed.repeatCount = clamp(Math.round(n), 1, 60); work = cutMatch(work, countMatch); }
        }
      }

      // 6. A starting date (today/tomorrow, weekdays, next week, explicit dates).
      const b = dateObj(base);
      const baseWd = wdIndex(base);
      let dateSet = false;
      const setDate = (iso) => { if (H.validDate(iso)) { parsed.date = iso; parsed.explicitDate = true; dateSet = true; } };
      const dayExpr = /\b(day after tomorrow|today|tomorrow|tonight)\b/i.exec(work);
      if (dayExpr) {
        const word = dayExpr[1].toLowerCase();
        setDate(word === "today" || word === "tonight" ? realToday : word === "tomorrow" ? H.shiftDate(realToday, 1) : H.shiftDate(realToday, 2));
        work = cutMatch(work, dayExpr);
      } else {
        const iso = /\b(20\d{2})-(\d{2})-(\d{2})\b/.exec(work);
        if (iso && H.validDate(iso[0])) { setDate(iso[0]); work = cutMatch(work, iso); }
      }
      if (!dateSet) {
        const nextWd = NEXT_WD_RE.exec(work);
        if (nextWd) {
          let delta = (WD_ALIASES[nextWd[1].toLowerCase()] - baseWd + 7) % 7;
          if (delta === 0) delta = 7;
          setDate(H.shiftDate(base, delta)); work = cutMatch(work, nextWd);
        }
      }
      if (!dateSet && !parsed.repeat) {
        const bare = BARE_WD_RE.exec(work);
        if (bare) {
          const delta = (WD_ALIASES[bare[1].toLowerCase()] - baseWd + 7) % 7;
          setDate(H.shiftDate(base, delta)); work = cutMatch(work, bare);
        }
      }
      if (!dateSet && parsed.repeat && parsed.repeat.type === "weekdays-list") {
        // "every Mon" from Tuesday starts at the next Monday.
        const firstDelta = (parsed.repeat.days[0] - baseWd + 7) % 7;
        const start = H.shiftDate(base, firstDelta);
        parsed.date = start; dateSet = true;
      }
      if (!dateSet) {
        const nextWeek = /\bnext\s+(week|month)\b/i.exec(work);
        if (nextWeek) { setDate(nextWeek[1].toLowerCase() === "week" ? H.shiftDate(base, 7) : addMonthsClamped(base, 1)); work = cutMatch(work, nextWeek); }
      }
      if (!dateSet) {
        const inDays = /\bin\s+(\d{1,3})\s+(days?|weeks?|months?)\b/i.exec(work);
        if (inDays) {
          const n = Number(inDays[1]); const unit = inDays[2].toLowerCase();
          setDate(unit.indexOf("day") === 0 ? H.shiftDate(base, n) : unit.indexOf("week") === 0 ? H.shiftDate(base, n * 7) : addMonthsClamped(base, n));
          work = cutMatch(work, inDays);
        }
      }
      if (!dateSet) {
        const monDay = new RegExp("\\b(" + MONTH_PAT + ")\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b", "i").exec(work);
        if (monDay) {
          const mo = MONTH_ALIASES[monDay[1].toLowerCase()], day = Number(monDay[2]);
          const iso = monthDayDate(mo, day, base);
          if (iso) { setDate(iso); work = cutMatch(work, monDay); }
        }
      }
      if (!dateSet) {
        const dayMon = new RegExp("\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(" + MONTH_PAT + ")\\b", "i").exec(work);
        if (dayMon) {
          const mo = MONTH_ALIASES[dayMon[2].toLowerCase()], day = Number(dayMon[1]);
          const iso = monthDayDate(mo, day, base);
          if (iso) { setDate(iso); work = cutMatch(work, dayMon); }
        }
      }
      if (!dateSet) {
        // "1.5 hours", "2.5h" or "1.5 kg" are quantities, not 1 May.
        const numeric = /\b(\d{1,2})[\/.](\d{1,2})(?:[\/.](\d{2,4}))?\b(?!\s*(?:hours?|hrs?|h|mins?|minutes?|m|am|pm|x|%|km|kg|kg|lbs?|pages?|pgs?)\b)/i.exec(work);
        if (numeric) {
          const day = Number(numeric[1]), mo = Number(numeric[2]) - 1;
          let year = numeric[3] ? Number(numeric[3]) : b.getFullYear();
          if (year < 100) year += 2000;
          if (mo >= 0 && mo < 12 && day >= 1 && day <= 31) {
            let d = new Date(year, mo, day, 12);
            if (d.getMonth() === mo && d.getDate() === day) {
              if (!numeric[3] && d.getTime() < b.getTime()) d = new Date(year + 1, mo, day, 12);
              setDate([d.getFullYear(), pad2(d.getMonth() + 1), pad2(d.getDate())].join("-"));
              work = cutMatch(work, numeric);
            }
          }
        }
      }
      if (!dateSet && !parsed.repeat) {
        const dayOnly = /\b(?:on\s+)?(?:the\s+)?(\d{1,2})(?:st|nd|rd|th)\b/i.exec(work);
        if (dayOnly) {
          const day = Number(dayOnly[1]);
          if (day >= 1 && day <= 31) {
            let d = new Date(b.getFullYear(), b.getMonth(), day, 12);
            if (d.getMonth() !== b.getMonth() || d.getDate() !== day) d = null;
            if (d && d.getTime() < b.getTime()) d = new Date(b.getFullYear(), b.getMonth() + 1, day, 12);
            if (d && d.getMonth() <= (b.getMonth() + 1) % 12 + (b.getMonth() === 11 ? 12 : 0) && d.getDate() === day) {
              setDate([d.getFullYear(), pad2(d.getMonth() + 1), pad2(d.getDate())].join("-"));
              work = cutMatch(work, dayOnly);
            }
          }
        }
      }
      // No date phrase: "tonight" or a weekday lists start with a time window, otherwise the selected day.
      expandQuickDates(parsed);

      // 7. Time (range first, then a single clock time).
      let startMin = null, rangeDur = null;
      const T = "(\\d{1,2})(?::(\\d{2}))?\\s*(am|pm)?";
      const rangeRe = new RegExp("(?:\\b(?:from|between)\\s+)?\\b" + T + "\\s*(?:-|\\u2013|\\u2014|to|until|till)\\s*" + T + "\\b(?:\\s*(?:in\\s+the\\s+)?(morning|afternoon|evening|night))?", "i");
      const range = rangeRe.exec(work);
      if (range) {
        const r = parseRangeMatch(range);
        if (r) {
          startMin = r.start; rangeDur = r.end - r.start;
          parsed.explicitTime = true;
          work = cutMatch(work, range);
        }
      }
      if (startMin === null) {
        work = work.replace(/\b(?:high\s+noon)\b/gi, "noon");
        const noon = /\b(?:at\s+|around\s+)?(noon|midnight)\b/i.exec(work);
        if (noon) { startMin = noon[1].toLowerCase() === "noon" ? 12 * 60 : 0; parsed.explicitTime = true; work = cutMatch(work, noon); }
      }
      if (startMin === null) {
        const clockRe = /(?:\b(?:at|from|around|by)\s+)?\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i.exec(work);
        if (clockRe) {
          const h = Number(clockRe[1]), mins = clockRe[2] ? Number(clockRe[2]) : 0;
          if (h >= 1 && h <= 12 && mins < 60) {
            let hh = h % 12; if (clockRe[3].toLowerCase() === "pm") hh += 12;
            startMin = hh * 60 + mins; parsed.explicitTime = true; work = cutMatch(work, clockRe);
          }
        }
      }
      if (startMin === null) {
        const atRe = /\b(?:at|around|from)\s+(\d{1,2})(?::(\d{2}))?(?:\s*o'?clock)?(?:\s*(?:in\s+the\s+)?(morning|afternoon|evening|night))?\b/i.exec(work);
        if (atRe) {
          let h = Number(atRe[1]), mins = atRe[2] ? Number(atRe[2]) : 0;
          const part = atRe[3] ? atRe[3].toLowerCase() : "";
          if (h <= 23 && mins < 60) {
            if ((part === "afternoon" || part === "evening" || part === "night") && h < 12) h += 12;
            // A bare "at 5" after lunchtime reads as 5 pm; "at 9" stays morning.
            if (!part && h >= 1 && h <= 6) h += 12;
            if (part === "morning" && h === 12) h = 0;
            if (part === "night" && h === 12) h = 0;
            startMin = h * 60 + mins; parsed.explicitTime = true; work = cutMatch(work, atRe);
          }
        }
      }
      if (startMin === null) {
        const colon = /\b([01]?\d|2[0-3]):([0-5]\d)\b/.exec(work);
        if (colon) { startMin = Number(colon[1]) * 60 + Number(colon[2]); parsed.explicitTime = true; work = cutMatch(work, colon); }
      }

      // 8. Explicit duration.
      let explicitDur = null;
      const hourDur = /\b(?:for\s+)?(\d+(?:\.\d+)?)\s*(hours?|hrs?|h)\s*(?:(\d{1,2})\s*(?:min(?:ute)?s?|mins?|m))?\b/i.exec(work);
      if (hourDur) {
        explicitDur = Math.round(Number(hourDur[1]) * 60 + (hourDur[3] ? Number(hourDur[3]) : 0));
        work = cutMatch(work, hourDur);
      }
      if (explicitDur === null) {
        const minDur = /\b(?:for\s+)?(\d{1,3})\s*(?:min(?:ute)?s?|mins?|m)\b/i.exec(work);
        if (minDur) { explicitDur = Number(minDur[1]); work = cutMatch(work, minDur); }
      }
      if (explicitDur === null) {
        const wordDur = /\b(?:for\s+)?(half an hour|an hour|one hour)\b/i.exec(work);
        if (wordDur) { explicitDur = wordDur[1].toLowerCase() === "half an hour" ? 30 : 60; work = cutMatch(work, wordDur); }
      }
      if (explicitDur !== null) { explicitDur = clamp(Math.round(explicitDur), 5, 720); parsed.explicitDuration = true; }

      // 9. The rest is the title.
      let title = work.replace(/[·•,;]+/g, " ").replace(/\(\s*\)/g, " ").replace(/\s+/g, " ").trim();
      title = title.replace(/^(?:(?:at|on|for|from|by|and|the)\b[\s,:-]*)+/i, "").replace(/\s+(?:at|on|for|from|by|in|to|and)\s*$/i, "").replace(/^[\s\-–—:;,]+|[\s\-–—:;,.]+$/g, "").trim();
      title = title.replace(/\s+/g, " ").slice(0, 58).trim();
      if (!title) return null;

      parsed.title = title;
      if (!parsed.categoryExplicit) parsed.category = inferCategory(title);
      if (!parsed.priorityExplicit) parsed.priority = inferPriority(title);
      if (!parsed.energyExplicit) parsed.energy = inferEnergy(title, parsed.category);
      parsed.duration = explicitDur !== null ? explicitDur : (rangeDur !== null ? clamp(rangeDur, 5, 720) : DEFAULT_DUR[parsed.category] || 30);
      parsed.rangeDuration = rangeDur;
      parsed.time = startMin !== null ? H.minsToTime(((startMin % 1440) + 1440) % 1440) : null;
      parsed.endMin = startMin !== null ? startMin + parsed.duration : null;
      parsed.dates = parsed.dates.filter((d) => H.validDate(d));
      if (!parsed.dates.length) parsed.dates = [parsed.date];
      parsed.date = parsed.dates[0];
      return parsed;
    }

    function parseRangeMatch(m) {
      let h1 = Number(m[1]), m1 = m[2] ? Number(m[2]) : 0, mer1 = m[3] ? m[3].toLowerCase() : null;
      let h2 = Number(m[4]), m2 = m[5] ? Number(m[5]) : 0, mer2 = m[6] ? m[6].toLowerCase() : null;
      const part = m[7] ? m[7].toLowerCase() : "";
      if (m1 > 59 || m2 > 59 || h1 > 23 || h2 > 23) return null;
      if (part === "afternoon" || part === "evening" || part === "night") {
        if (!mer1 && h1 < 12) h1 += 12;
        if (!mer2 && h2 < 12) h2 += 12;
      }
      if (mer1 || mer2) {
        if (h1 > 12 || h2 > 12 || h1 === 0 || h2 === 0) return null;
        let s, e;
        if (mer1 && mer2) {
          s = (h1 % 12) + (mer1 === "pm" ? 12 : 0); e = (h2 % 12) + (mer2 === "pm" ? 12 : 0);
          if (e <= s) e += 24;
        } else if (mer1) {
          s = (h1 % 12) + (mer1 === "pm" ? 12 : 0); e = (h2 % 12) + (mer1 === "pm" ? 12 : 0);
          if (e <= s) e += mer1 === "pm" ? 12 : 12;
        } else {
          e = (h2 % 12) + (mer2 === "pm" ? 12 : 0);
          s = (h1 % 12) + (mer2 === "pm" ? 12 : 0);
          if (s > e && s - 12 >= 0 && s - 12 < e) s -= 12;
          if (e <= s) e += 12;
        }
        return { start: s * 60 + m1, end: e * 60 + m2 };
      }
      let s = h1 * 60 + m1, e = h2 * 60 + m2;
      if (e <= s) { let guard = 0; while (e <= s && guard < 3) { e += 12 * 60; guard += 1; } }
      if (e <= s) return null;
      return { start: s, end: e };
    }

    /* ---------- Selection & period navigation ---------- */
    function selectedDate() {
      const key = state().plannerDate;
      return H.validDate(key) ? key : H.today();
    }

    function mode() { return state().plannerMode || (matchMedia("(max-width:760px)").matches ? "day" : "week"); }

    function setSelectedDate(date, opts) {
      if (!H.validDate(date)) return;
      const options = opts || {};
      const s = state();
      const changed = selectedDate() !== date;
      s.plannerDate = date;
      if (changed && selectedPlanId) {
        const sel = H.allEvents().find((e) => e.id === selectedPlanId);
        if (!sel || sel.date !== date) selectedPlanId = null;
      }
      H.persist();
      render();
      if (options.focusSelector) focusAfter(options.focusSelector);
      if (options.revealDay !== false) revealActiveDay();
    }

    function shiftPeriod(dir) {
      const selected = selectedDate();
      let next;
      if (mode() !== "month") next = H.shiftDate(selected, dir * (mode() === "day" ? 1 : 7));
      else {
        const d = dateObj(selected);
        const target = new Date(d.getFullYear(), d.getMonth() + dir, 1, 12);
        const last = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
        target.setDate(Math.min(d.getDate(), last));
        next = [target.getFullYear(), pad2(target.getMonth() + 1), pad2(target.getDate())].join("-");
      }
      setSelectedDate(next);
    }

    function setMode(nextMode) {
      const value = ["day", "week", "month"].includes(nextMode) ? nextMode : "day";
      if (state().plannerMode === value) return;
      state().plannerMode = value;
      H.persist();
      render();
      revealActiveDay();
    }

    function revealActiveDay() {
      const strip = $("weekDays");
      if (!strip || mode() === "month" || strip.scrollWidth <= strip.clientWidth + 2) return;
      const active = strip.querySelector(".week-day.is-active");
      if (!active) return;
      const left = active.offsetLeft - (strip.clientWidth - active.offsetWidth) / 2;
      strip.scrollTo({ left: Math.max(0, left), behavior: H.reduced() ? "auto" : "smooth" });
    }

    let focusNext = "";
    let focusAfterToken = "";

    function focusAfter(selector) {
      if (!selector) return;
      focusAfterToken = selector;
      requestAnimationFrame(() => {
        if (focusAfterToken !== selector) return;
        focusAfterToken = "";
        const el = document.querySelector(selector);
        if (el && el.focus) { try { el.focus({ preventScroll: true }); } catch (e) {} }
      });
    }

    function captureFocusToken() {
      const active = document.activeElement;
      if (!active || active === document.body || !(active instanceof Element) || !active.closest("#week")) return "";
      const el = active.closest("button, summary, input, select, textarea, [tabindex]") || active;
      const attrs = ["data-pt-plan", "data-planner-date", "data-planner-step", "data-planner-today", "data-planner-mode", "data-planner-add", "data-pt-heat", "data-pt-anchor", "data-pt-basic", "data-pt-prio", "data-pt-slot", "data-pt-open", "data-pt-edit", "data-pt-toggle", "data-pt-detail", "data-pt-focus", "data-pt-subtask", "data-pt-sub-remove", "data-pt-goal-remove", "data-pt-conflict-move", "data-pt-rebalance", "data-pt-zoom", "data-pt-goal-toggle", "data-pt-goto", "data-pt-use-usual"];
      for (let i = 0; i < attrs.length; i++) {
        const attr = attrs[i];
        if (el.hasAttribute && el.hasAttribute(attr)) return "[" + attr + '="' + cssEsc(el.getAttribute(attr)) + '"]';
      }
      if (el.id) return "#" + cssEsc(el.id);
      return "";
    }

    function restoreFocusToken(token) {
      if (!token) return;
      const active = document.activeElement;
      if (active && active !== document.body && active.isConnected) return;
      const el = document.querySelector(token);
      if (el && el.focus && el.getClientRects().length) { try { el.focus({ preventScroll: true }); } catch (e) {} }
    }

    /* ---------- Mutations shared by timeline, detail and banners ---------- */
    function persistAndSync() {
      H.persist();
      H.sync();
    }

    function finish(snap, message, after) {
      if (typeof after === "function") after();
      persistAndSync();
      render();
      if (message) H.toast(message, snap ? H.undo(snap) : undefined);
    }

    function findPlan(id) { return H.allEvents().find((e) => e.id === id) || null; }

    function specOf(plan) {
      return { duration: H.planDuration(plan), category: catOf(plan), energy: energyOf(plan), owner: ownerOf(plan) };
    }

    function timeConflict(plan) {
      return busyFor(plan.date, ownerOf(plan), plan.id).some((b) => planStart(plan) < b.end && planEnd(plan) > b.start);
    }

    function movePlanTime(id, startMin, opts) {
      const options = opts || {};
      const plan = findPlan(id);
      if (!plan) return false;
      const next = clamp(Math.round(startMin / 5) * 5, 0, 1435);
      if (next === planStart(plan)) {
        if (!options.quiet) H.toast('"' + plan.title + '" is already at ' + clock(next) + ".");
        return false;
      }
      const snap = H.snapshot();
      const prev = state().edits[id] || {};
      state().edits[id] = Object.assign({}, prev, { time: H.minsToTime(next) });
      finish(snap, '"' + plan.title + '" moved to ' + clock(next) + ".", () => { state().plannerDate = plan.date; selectedPlanId = id; });
      return true;
    }

    function resizePlanDuration(id, duration, opts) {
      const options = opts || {};
      const plan = findPlan(id);
      if (!plan) return false;
      const maxDur = Math.min(720, 1440 - planStart(plan));
      const next = clamp(Math.round(duration / 5) * 5, 5, Math.max(5, maxDur));
      if (next === H.planDuration(plan)) {
        if (!options.quiet) H.toast("That is already the length of " + plan.title + ".");
        return false;
      }
      const snap = H.snapshot();
      const prev = state().edits[id] || {};
      state().edits[id] = Object.assign({}, prev, { dur: next + " min" });
      finish(snap, '"' + plan.title + '" is now ' + fmtLongDur(next) + ".", () => { state().plannerDate = plan.date; selectedPlanId = id; });
      return true;
    }

    function setPlanDateRaw(id, date, time) {
      const raw = rawPlan(id);
      const s = state();
      if (!raw || !H.validDate(date)) return false;
      raw.date = date;
      if (time != null) {
        raw.time = H.minsToTime(time);
        const prev = s.edits[id] || {};
        s.edits[id] = Object.assign({}, prev, { time: raw.time });
      }
      return true;
    }

    function duplicatePlan(id) {
      const base = findPlan(id);
      if (!base) return;
      const snap = H.snapshot();
      const cat = catOf(base), owner = ownerOf(base), dur = H.planDuration(base);
      let start = planStart(base);
      if (overlapsAny(busyFor(base.date, owner, null), start, dur)) {
        const slot = smartSlot(base.date, { duration: dur, category: cat, energy: energyOf(base), owner }, {});
        if (slot !== null) start = slot;
      }
      const suffix = " (copy)";
      const title = base.title.slice(0, 58 - suffix.length).trim() + suffix;
      const copy = {
        id: H.uid("custom-"), date: base.date, time: H.minsToTime(start), dur: dur + " min", title, meta: base.meta || "",
        owner, custom: true, icon: base.icon || CAT_ICON[cat], category: base.category || cat, priority: priorityOf(base),
        energy: base.energy || energyOf(base), createdAt: Date.now()
      };
      if (base.notes) copy.notes = base.notes;
      if (Number.isInteger(base.reminder)) copy.reminder = base.reminder;
      if (Array.isArray(base.subtasks) && base.subtasks.length) copy.subtasks = base.subtasks.map((st) => ({ id: H.uid("st-"), title: st.title, done: false }));
      state().customEvents.push(copy);
      finish(snap, "Copy added at " + clock(start) + ".", () => { selectedPlanId = copy.id; });
    }

    function removePlanById(id) {
      const plan = findPlan(id);
      if (!plan) return;
      if (selectedPlanId === id) selectedPlanId = null;
      H.removePlan(id);
    }

    function togglePlanDone(id, burstSelector) {
      if (!findPlan(id)) return;
      H.togglePlan(id);
      const el = burstSelector ? document.querySelector(burstSelector) : null;
      if (el) H.burst(el, false);
    }

    function setPlanPriority(id, priority) {
      const raw = rawPlan(id);
      const plan = findPlan(id);
      if (!raw || !plan) return;
      const next = priority === "low" || priority === "normal" || priority === "high" ? priority : (priorityOf(plan) === "high" ? "normal" : "high");
      const snap = H.snapshot();
      raw.priority = next;
      persistAndSync();
      render();
      H.toast(next === "high" ? "Marked as high priority." : "Priority set to " + next + ".", H.undo(snap));
    }

    function setPlanReminder(id, value) {
      const raw = rawPlan(id);
      const plan = findPlan(id);
      if (!raw || !plan) return;
      const had = raw.reminder;
      const stage = state();
      const previous = Object.prototype.hasOwnProperty.call(raw, "reminder") ? raw.reminder : undefined;
      if (value === "auto") delete raw.reminder; else raw.reminder = clamp(Number(value), -1, 240);
      persistAndSync();
      render();
      const text = value === "auto" ? "Reminder set to auto (10 min before)." : Number(value) === -1 ? "Reminder turned off." : Number(value) === 0 ? "Reminder set for the start time." : "Reminder set for " + fmtLongDur(Number(value)) + " before.";
      H.toast(text, () => {
        if (previous === undefined) delete raw.reminder; else raw.reminder = previous;
        persistAndSync(); render();
      });
    }

    function addSubtask(id, title) {
      const raw = rawPlan(id);
      if (!raw) return false;
      const clean = String(title || "").trim().replace(/\s+/g, " ").slice(0, 90);
      if (!clean) return false;
      if (!Array.isArray(raw.subtasks)) raw.subtasks = [];
      if (raw.subtasks.length >= 20) { H.toast("You can add up to 20 steps to a plan."); return false; }
      raw.subtasks.push({ id: H.uid("st-"), title: clean, done: false });
      persistAndSync();
      render();
      focusAfter('[data-pt-sub-input="' + cssEsc(id) + '"]');
      return true;
    }

    function toggleSubtask(id, stepId) {
      const raw = rawPlan(id);
      const step = raw && Array.isArray(raw.subtasks) ? raw.subtasks.find((st) => st.id === stepId) : null;
      if (!step) return;
      step.done = !step.done;
      persistAndSync();
      render();
      if (step.done) H.toast("Step done: " + step.title + ".");
    }

    function removeSubtask(id, stepId) {
      const raw = rawPlan(id);
      if (!raw || !Array.isArray(raw.subtasks)) return;
      const snap = H.snapshot();
      raw.subtasks = raw.subtasks.filter((st) => st.id !== stepId);
      if (!raw.subtasks.length) delete raw.subtasks;
      finish(snap, "Step removed.");
    }

    /* ---------- Focus timer ---------- */
    function focusOf(planId) {
      const f = state().plannerFocus;
      return f && (!f.who || f.who === view()) && f.planId === planId ? f : null;
    }

    function focusElapsed(f) {
      if (!f) return 0;
      const acc = Number(f.accumulated) || 0;
      return Math.max(0, acc + (f.running && f.startedAt ? Math.max(0, Date.now() - f.startedAt) : 0));
    }

    function fmtFocus(ms) {
      const sec = Math.floor(Math.max(0, ms) / 1000);
      const h = Math.floor(sec / 3600), m = Math.floor(sec / 60) % 60, s = sec % 60;
      return h > 0 ? h + ":" + pad2(m) + ":" + pad2(s) : pad2(m) + ":" + pad2(s);
    }

    function focusStart(id, minutes, company) {
      const plan = id === null ? null : findPlan(id);
      if (id !== null && (!plan || !H.belongs(plan,view()))) return;
      if (!plan && (!Number.isInteger(minutes) || minutes < 1 || minutes > 180)) return;
      const s = state();
      if (s.plannerFocus?.who && s.plannerFocus.who !== view()) { H.toast("Switch to the profile that started the timer before starting another."); return; }
      if (s.plannerFocus && s.plannerFocus.planId !== id) { H.toast("Finish the current focus session before starting another."); return; }
      let f = s.plannerFocus && s.plannerFocus.planId === id ? s.plannerFocus : null;
      if (f) {
        if (f.running) return;
        f.running = true; f.startedAt = Date.now(); f.notified = false;
      } else {
        f = { planId: id, who: view(), company: company === "together" ? "together" : "solo",
          accumulated: 0, startedAt: Date.now(), running: true, notified: false, ...(plan ? {} : {targetMin:minutes}) };
        s.plannerFocus = f;
        if (plan) selectedPlanId = id;
      }
      persistAndSync();
      focusNext = '[data-pt-focus="toggle"]';
      render();
      H.toast(plan ? "Focus timer started for " + plan.title + "." : "Focus timer started.");
    }

    function focusPause() {
      const f = state().plannerFocus;
      if (!f || (f.who && f.who !== view()) || !f.running) return;
      f.accumulated = focusElapsed(f);
      f.running = false;
      f.startedAt = 0;
      persistAndSync();
      focusNext = '[data-pt-focus="toggle"]';
      render();
      H.toast("Focus paused at " + fmtFocus(f.accumulated) + ".");
    }

    function focusStop(complete = false) {
      const f = state().plannerFocus;
      if (!f || (!complete && f.who && f.who !== view())) return;
      const elapsed = complete ? f.targetMin * 60000 : Math.min(focusElapsed(f),86400000);
      const who = f.who || view();
      const plan = f.planId && findPlan(f.planId);
      const target = (plan ? H.planDuration(plan) : f.targetMin) * 60000;
      state().plannerFocus = null;
      H.onFocusStop?.(elapsed, who, target);
      persistAndSync();
      focusNext = '[data-pt-focus="start"]';
      render();
      if (who === view()) H.toast(complete ? "Focus session complete." : elapsed >= 1000 ? "Focus time saved." : "Focus session cleared.");
    }

    function focusStatus() {
      const f = state().plannerFocus;
      if (!f) return null;
      if (f.who && f.who !== view()) return { other:true };
      const plan = f.planId && findPlan(f.planId);
      return { elapsed:focusElapsed(f), running:f.running, title:plan?.title,
        company:f.company === "together" ? "together" : "solo", target:(plan ? H.planDuration(plan) : f.targetMin) * 60000 };
    }

    function focusTick() {
      const f = state().plannerFocus;
      if (!f) return;
      const elapsed = focusElapsed(f);
      if (f.running && f.planId === null && elapsed >= f.targetMin * 60000) { focusStop(true); return; }
      if (!f.who || f.who === view()) $$("[data-pt-focus-clock]").forEach((el) => { if (el.textContent !== fmtFocus(elapsed)) el.textContent = fmtFocus(elapsed); });
      if (f.running && !f.notified) {
        const plan = findPlan(f.planId);
        if (plan) {
          const target = H.planDuration(plan) * 60000;
          if (elapsed >= target) {
            f.notified = true;
            H.persist();
            H.toast("Focus session reached " + fmtLongDur(H.planDuration(plan)) + " for " + plan.title + ".");
          }
        }
      }
    }

    /* ---------- Reminders ---------- */
    function planStartMs(plan) {
      const [year, month, day] = plan.date.split("-").map(Number);
      const minutes = planStart(plan);
      return new Date(year, month - 1, day, Math.floor(minutes / 60), minutes % 60).getTime();
    }

    function pushBrowserNotification(title, body, tag) {
      try {
        if (typeof window.Notification !== "function" || window.Notification.permission !== "granted") return;
        const n = new window.Notification(title, { body, tag });
        if (n && typeof n.close === "function") setTimeout(() => { try { n.close(); } catch (e) {} }, 12000);
      } catch (e) {}
    }

    function checkReminders(now) {
      const ts = typeof now === "number" && Number.isFinite(now) ? now : Date.now();
      const fired = [];
      H.allEvents().forEach((plan) => {
        if (H.isDone(plan.id) || !H.belongs(plan, view())) return;
        const lead = Number.isInteger(plan.reminder) ? plan.reminder : 10;
        if (lead < 0 || lead > 240) return;
        const key = [plan.id, plan.date, plan.time, lead, ...(plan.owner === "split" ? [view()] : [])].join("|");
        if (firedReminders.has(key)) return;
        const start = planStartMs(plan);
        if (ts < start - lead * 60000 || ts > start + 60000) return;
        firedReminders.add(key);
        const message = "Reminder: " + plan.title + " at " + clock(planStart(plan)) + ".";
        if (H.onReminder?.(plan, key, message) === false) return;
        fired.push(plan.id);
        H.toast(message);
        pushBrowserNotification("Dear Me - " + plan.title, clock(planStart(plan)) + " - " + CAT_LABEL[catOf(plan)], key);
      });
      return fired;
    }

    /* ---------- Browser alert permission ---------- */
    function updateAlertsButton() {
      const btn = $("plannerAlertsBtn");
      const label = $("plannerAlertsLabel");
      if (!btn || !label) return;
      const N = window.Notification;
      let modeName = "unsupported";
      if (typeof N !== "undefined") {
        const perm = N.permission;
        modeName = perm === "granted" ? "on" : perm === "denied" ? "blocked" : "off";
      }
      btn.dataset.state = modeName;
      btn.setAttribute("aria-pressed", modeName === "on" ? "true" : "false");
      btn.title = modeName === "on" ? "Browser reminders are on" : modeName === "blocked" ? "Browser alerts are blocked in this browser" : "Turn on browser reminders";
      label.textContent = modeName === "on" ? "Alerts on" : modeName === "blocked" ? "Alerts blocked" : modeName === "unsupported" ? "Alerts n/a" : "Alerts";
    }

    function handleAlertsClick() {
      if (alertsBusy) return;
      const N = window.Notification;
      if (typeof N === "undefined") {
        H.toast("Browser alerts are not available here. In-app reminders still work.");
        updateAlertsButton();
        return;
      }
      if (N.permission === "granted") {
        H.toast("Browser alerts are already on for this device.");
        updateAlertsButton();
        return;
      }
      if (N.permission === "denied") {
        H.toast("Browser alerts are blocked - allow notifications in your browser settings.");
        updateAlertsButton();
        return;
      }
      alertsBusy = true;
      let settled = false;
      const done = (permission) => {
        if (settled) return;
        settled = true;
        alertsBusy = false;
        updateAlertsButton();
        if (permission === "granted") {
          H.toast("Browser alerts are on.");
          pushBrowserNotification("Dear Me", "Reminders are on. In-app reminders always work.", "dearme-alerts-on");
        } else if (permission === "denied") {
          H.toast("Browser alerts are blocked - in-app reminders still work.");
        } else if (permission === "error") {
          H.toast("Could not turn on browser alerts. In-app reminders still work.");
        }
      };
      try {
        const result = N.requestPermission(done);
        if (result && typeof result.then === "function") result.then(done, () => done("error"));
        else if (typeof result === "string") done(result);
      } catch (e) {
        done("error");
      }
    }

    /* ---------- Period, toolbar and week strip ---------- */
    function weekLabel(start, end) {
      const a = dateObj(start), b = dateObj(end);
      if (a.getFullYear() !== b.getFullYear()) return a.getDate() + " " + MONTHS_SHORT[a.getMonth()] + " " + a.getFullYear() + " – " + b.getDate() + " " + MONTHS_SHORT[b.getMonth()] + " " + b.getFullYear();
      if (a.getMonth() !== b.getMonth()) return a.getDate() + " " + MONTHS_SHORT[a.getMonth()] + " – " + b.getDate() + " " + MONTHS_SHORT[b.getMonth()] + " " + b.getFullYear();
      return a.getDate() + " – " + b.getDate() + " " + MONTHS_SHORT[a.getMonth()] + " " + b.getFullYear();
    }

    function monthGridDates(selected) {
      const first = selected.slice(0, 7) + "-01";
      const start = weekStart(first);
      const d = dateObj(first);
      const days = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
      const total = Math.ceil((wdIndex(first) + days) / 7) * 7;
      return Array.from({ length: total }, (_, i) => H.shiftDate(start, i));
    }

    function gridDates() {
      return mode() === "month" ? monthGridDates(selectedDate()) : weekDates(selectedDate());
    }

    function renderPeriod() {
      const selected = selectedDate();
      const label = $("plannerPeriod");
      if (label) {
        if (mode() === "month") {
          const d = dateObj(selected);
          label.textContent = MONTHS_LONG[d.getMonth()] + " " + d.getFullYear();
        } else if (mode() === "day") {
          label.textContent = fullDate(selected);
        } else {
          const days = weekDates(selected);
          label.textContent = weekLabel(days[0], days[6]);
        }
      }
      const unit = mode();
      $$("[data-planner-step]").forEach((btn) => {
        const dir = Number(btn.dataset.plannerStep) < 0 ? -1 : 1;
        btn.setAttribute("aria-label", (dir < 0 ? "Previous " : "Next ") + unit);
        btn.title = (dir < 0 ? "Previous " : "Next ") + unit;
      });
      $$("[data-planner-mode]").forEach((btn) => btn.setAttribute("aria-pressed", String(btn.dataset.plannerMode === mode())));
    }

    function renderWeekdays() {
      const host = $("weekDays");
      if (!host) return;
      const selected = selectedDate();
      const today = H.today();
      const dates = gridDates();
      const month = mode() === "month";
      host.className = "week-days" + (month ? " planner-month" : "");
      host.setAttribute("aria-label", month ? "Days in " + weekLabel(dates[0], dates[dates.length - 1]) : "Days in the selected week");
      const cells = dates.map((date) => {
        const plans = visibleOn(date);
        const active = date === selected;
        const other = month && !sameMonth(date, selected);
        const cls = ["week-day", active ? "is-active" : "", date === today ? "is-today" : "", other ? "is-other-month" : ""].filter(Boolean).join(" ");
        const d = dateObj(date);
        const dots = plans.slice(0, 6).map((p) => '<i class="d-' + (p.owner === "poppy" ? "poppy" : p.owner === "tany" ? "tany" : "us") + '"></i>').join("");
        const count = plans.length === 0 ? "Free" : plural(plans.length, "plan");
        const first = plans.length ? plans[0].title : "";
        const hrefLabel = fullDate(date) + (date === today ? ", today" : "") + " - " + (plans.length ? plural(plans.length, "plan") : "no plans");
        return '<button class="' + cls + '" type="button" data-planner-date="' + date + '"' + (date === today ? ' aria-current="date"' : "") + ' aria-pressed="' + (active ? "true" : "false") + '" aria-label="' + esc(hrefLabel) + '">' +
          '<span class="wd-head"><span class="wd-name">' + WEEKDAYS[wdIndex(date)] + "</span>" + (date === today ? '<span class="wd-today">Today</span>' : "") + "</span>" +
          '<span class="wd-date">' + d.getDate() + "</span>" +
          '<span class="wd-dots" aria-hidden="true">' + dots + "</span>" +
          '<span class="planner-cell-count">' + esc(count) + "</span>" +
          '<span class="planner-cell-name">' + esc(first) + "</span>" +
          (month && plans.length > 1 ? '<span class="planner-cell-more">+' + (plans.length - 1) + ' more</span>' : '') +
          "</button>";
      }).join("");
      host.innerHTML = cells;
      const weekdays = $("plannerWeekdays");
      if (weekdays) {
        weekdays.hidden = !month;
        weekdays.innerHTML = WEEKDAYS.map((w) => "<span>" + w + "</span>").join("");
      }
    }

    function quickInput() { return $("plannerQuickInput"); }

    function quickDraft() {
      const parsed = parseQuickAdd(quickInput().value.trim(), selectedDate());
      if (!parsed || !quickEdits) return parsed;
      parsed.date = quickEdits.date;
      parsed.time = quickEdits.time;
      parsed.explicitTime = !!quickEdits.time;
      parsed.duration = quickEdits.duration;
      parsed.explicitDuration = true;
      if (quickEdits.repeat !== "parsed") {
        parsed.repeat = quickEdits.repeat === "once" ? null : { type: quickEdits.repeat };
        parsed.repeatCount = quickEdits.count;
      }
      expandQuickDates(parsed);
      return parsed;
    }

    function showQuickEditor(open) {
      const form = $("plannerQuickEdit");
      form.hidden = !open;
      $("plannerQuickAdd").disabled = open;
      if (!open) return;
      const draft = quickDraft();
      if (!draft) return showQuickEditor(false);
      form.elements.date.value = quickEdits?.date || draft.date;
      form.elements.time.value = draft.explicitTime ? draft.time : "";
      form.elements.duration.value = effectiveQuickDuration(draft);
      form.elements.repeat.value = quickEdits?.repeat || "parsed";
      form.elements.count.value = quickEdits?.count || draft.repeatCount || 6;
      form.querySelector("[data-pt-repeat-count]").hidden = ["parsed","once"].includes(form.elements.repeat.value);
      form.elements.date.focus();
    }

    function effectiveQuickDuration(parsed) {
      if (!parsed) return 30;
      if (quickDurationOverride && !parsed.explicitDuration && parsed.rangeDuration === null) return quickDurationOverride;
      return parsed.duration;
    }

    function quickPreviewModel(parsed) {
      const duration = effectiveQuickDuration(parsed);
      const owner = parsed.owner === "me" ? view() : parsed.owner;
      const startMin = parsed.explicitTime && parsed.time ? H.timeToMins(parsed.time) : null;
      const spec = { duration, category: parsed.category, energy: parsed.energy, owner };
      const placements = parsed.dates.map((date) => ({date, time: parsed.explicitTime ? startMin : smartSlot(date, spec)}));
      const conflictDates = placements.filter(({date,time}) => time !== null && parsed.explicitTime && overlapsAny(busyFor(date, owner, null), time, duration)).map(({date}) => date);
      const unavailable = placements.filter(({time}) => time === null).map(({date}) => date);
      const predicted = predictedDuration(parsed.category);
      return { duration, owner, startMin, smartStart: placements[0]?.time ?? null, placements, conflictDates, unavailable, predicted, predictedSuggested: predicted !== null && predicted !== duration && !parsed.explicitDuration && parsed.rangeDuration === null };
    }

    function updateQuickPreview() {
      const input = quickInput();
      const preview = $("plannerQuickPreview");
      const err = $("plannerQuickError");
      if (!preview || !input) return;
      if (err && err.textContent !== "") { err.hidden = true; err.textContent = ""; }
      const raw = input.value.trim();
      if (!raw) { preview.hidden = true; preview.innerHTML = ""; $("plannerQuickAdd").querySelector("span").textContent = "Add"; return; }
      const parsed = quickDraft();
      if (!parsed) { preview.hidden = true; preview.innerHTML = ""; return; }
      const meta = quickPreviewModel(parsed);
      const chips = [];
      const today = H.today();
      if (parsed.dates.length > 1) chips.push(parsed.repeatLabel + " · " + parsed.dates.length + " plans from " + shortDate(parsed.dates[0]));
      else chips.push(relDay(parsed.date, today) + " · " + shortDate(parsed.date));
      if (parsed.explicitTime && meta.startMin !== null) chips.push(clock(meta.startMin) + " – " + clock(meta.startMin + meta.duration));
      else chips.push(meta.smartStart !== null ? "First suggested time · " + clock(meta.smartStart) : "No open slot");
      chips.push(fmtDur(meta.duration) + (quickDurationOverride && !parsed.explicitDuration && parsed.rangeDuration === null ? " · your usual" : ""));
      chips.push(CAT_LABEL[parsed.category]);
      chips.push(parsed.owner === "me" ? H.personaName() : OWNER_LABEL[parsed.owner]);
      if (parsed.priority !== "normal") chips.push(PRIORITY_LABEL[parsed.priority]);
      if (parsed.energyExplicit) chips.push(ENERGY_LABEL[parsed.energy]);
      if (parsed.reminderExplicit) chips.push(parsed.reminder < 0 ? "No reminder" : parsed.reminder === 0 ? "Remind at start" : "Remind " + fmtLongDur(parsed.reminder) + " before");
      const notices = [];
      if (meta.conflictDates.length) notices.push("Overlaps on " + meta.conflictDates.map(shortDateYear).join(", "));
      if (meta.unavailable.length) notices.push("No open time on " + meta.unavailable.map(shortDateYear).join(", "));
      $("plannerQuickAdd").querySelector("span").textContent = meta.conflictDates.length ? "Add with overlaps" : "Add";
      const usual = meta.predictedSuggested ? '<button class="pt-use-usual" type="button" data-pt-use-usual="' + meta.predicted + '" data-pt-keep="1">' + icon("i-bolt") + "Use usual " + fmtDur(meta.predicted) + "</button>" : "";
      preview.hidden = false;
      preview.innerHTML = '<span class="pqp-lead" aria-hidden="true">' + icon("i-wand") + "</span>" +
        '<div class="pqp-body"><strong>' + esc(parsed.title) + '</strong><div class="pqp-chips">' + chips.map((c) => "<span>" + esc(c) + "</span>").join("") + "</div>" +
        notices.map((notice) => '<p class="pqp-warn">' + esc(notice) + '</p>').join("") + '</div>' + usual + '<button class="pt-linkbtn" type="button" data-pt-quick-review>Edit details</button>';
    }

    function showQuickError(message) {
      const err = $("plannerQuickError");
      if (!err) return;
      err.textContent = message;
      err.hidden = false;
    }

    function submitQuickAdd() {
      const input = quickInput();
      if (!input) return;
      const raw = input.value.trim();
      if (!raw) { showQuickError('Write a plan first - try "Gym tomorrow 7am".'); input.focus(); return; }
      if (!$("plannerQuickEdit").hidden) return;
      const parsed = quickDraft();
      if (!parsed) { showQuickError('Add a plan name so it can go on your calendar - for example "Deep work tomorrow 9-11am".'); input.focus(); return; }
      const meta = quickPreviewModel(parsed);
      if (meta.unavailable.length) { showQuickError("Choose an exact time or edit the dates with no opening before adding this plan."); return; }
      const owner = meta.owner;
      const duration = meta.duration;
      const snap = H.snapshot();
      const seriesId = parsed.dates.length > 1 ? H.uid("series-") : null;
      const created = [];
      meta.placements.forEach(({date, time:startMin}, i) => {
        const plan = {
          id: H.uid("custom-"), date, time: H.minsToTime(startMin), dur: duration + " min", title: parsed.title, meta: "",
          owner, custom: true, icon: CAT_ICON[parsed.category] || "i-sparkles", category: parsed.category,
          priority: parsed.priority, energy: parsed.energy, createdAt: Date.now()
        };
        if (seriesId) { plan.seriesId = seriesId; plan.seriesIndex = i; }
        if (parsed.reminder !== undefined) plan.reminder = parsed.reminder;
        state().customEvents.push(plan);
        created.push(plan);
      });
      const first = created[0];
      state().plannerDate = first.date;
      selectedPlanId = first.id;
      quickDurationOverride = null;
      quickEdits = null;
      $("plannerQuickAdd").querySelector("span").textContent = "Add";
      input.value = "";
      const preview = $("plannerQuickPreview");
      if (preview) { preview.hidden = true; preview.innerHTML = ""; }
      focusNext = '[data-pt-plan="' + cssEsc(first.id) + '"]';
      persistAndSync();
      render();
      let message;
      if (created.length > 1) message = created.length + " plans added from " + shortDate(first.date) + ".";
      else if (parsed.explicitTime) message = '"' + parsed.title + '" added at ' + clock(meta.startMin) + (meta.conflictDates.length ? " - note the time clash." : ".");
      else message = '"' + parsed.title + '" added at ' + clock(H.timeToMins(first.time)) + " - smart time.";
      H.toast(message, H.undo(snap));
    }

    /* ---------- Timeline ---------- */
    let timelineDate = "";
    let zoomAnchorMin = null;

    function layoutColumns(plans) {
      const items = plans.map((p) => ({ plan: p, start: planStart(p), end: planEnd(p), col: 0, cols: 1 })).sort((a, b) => a.start - b.start || a.end - b.end || String(a.plan.id).localeCompare(String(b.plan.id)));
      const out = [];
      let cluster = [];
      let clusterEnd = -1;
      const flush = () => {
        if (!cluster.length) return;
        const colEnds = [];
        let cols = 0;
        cluster.forEach((it) => {
          let c = 0;
          while (c < colEnds.length && colEnds[c] > it.start) c += 1;
          colEnds[c] = it.end;
          it.col = c;
          cols = Math.max(cols, c + 1);
        });
        cluster.forEach((it) => { it.cols = cols; out.push(it); });
        cluster = [];
        clusterEnd = -1;
      };
      items.forEach((it) => {
        if (cluster.length && it.start >= clusterEnd) flush();
        cluster.push(it);
        clusterEnd = Math.max(clusterEnd, it.end);
      });
      flush();
      return out;
    }

    function currentNowMinutes() {
      const d = new Date();
      return d.getHours() * 60 + d.getMinutes();
    }

    function renderTimeline() {
      const host = $("plannerTimeline");
      const scrollEl = $("plannerTimelineScroll");
      const hint = $("plannerTimelineHint");
      const sub = $("ptTimelineSub");
      if (!host || !scrollEl) return;
      const selected = selectedDate();
      const today = H.today();
      const plans = visibleOn(selected);
      const weekly = mode() === "week";
      const hourPx = HOUR_PX[zoom] || HOUR_PX.day;
      const rangeStart = RANGE_MIN[zoom];
      const rangeEnd = RANGE_MAX;
      const totalMin = rangeEnd - rangeStart;
      const totalPx = (totalMin / 60) * hourPx;
      const now = currentNowMinutes();
      const savedTop = scrollEl.scrollTop;
      const savedLeft = scrollEl.scrollLeft;
      const dateChanged = timelineDate !== selected;
      timelineDate = selected;

      $$("[data-pt-zoom]").forEach((btn) => btn.setAttribute("aria-pressed", String(btn.dataset.ptZoom === zoom)));
      if (hint) hint.textContent = "Tap open time to add a plan. Drag a plan to move it or pull its lower edge to resize.";
      if (sub) sub.textContent = weekly ? "Select a day or a plan to open its details" : fullDate(selected);

      let html = "";
      for (let h = Math.floor(rangeStart / 60); h < 24; h++) {
        const top = ((h * 60 - rangeStart) / 60) * hourPx + 3;
        const label = h === 0 ? "12 am" : h < 12 ? h + " am" : h === 12 ? "12 pm" : (h - 12) + " pm";
        html += '<span class="pt-hour-label" aria-hidden="true" style="top:' + top + 'px">' + label + "</span>";
      }
      const layoutFor = (dayPlans) => layoutColumns(dayPlans).filter((it) => it.end > rangeStart && it.start < rangeEnd);
      const placed = layoutFor(plans);
      function dayLane(date, appointments) {
        const px = (minute) => (minute - rangeStart) * hourPx / 60;
        const light = '<div class="pt-daylight" aria-hidden="true" style="--noon:' + px(720) + 'px;--dusk:' + px(1080) + 'px"></div>';
        const marker = date === today && now >= rangeStart ? '<div class="pt-now" data-pt-now="' + date + '" aria-hidden="true" style="top:' + px(now) + 'px"><span class="pt-now-label">' + clock(now) + '</span></div>' : "";
        const gaps = freeGapsFor(date).map(([from,to]) => {
          const start = Math.max(from,rangeStart);
          const end = Math.min(to,rangeEnd);
          if (end-start < 30) return "";
          return '<button class="pt-open-gap" type="button" data-pt-slot="' + H.minsToTime(start) + '" data-pt-date="' + date + '" style="top:' + px(start) + 'px;height:' + (px(end)-px(start)) + 'px" aria-label="Add plan at ' + esc(clock(start) + ' on ' + shortDate(date)) + '">' + icon("i-plus") + '<span>' + (weekly ? fmtDur(end-start) : clock(start) + ' · ' + fmtDur(end-start) + ' open') + '</span></button>';
        }).join("");
        return light + gaps + marker + appointments.map((it) => {
        const p = it.plan;
        const cat = catOf(p), owner = ownerOf(p), done = H.isDone(p.id), selectedBlock = selectedPlanId === p.id;
        const topMin = Math.max(it.start, rangeStart) - rangeStart;
        const bottomMin = Math.min(it.end, rangeEnd) - rangeStart;
        const topPx = (topMin / 60) * hourPx;
        const heightPx = Math.max(14, ((bottomMin - topMin) / 60) * hourPx);
        const size = heightPx < 30 ? " is-tiny" : heightPx < 52 ? " is-compact" : "";
        const cls = "pt-block c-" + cat + " o-" + owner + size + (done ? " is-done" : "") + (selectedBlock ? " is-selected" : "");
        const label = p.title + ", " + clock(planStart(p)) + " to " + clock(planEnd(p)) + ", " + fmtLongDur(H.planDuration(p)) + ", " + CAT_LABEL[cat] + ", " + OWNER_LABEL[owner] + (done ? ", done" : "") + (p.fixed ? ", fixed time" : "") + ". Drag to move, pull the bottom edge to resize, double-click to edit.";
        return '<button class="' + cls + '" type="button" data-pt-plan="' + esc(p.id) + '" data-pt-owner="' + owner + '" aria-pressed="' + (selectedBlock ? "true" : "false") + '" aria-label="' + esc(label) + '" style="top:' + topPx.toFixed(1) + "px;height:" + heightPx.toFixed(1) + "px;--col:" + it.col + ";--cols:" + it.cols + '">' +
          '<span class="pt-block-time">' + clock(planStart(p)) + (weekly ? "" : " – " + clock(planEnd(p))) + "</span>" +
          "<strong>" + esc(p.title) + "</strong>" +
          '<span class="pt-block-meta">' + icon(CAT_ICON[cat]) + (p.fixed ? "Fixed · " : done ? "Done · " : "") + fmtDur(H.planDuration(p)) + " · " + CAT_LABEL[cat] + (priorityOf(p) === "high" ? " · High priority" : "") + "</span>" +
          '<span class="pt-resize" data-pt-resize="' + esc(p.id) + '" aria-hidden="true"></span>' +
          "</button>";
        }).join("");
      }
      const weekDatesShown = weekly ? weekDates(selected) : [];
      const columns = $("plannerWeekColumns");
      columns.hidden = !weekly;
      columns.innerHTML = weekDatesShown.map((day) => '<button type="button" data-pt-column="' + day + '" aria-pressed="' + (day === selected) + '">' + shortDate(day) + (day === today ? '<span>Today</span>' : '') + '</button>').join("");
      if (weekly) {
        html += '<div class="pt-week-lanes">' + weekDatesShown.map((date) =>
          '<div class="pt-week-lane' + (date === selected ? ' is-active' : '') + '" data-pt-lane="' + date + '" aria-label="' + fullDate(date) + '">' + dayLane(date, layoutFor(visibleOn(date))) + '</div>'
        ).join("") + '</div>';
      } else html += dayLane(selected, placed);
      host.classList.toggle("is-week-grid", weekly);
      host.dataset.zoom = zoom;
      host.style.height = totalPx + "px";
      host.style.setProperty("--pt-h", hourPx + "px");
      host.innerHTML = html;

      if (dateChanged) {
        let targetMin = 8 * 60;
        if (selected === today) targetMin = Math.max(rangeStart / 60, now / 60 - 1.5) * 60;
        const earliest = placed.length ? Math.min.apply(null, placed.map((it) => it.start)) : null;
        if (selected !== today && earliest !== null && earliest < targetMin) targetMin = Math.max(rangeStart, earliest - 15);
        scrollEl.scrollTop = Math.max(0, ((targetMin - rangeStart) / 60) * hourPx);
      } else if (zoomAnchorMin !== null) {
        scrollEl.scrollTop = Math.max(0, ((zoomAnchorMin - rangeStart) / 60) * hourPx - scrollEl.clientHeight / 2);
      } else {
        scrollEl.scrollTop = savedTop;
      }
      scrollEl.scrollLeft = savedLeft;
      zoomAnchorMin = null;
    }

    function updateNowMarkers() {
      const selected = selectedDate();
      const today = H.today();
      const now = currentNowMinutes();
      const rangeStart = RANGE_MIN[zoom];
      const hourPx = HOUR_PX[zoom] || HOUR_PX.day;
      const marker = document.querySelector("#plannerTimeline [data-pt-now]");
      if (marker) {
        if (marker.dataset.ptNow === today && now >= rangeStart) {
          marker.style.top = (((now - rangeStart) / 60) * hourPx) + "px";
          const lbl = marker.querySelector(".pt-now-label");
          if (lbl) lbl.textContent = clock(now);
        }
      }
      $$("[data-pt-clock-now]").forEach((g) => g.setAttribute("transform", "rotate(" + ((now / 1440) * 360).toFixed(1) + " 100 100)"));
      const chip = $("ptClockNow");
      if (chip) {
        if (selected === today) chip.textContent = "Now " + clock(now);
        else { const n = visibleOn(selected).length; chip.textContent = n ? plural(n, "plan") : "Free day"; }
      }
    }

    /* ---------- Banners: time clashes & workload ---------- */
    function conflictClusters(plans) {
      const sorted = plans.slice().sort((a, b) => planStart(a) - planStart(b) || planEnd(a) - planEnd(b));
      const clusters = [];
      let current = [];
      let end = -1;
      sorted.forEach((p) => {
        if (current.length && planStart(p) >= end) { if (current.length > 1) clusters.push(current); current = []; end = -1; }
        current.push(p);
        end = Math.max(end, planEnd(p));
      });
      if (current.length > 1) clusters.push(current);
      return clusters;
    }

    function renderBanners() {
      const host = $("plannerBanners");
      if (!host) return;
      const plans = visibleOn(selectedDate());
      const clusters = conflictClusters(plans);
      let html = "";
      const suggested = new Set();
      clusters.forEach((cluster) => {
        const sorted = cluster.slice().sort((a, b) => planStart(a) - planStart(b) || PRIORITY_RANK[priorityOf(b)] - PRIORITY_RANK[priorityOf(a)]);
        const desc = sorted.map((p) => "<b>" + esc(p.title) + "</b> (" + clock(planStart(p)) + " – " + clock(planEnd(p)) + ")").join(" overlaps ");
        const buttons = [];
        for (let i = 0; i < sorted.length && buttons.length < 3; i++) {
          for (let j = i + 1; j < sorted.length && buttons.length < 3; j++) {
            const a = sorted[i], b = sorted[j];
            if (!(planStart(a) < planEnd(b) && planStart(b) < planEnd(a))) continue;
            const candidates = [b, a];
            for (let k = 0; k < candidates.length; k++) {
              const cand = candidates[k];
              if (suggested.has(cand.id) || cand.fixed || H.isDone(cand.id)) continue;
              const slot = smartSlot(cand.date, specOf(cand), { ignoreId: cand.id });
              if (slot === null || slot === planStart(cand)) continue;
              suggested.add(cand.id);
              buttons.push('<button class="pt-banner-btn" type="button" data-pt-conflict-move="' + esc(cand.id) + '" data-pt-conflict-time="' + slot + '">Move ' + esc(cand.title) + " to " + clock(slot) + "</button>");
              break;
            }
          }
        }
        html += '<div class="pt-banner is-conflict" role="status"><span class="pt-banner-icon" aria-hidden="true">' + icon("i-alert") + '</span><div class="pt-banner-copy"><strong>Time clash</strong><p>' + desc + (sorted.length > 2 ? " - all clash." : ".") + "</p></div>" +
          (buttons.length ? '<div class="pt-banner-actions">' + buttons.join("") + "</div>" : '<span class="pt-banner-note">No open slot today - drag a block or edit a time.</span>') + "</div>";
      });

      const total = plans.reduce((sum, p) => sum + H.planDuration(p), 0);
      const cap = prefs().capacityMin || 480;
      if (total > cap) {
        const openPlans = plans.filter((p) => !p.fixed && !H.isDone(p.id));
        html += '<div class="pt-banner is-workload" role="status"><span class="pt-banner-icon" aria-hidden="true">' + icon("i-bolt") + '</span><div class="pt-banner-copy"><strong>Heavy day</strong><p>' + fmtLongDur(total) + " planned against a " + fmtLongDur(cap) + " capacity · " + fmtLongDur(total - cap) + " over.</p></div>" +
          (openPlans.length ? '<div class="pt-banner-actions"><button class="pt-banner-btn" type="button" data-pt-rebalance>' + icon("i-wand") + "Rebalance day</button></div>" : "") + "</div>";
      }
      host.innerHTML = html;
    }

    function proposeRebalance(date) {
      const cap = prefs().capacityMin || 480;
      const all = visibleOn(date);
      let total = all.reduce((sum, p) => sum + H.planDuration(p), 0);
      const movable = all.filter((p) => !p.fixed && !H.isDone(p.id)).sort((a, b) => (PRIORITY_RANK[priorityOf(a)] - PRIORITY_RANK[priorityOf(b)]) || (planStart(b) - planStart(a)));
      const moved = [];
      movable.forEach((p) => {
        if (total <= cap) return;
        const dur = H.planDuration(p);
        for (let i = 1; i <= 7; i++) {
          const targetDate = H.shiftDate(date, i);
          if (targetDate < H.today()) continue;
          const planned = moved.filter((move) => move.date === targetDate);
          const people = peopleFor(ownerOf(p));
          const load = Math.max(...people.map((who) => H.allEvents().filter((item) => item.date === targetDate && H.belongs(item, who)).reduce((sum,item) => sum + H.planDuration(item), 0)
            + planned.filter((item) => peopleFor(item.owner).includes(who)).reduce((sum,item) => sum + item.end-item.start, 0)));
          if (load + dur > cap) continue;
          const slot = smartSlot(targetDate, specOf(p), { reserved: planned });
          if (slot === null) continue;
          moved.push({ id:p.id, title:p.title, before:planStart(p), date:targetDate, start:slot, end:slot+dur, owner:ownerOf(p) });
          total -= dur;
          break;
        }
      });
      return moved;
    }

    function showRebalance() {
      const date = selectedDate();
      const moved = proposeRebalance(date);
      rebalancePreview = { date, moved };
      showPlanningDialog("Review suggested moves", moved.length ? '<form id="plannerRebalanceForm"><p>Fixed and completed plans stay in place.</p><div class="pt-move-list">' + moved.map((item) =>
        '<label><input type="checkbox" name="move" value="' + esc(item.id) + '" checked><span><strong>' + esc(item.title) + '</strong><small>' + esc(shortDate(date) + ' ' + clock(item.before)) + ' → ' + esc(shortDate(item.date) + ' ' + clock(item.start)) + '</small></span></label>'
      ).join("") + '</div><button class="btn btn-primary btn-small" type="submit">Apply selected moves</button></form>' : '<p>No flexible plans can move to an open slot under capacity in the next seven days.</p>');
    }

    function applyRebalance(form) {
      if (!rebalancePreview) return;
      const {date,moved} = rebalancePreview;
      if (date !== selectedDate() || JSON.stringify(proposeRebalance(date)) !== JSON.stringify(moved)) { showRebalance(); return; }
      const ids = new Set(new FormData(form).getAll("move"));
      const approved = moved.filter((move) => ids.has(move.id));
      if (!approved.length) { $("plannerActionDialog").close(); return; }
      const snap = H.snapshot();
      approved.forEach((move) => setPlanDateRaw(move.id, move.date, move.start));
      $("plannerActionDialog").close();
      finish(snap, plural(approved.length, "plan") + " moved.");
    }

    const PRIORITY_RANK = { low: 0, normal: 1, high: 2 };

    /* ---------- Agenda, carry-over and consistency ---------- */
    function planMetaLine(p) {
      const bits = [CAT_LABEL[catOf(p)]];
      if (priorityOf(p) === "high") bits.push("High priority");
      else if (priorityOf(p) === "low") bits.push("Low priority");
      bits.push(OWNER_LABEL[ownerOf(p)]);
      if (focusOf(p.id)) bits.push(focusOf(p.id).running ? "Focusing" : "Focus paused");
      return bits.join(" · ");
    }

    function renderAgenda() {
      const host = $("plannerAgenda");
      const title = $("plannerAgendaTitle");
      const selected = selectedDate();
      const plans = visibleOn(selected);
      if (title) title.textContent = fullDate(selected) + (selected === H.today() ? " · Today" : "");
      if (!host) return;
      if (!plans.length) {
        host.innerHTML = '<p class="planner-empty">No plans for this day.</p>';
        return;
      }
      host.innerHTML = plans.map((p) => {
        const done = H.isDone(p.id), id = esc(p.id), cat = catOf(p), owner = ownerOf(p);
        const cls = ["planner-plan", "c-" + cat, "o-" + owner, done ? "is-done" : "", selectedPlanId === p.id ? "is-selected" : ""].filter(Boolean).join(" ");
        return '<article class="' + cls + '" data-pt-row="' + id + '">' +
          '<span class="pp-time"><time datetime="' + esc(p.time) + '">' + clock(planStart(p)) + "</time><small>" + fmtDur(H.planDuration(p)) + "</small></span>" +
          '<span class="pp-icon" aria-hidden="true">' + icon(p.icon || CAT_ICON[cat] || "i-sparkles") + "</span>" +
          '<button class="pp-info" type="button" data-pt-open="' + id + '" aria-label="Open ' + esc(p.title) + '"><strong>' + esc(p.title) + "</strong><small>" + esc(planMetaLine(p)) + "</small></button>" +
          '<span class="pp-actions">' +
            '<button class="pp-act pp-check" type="button" data-pt-toggle="' + id + '" aria-pressed="' + (done ? "true" : "false") + '" aria-label="Mark ' + esc(p.title) + (done ? " as not done" : " as done") + '" title="' + (done ? "Mark as not done" : "Mark done") + '">' + icon("i-check") + "</button>" +
            '<button class="pp-act" type="button" data-pt-edit="' + id + '" aria-label="Edit ' + esc(p.title) + '" title="Edit plan">' + icon("i-pen") + "</button>" +
          "</span>" +
          "</article>";
      }).join("");
    }

    function renderCarryover() {
      const host = $("plannerCarryover");
      if (!host) return;
      const selected = selectedDate();
      const today = H.today();
      const all = H.allEvents();
      const viewKey = view();
      const undone = all.filter((p) => !H.isDone(p.id) && H.belongs(p, viewKey) && p.date < selected && H.dateDistance(p.date, selected) >= 1 && H.dateDistance(p.date, selected) <= 7);
      if (!undone.length) { host.hidden = true; host.innerHTML = ""; return; }
      const yesterday = selected === today ? undone.filter((p) => H.dateDistance(p.date, selected) === 1) : [];
      const earlier = undone.filter((p) => yesterday.indexOf(p) < 0);
      const row = (p, toToday) => {
        const d = H.dateDistance(p.date, selected);
        const ago = toToday && d === 1 ? "Yesterday" : d === 1 ? "Yesterday" : d + " days ago";
        const target = toToday && d === 1 ? today : selected;
        return '<div class="planner-carry-row"><span class="pcr-text"><strong>' + esc(p.title) + "</strong><small>" + ago + " · " + clock(planStart(p)) + " · " + OWNER_LABEL[ownerOf(p)] + "</small></span>" +
          '<button class="btn btn-secondary btn-small" type="button" data-pt-carry="' + esc(p.id) + '" data-pt-carry-date="' + target + '">' + (toToday ? "Move to today" : "Bring forward") + "</button></div>";
      };
      let html = "<h4>Still open from earlier</h4>";
      if (yesterday.length) html += '<div class="pcr-group"><h5>Yesterday</h5>' + yesterday.map((p) => row(p, true)).join("") + "</div>";
      if (earlier.length) html += '<div class="pcr-group"><h5>' + (selected === today ? "Earlier this week" : "Before this day") + "</h5>" + earlier.map((p) => row(p, false)).join("") + "</div>";
      host.hidden = false;
      host.innerHTML = html;
    }

    /* Year-long consistency heatmap with a category filter and day status line. */
    const CONSISTENCY_MIN_YEAR = 2000;
    const CONSISTENCY_MAX_YEAR = 2100;
    let consistencyYear = null;
    let consistencyCategory = "";
    const consistencyActive = { today: "", planner: "" };
    const consistencyData = { today: null, planner: null };

    function consistencyDayText(data, date) {
      const day = dateObj(date);
      const label = WEEKDAYS[wdIndex(date)] + ", " + day.getDate() + " " + MONTHS_SHORT[day.getMonth()];
      const total = data.scheduled.get(date) || 0;
      const kept = data.done.get(date) || 0;
      const pct = total ? Math.round(kept / total * 100) : 0;
      return label + " · " + (date > data.today ? "Pending · " : "") + kept + " of " + plural(total, "plan") + " · " + pct + "%";
    }

    function updateConsistencyFooter(dashboard) {
      const key = dashboard ? "today" : "planner";
      const data = consistencyData[key];
      const summary = $(dashboard ? "todayConsistencySummary" : "consistencySummary");
      if (!data || !summary) return;
      summary.textContent = consistencyDayText(data, consistencyActive[key] || data.fallback);
    }

    function renderConsistency(dashboard = false) {
      const key = dashboard ? "today" : "planner";
      const grid = $(dashboard ? "todayConsistencyGrid" : "consistencyGrid");
      if (!grid) return;
      const today = H.today();
      const todayYear = Number(today.slice(0, 4));
      const year = clamp(consistencyYear == null ? todayYear : consistencyYear, CONSISTENCY_MIN_YEAR, CONSISTENCY_MAX_YEAR);
      const cat = consistencyCategory;
      const selected = dashboard ? today : selectedDate();
      const attr = dashboard ? "data-today-heat" : "data-pt-heat";
      const focused = grid.contains(document.activeElement) ? document.activeElement.getAttribute(attr) : null;
      const remembered = grid.querySelector(`[${attr}][tabindex="0"]`)?.getAttribute(attr);
      const jan1 = year + "-01-01";
      const dec31 = year + "-12-31";
      const start = weekStart(jan1);
      const end = H.shiftDate(weekStart(dec31), 6);
      const cols = Math.round((H.dateDistance(start, end) + 1) / 7);
      const viewKey = view();
      const scheduled = new Map();
      const done = new Map();
      H.allEvents().forEach((p) => {
        if (p.date < jan1 || p.date > dec31 || !H.belongs(p, viewKey)) return;
        if (cat && catOf(p) !== cat) return;
        scheduled.set(p.date, (scheduled.get(p.date) || 0) + 1);
        if (H.isDone(p.id)) done.set(p.date, (done.get(p.date) || 0) + 1);
      });
      let cells = "";
      for (let w = 0; w < cols; w++) {
        for (let d = 0; d < 7; d++) {
          const date = H.shiftDate(start, w * 7 + d);
          if (date < jan1 || date > dec31) { cells += '<span class="consistency-blank" aria-hidden="true"></span>'; continue; }
          const count = done.get(date) || 0;
          const total = scheduled.get(date) || 0;
          const level = Math.min(4, count);
          const label = fullDate(date) + ": " + (count ? plural(count, "plan") + " completed" : "no completed plans") + (total ? " of " + plural(total, "scheduled") : "");
          if (date > today) {
            cells += '<span class="consistency-future" data-consistency-date="' + date + '" data-level="0" aria-hidden="true" title="' + esc(label) + '"></span>';
            continue;
          }
          cells += '<button type="button" ' + attr + '="' + date + '" data-consistency-date="' + date + '" tabindex="-1" data-level="' + level + '" ' + (dashboard ? (date === today ? 'aria-current="date" ' : '') : 'aria-pressed="' + (date === selected) + ' ') + 'aria-label="' + esc(label) + '" title="' + esc(label) + '"></button>';
        }
      }
      grid.style.setProperty("--cols", String(cols));
      grid.innerHTML = cells;
      const months = $(dashboard ? "todayConsistencyMonths" : "consistencyMonths");
      if (months) {
        months.style.setProperty("--cols", String(cols));
        months.innerHTML = MONTHS_SHORT.map((name, index) => {
          const first = year + "-" + pad2(index + 1) + "-01";
          const col = Math.round(H.dateDistance(start, weekStart(first)) / 7);
          return '<span class="consistency-month" style="grid-column:' + (col + 1) + '">' + name + "</span>";
        }).join("");
      }
      const fallback = year === todayYear ? today : year < todayYear ? dec31 : jan1;
      const wanted = focused || (dashboard ? consistencyData[key]?.base || remembered : "");
      let stop = wanted && wanted >= jan1 && wanted <= dec31 && wanted <= today ? wanted : "";
      if (!stop) stop = selected >= jan1 && selected <= dec31 && selected <= today ? selected : fallback <= today ? fallback : "";
      const stopButton = stop ? grid.querySelector(`[${attr}="${stop}"]`) : null;
      if (stopButton) stopButton.setAttribute("tabindex", "0");
      if (focused) grid.querySelector('[tabindex="0"]')?.focus({ preventScroll: true });
      const baseDate = stop || fallback;
      // A fresh render shows the selected day again unless the pointer or focus is still on a cell in the grid.
      const active = consistencyActive[key];
      const inYear = active && active >= jan1 && active <= dec31 && active <= today;
      consistencyActive[key] = (focused || grid.matches(":hover")) && inYear ? active : baseDate;
      consistencyData[key] = { year, today, scheduled, done, fallback: baseDate, base: baseDate };
      for (const scope of ["today", "week"]) {
        const root = document.querySelector('[data-consistency-scope="' + scope + '"]');
        if (!root) continue;
        const select = root.querySelector("[data-consistency-category]");
        if (select && select.value !== cat) select.value = cat;
        const label = root.querySelector("[data-consistency-year-label]");
        if (label) label.textContent = String(year);
        root.querySelectorAll("[data-consistency-year]").forEach((button) => {
          const step = Number(button.dataset.consistencyYear);
          button.disabled = step < 0 ? year <= CONSISTENCY_MIN_YEAR : year >= CONSISTENCY_MAX_YEAR;
        });
      }
      updateConsistencyFooter(dashboard);
    }

    function moveConsistencyFocus(event) {
      const grid = event.currentTarget;
      if (!event.target.matches("button")) return;
      const buttons = [...grid.querySelectorAll("button")];
      const index = buttons.indexOf(event.target);
      const step = { ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1 }[event.key];
      if (step === undefined && !["Home", "End"].includes(event.key)) return;
      event.preventDefault();
      const next = event.key === "Home" ? 0 : event.key === "End" ? buttons.length - 1 : clamp(index + step, 0, buttons.length - 1);
      grid.querySelector('[tabindex="0"]')?.setAttribute("tabindex", "-1");
      buttons[next].tabIndex = 0;
      buttons[next].focus();
    }

    /* ---------- Plan detail panel ---------- */
    function renderDetail() {
      const host = $("planDetail");
      if (!host) return;
      const plan = selectedPlanId ? findPlan(selectedPlanId) : null;
      const selected = selectedDate();
      if (!plan || plan.date !== selected) {
        if (selectedPlanId && (!plan || plan.date !== selected)) selectedPlanId = null;
        host.hidden = true;
        host.innerHTML = "";
        return;
      }
      const id = esc(plan.id), title = esc(plan.title), cat = catOf(plan), owner = ownerOf(plan), prio = priorityOf(plan);
      const done = H.isDone(plan.id);
      const f = focusOf(plan.id);
      const raw = rawPlan(plan.id) || plan;
      const steps = Array.isArray(raw.subtasks) ? raw.subtasks : [];
      const stepsDone = steps.filter((st) => st.done).length;
      const notes = plan.notes || plan.meta || "";
      const currentReminder = Number.isInteger(plan.reminder) ? String(plan.reminder) : "auto";
      const reminderOptions = REMINDER_OPTIONS.slice();
      if (currentReminder !== "auto" && !reminderOptions.some((o) => o[0] === currentReminder)) reminderOptions.push([currentReminder, fmtLongDur(Number(currentReminder)) + " before"]);
      const reminderSelect = reminderOptions.map(([value, text]) => '<option value="' + value + '"' + (value === currentReminder ? " selected" : "") + ">" + esc(text) + "</option>").join("");

      let focusHtml = "";
      if (f) {
        focusHtml = '<div class="pt-focus' + (f.running ? " is-running" : "") + '">' +
          '<div class="pt-focus-display"><span class="pt-focus-label">' + (f.running ? '<i class="pt-pulse" aria-hidden="true"></i>Focusing now' : "Focus paused") + '</span><output class="pt-focus-clock" data-pt-focus-clock aria-label="Focus time">' + fmtFocus(focusElapsed(f)) + "</output></div>" +
          '<div class="pt-focus-actions">' +
            '<button class="btn ' + (f.running ? "btn-secondary" : "btn-primary") + ' btn-small" type="button" data-pt-focus="toggle">' + icon(f.running ? "i-pause" : "i-play") + "<span>" + (f.running ? "Pause" : "Resume") + "</span></button>" +
            '<button class="btn btn-secondary btn-small" type="button" data-pt-focus="stop">' + icon("i-stop") + "<span>Stop</span></button>" +
          "</div></div>";
      } else {
        focusHtml = '<div class="pt-focus">' +
          '<div class="pt-focus-display"><span class="pt-focus-label">' + icon("i-clock") + "Focus timer</span><span class=\"pt-focus-target\">" + fmtLongDur(H.planDuration(plan)) + " session</span></div>" +
          '<div class="pt-focus-actions"><button class="btn btn-secondary btn-small" type="button" data-pt-focus="start">' + icon("i-play") + "<span>Start focus</span></button></div>" +
          "</div>";
      }

      const stepsHtml = steps.length
        ? '<ul class="pt-sub-list">' + steps.map((st) => '<li class="pt-sub' + (st.done ? " is-done" : "") + '">' +
            '<button class="pt-sub-tick" type="button" data-pt-subtask="' + esc(st.id) + '" data-pt-sub-plan="' + id + '" aria-pressed="' + (st.done ? "true" : "false") + '" aria-label="' + (st.done ? "Mark step not done: " : "Mark step done: ") + esc(st.title) + '">' + icon("i-check") + "</button>" +
            '<span class="pt-sub-title">' + esc(st.title) + "</span>" +
            '<button class="pt-sub-remove" type="button" data-pt-sub-remove="' + esc(st.id) + '" data-pt-sub-plan="' + id + '" aria-label="Remove step ' + esc(st.title) + '">' + icon("i-x") + "</button>" +
          "</li>").join("") + "</ul>"
        : '<p class="pt-subs-empty">Break this plan into small steps.</p>';
      const atLimit = steps.length >= 20;

      host.hidden = false;
      host.innerHTML = '<div class="pt-detail-inner">' +
        '<header class="pt-detail-head">' +
          '<div class="pt-detail-title"><span class="pt-tag c-' + cat + '">' + icon(CAT_ICON[cat]) + CAT_LABEL[cat] + "</span>" +
            '<h3 id="planDetailTitle">' + title + "</h3>" +
            '<p class="pt-detail-meta">' + clock(planStart(plan)) + " – " + clock(planEnd(plan)) + " · " + fmtLongDur(H.planDuration(plan)) + " · " + OWNER_LABEL[owner] + (done ? " · Done" : "") + "</p></div>" +
          '<button class="pt-iconbtn pt-detail-close" type="button" data-pt-detail="close" aria-label="Close plan details" title="Close details">' + icon("i-x") + "</button>" +
        "</header>" +
        '<div class="pt-detail-actions">' +
          '<button class="btn ' + (done ? "btn-secondary" : "btn-primary") + ' btn-small" type="button" data-pt-detail="done">' + icon("i-check") + "<span>" + (done ? "Mark not done" : "Mark done") + "</span></button>" +
          '<button class="btn btn-secondary btn-small" type="button" data-pt-detail="move">' + icon("i-clock") + "<span>Move to…</span></button>" +
          '<button class="pt-flagbtn" type="button" data-pt-detail="fixed" aria-pressed="' + (plan.fixed === true) + '">' + icon("i-flag") + "<span>Fixed time</span></button>" +
          '<button class="btn btn-secondary btn-small" type="button" data-pt-detail="edit">' + icon("i-pen") + "<span>Edit</span></button>" +
          '<button class="btn btn-secondary btn-small" type="button" data-pt-detail="duplicate">' + icon("i-copy") + "<span>Duplicate</span></button>" +
          '<button class="pt-flagbtn' + (prio === "high" ? " is-on" : "") + '" type="button" data-pt-detail="priority" aria-pressed="' + (prio === "high" ? "true" : "false") + '" title="' + (prio === "high" ? "Remove high priority" : "Mark as high priority") + '">' + icon("i-flag") + "<span>" + (prio === "high" ? "High priority" : "Set high priority") + "</span></button>" +
          '<button class="pt-flagbtn pt-danger-ghost" type="button" data-pt-detail="delete">' + icon("i-trash") + "<span>Delete</span></button>" +
        "</div>" +
        focusHtml +
        (notes ? '<div class="pt-notes-wrap"><h4>Notes</h4><p class="pt-notes">' + esc(notes) + "</p></div>" : "") +
        '<div class="pt-subs">' +
          '<div class="pt-subs-head"><h4>Steps</h4><span>' + (steps.length ? stepsDone + " of " + steps.length + " done" : "None yet") + "</span></div>" +
          stepsHtml +
          '<form class="pt-sub-form" data-pt-sub-form="' + id + '" novalidate>' +
            '<label class="sr-only" for="ptSubInput">Add a step</label>' +
            '<input id="ptSubInput" data-pt-sub-input="' + id + '" type="text" maxlength="90" placeholder="' + (atLimit ? "Step limit reached" : "Add a step...") + '" autocomplete="off"' + (atLimit ? " disabled" : "") + " />" +
            '<button class="btn btn-secondary btn-small" type="submit"' + (atLimit ? " disabled" : "") + ">" + icon("i-plus") + "<span>Add step</span></button>" +
          "</form>" +
        "</div>" +
        '<label class="pt-reminder"><span>' + icon("i-bell") + "Remind me</span><select data-pt-reminder=\"" + id + '" aria-label="Reminder for ' + title + '">' + reminderSelect + "</select></label>" +
        "</div>";
    }

    /* ---------- Rail: 24-hour clock, balance, energy & availability ---------- */
    function polar(cx, cy, r, minute) {
      const a = ((((minute % 1440) + 1440) % 1440) / 1440) * Math.PI * 2 - Math.PI / 2;
      return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
    }

    function arcPath(cx, cy, r, start, end) {
      let s = clamp(start, 0, 1440), e = clamp(end, 0, 1440);
      if (e - s >= 1439.5) e = 1439.5;
      if (e - s < 1) return "";
      const p1 = polar(cx, cy, r, s), p2 = polar(cx, cy, r, e);
      return "M" + p1[0].toFixed(1) + " " + p1[1].toFixed(1) + " A" + r + " " + r + " 0 " + (e - s > 720 ? 1 : 0) + " 1 " + p2[0].toFixed(1) + " " + p2[1].toFixed(1);
    }

    function renderClock() {
      const host = $("plannerClock");
      if (!host) return;
      const selected = selectedDate();
      const plans = visibleOn(selected);
      const total = plans.reduce((sum, p) => sum + H.planDuration(p), 0);
      let ticks = "";
      for (let h = 0; h < 24; h++) {
        const major = h % 6 === 0;
        const p1 = polar(100, 100, major ? 83 : 86.5, h * 60), p2 = polar(100, 100, 91, h * 60);
        ticks += '<line class="pt-clock-tick' + (major ? " is-major" : "") + '" x1="' + p1[0].toFixed(1) + '" y1="' + p1[1].toFixed(1) + '" x2="' + p2[0].toFixed(1) + '" y2="' + p2[1].toFixed(1) + '"></line>';
      }
      const labels = [[0, "12a"], [360, "6a"], [720, "12p"], [1080, "6p"]].map(([min, text]) => {
        const p = polar(100, 100, 64, min);
        return '<text class="pt-clock-label" x="' + p[0].toFixed(1) + '" y="' + p[1].toFixed(1) + '" text-anchor="middle" dominant-baseline="central">' + text + "</text>";
      }).join("");
      let arcs = "";
      plans.forEach((p) => {
        const d = arcPath(100, 100, 78, planStart(p), planEnd(p));
        if (!d) return;
        const owner = ownerOf(p);
        arcs += '<path class="pt-clock-arc o-' + owner + (H.isDone(p.id) ? " is-done" : "") + '" d="' + d + '"><title>' + esc(p.title + " · " + clock(planStart(p)) + " – " + clock(planEnd(p))) + "</title></path>";
      });
      const nowMargin = ((nowMinutes() / 1440) * 360).toFixed(1);
      const nowGroup = selected === H.today() ? '<g data-pt-clock-now transform="rotate(' + nowMargin + ' 100 100)"><line class="pt-clock-now-line" x1="100" y1="100" x2="100" y2="27"></line><circle class="pt-clock-now-dot" cx="100" cy="27" r="4.2"></circle></g>' : "";
      const stateLabel = plans.length ? fmtLongDur(total) + " planned across " + plural(plans.length, "plan") : "No plans yet";
      host.innerHTML = '<svg viewBox="0 0 200 200" role="img" aria-label="24-hour clock. ' + esc(stateLabel + ".") + '">' +
        '<circle class="pt-clock-track" cx="100" cy="100" r="78"></circle>' +
        ticks + arcs + labels + nowGroup +
        '<text class="pt-clock-total" x="100" y="96" text-anchor="middle">' + fmtDur(total) + '</text>' +
        '<text class="pt-clock-cap" x="100" y="112" text-anchor="middle">' + (plans.length ? "planned" : "open day") + "</text>" +
        "</svg>";
      updateNowMarkers();
    }

    function renderBalance() {
      const host = $("plannerBalance");
      const chip = $("ptBalanceTotal");
      if (!host) return;
      const plans = visibleOn(selectedDate());
      const totals = {};
      let total = 0;
      plans.forEach((p) => { const cat = catOf(p), d = H.planDuration(p); totals[cat] = (totals[cat] || 0) + d; total += d; });
      const used = CATEGORIES.filter((c) => totals[c] > 0).sort((a, b) => totals[b] - totals[a] || CATEGORIES.indexOf(a) - CATEGORIES.indexOf(b));
      if (chip) chip.textContent = fmtDur(total);
      let start = 0;
      const segments = used.map((cat) => {
        const share = (totals[cat] / total) * 1440;
        const d = arcPath(48, 48, 34, start, start + share);
        start += share;
        return '<path class="pt-ring-seg" d="' + d + '" stroke="' + colorOf({ category: cat }) + '"></path>';
      }).join("");
      const ring = '<div class="pt-balance-ring"><svg viewBox="0 0 96 96" role="img" aria-label="' + esc(total ? fmtLongDur(total) + " planned: " + used.map((c) => CAT_LABEL[c] + " " + fmtLongDur(totals[c])).join(", ") : "Nothing planned yet") + '">' +
        '<circle class="pt-ring-track" cx="48" cy="48" r="34"></circle>' + segments +
        '<text class="pt-ring-total" x="48" y="47" text-anchor="middle">' + fmtDur(total) + '</text><text class="pt-ring-cap" x="48" y="60" text-anchor="middle">planned</text></svg></div>';
      if (!total) {
        host.innerHTML = ring + '<p class="pt-empty">Nothing planned yet.</p>';
        return;
      }
      const bars = used.map((cat) => {
        const pct = Math.round((totals[cat] / total) * 100);
        return '<div class="pt-bar-row"><div class="pt-bar-head"><span><i style="background:' + colorOf({ category: cat }) + '"></i>' + CAT_LABEL[cat] + "</span><small>" + fmtDur(totals[cat]) + " · " + pct + '%</small></div><div class="pt-bar-track"><i style="width:' + Math.max(3, pct) + "%;background:" + colorOf({ category: cat }) + '"></i></div></div>';
      }).join("");
      host.innerHTML = ring + '<div class="pt-bars">' + bars + "</div>";
    }

    function mergeRanges(ranges) {
      const sorted = ranges.map((r) => [r[0], r[1]]).sort((a, b) => a[0] - b[0]);
      const out = [];
      sorted.forEach((r) => {
        const last = out[out.length - 1];
        if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]); else out.push(r);
      });
      return out;
    }

    function laneText(ranges) {
      if (!ranges.length) return "none";
      return ranges.map(([a, b]) => clock(a) + " – " + clock(b)).join(", ");
    }

    function renderEnergy() {
      const host = $("plannerEnergy");
      if (!host) return;
      const selected = selectedDate();
      const p = prefs();
      const capacity = clamp(Number(p.capacityMin) || 480, 120, 1080);
      const caps = [120, 180, 240, 300, 360, 420, 480, 540, 600, 720, 840, 960, 1080];
      if (caps.indexOf(capacity) < 0) caps.push(capacity);
      caps.sort((a, b) => a - b);
      const capOptions = caps.map((m) => '<option value="' + m + '"' + (m === capacity ? " selected" : "") + ">" + (m % 60 === 0 ? m / 60 + (m === 60 ? " hour" : " hours") : fmtLongDur(m)) + "</option>").join("");
      let bars = "";
      for (let h = 6; h < 24; h++) {
        const level = energyAt(h * 60 + 30);
        const height = level === "high" ? 100 : level === "medium" ? 62 : 32;
        bars += '<i class="pt-ebar" data-level="' + level + '" style="height:' + height + '%" title="' + clock(h * 60 + 30) + " · " + ENERGY_LABEL[level] + '"></i>';
      }
      const allDay = H.allEvents().filter((plan) => plan.date === selected);
      const ranges = (who) => allDay.filter((plan) => who === "poppy" ? (["poppy", "us", "split"].indexOf(ownerOf(plan)) >= 0) : (["tany", "us", "split"].indexOf(ownerOf(plan)) >= 0)).map((plan) => [planStart(plan), planEnd(plan)]);
      const poppyBusy = mergeRanges(ranges("poppy"));
      const tanyBusy = mergeRanges(ranges("tany"));
      const union = mergeRanges(poppyBusy.concat(tanyBusy));
      const freeBoth = [];
      let cursor = DAY_START;
      union.forEach(([a, b]) => {
        if (b <= DAY_START || a >= RANGE_MAX) return;
        const s = Math.max(a, DAY_START), e = Math.min(b, RANGE_MAX);
        if (s > cursor) freeBoth.push([cursor, s]);
        cursor = Math.max(cursor, e);
      });
      if (cursor < RANGE_MAX) freeBoth.push([cursor, RANGE_MAX]);
      const span = RANGE_MAX - DAY_START;
      const lane = (label, cls, rangesList, modeFree) => {
        const segs = rangesList.map(([a, b]) => {
          const s = Math.max(a, DAY_START), e = Math.min(b, RANGE_MAX);
          if (e <= s) return "";
          const left = ((s - DAY_START) / span) * 100, width = ((e - s) / span) * 100;
          return '<i class="' + cls + '" style="left:' + left.toFixed(2) + "%;width:" + width.toFixed(2) + '%"></i>';
        }).join("");
        const text = modeFree ? "Both free: " + laneText(rangesList) : label + " busy: " + laneText(rangesList);
        return '<div class="pt-lane"><span class="pt-lane-name">' + label + '</span><div class="pt-lane-bar" role="img" aria-label="' + esc(text) + '" title="' + esc(text) + '">' + segs + "</div></div>";
      };
      host.innerHTML = '<div class="pt-energy-bars" aria-hidden="true">' + bars + '</div><div class="pt-energy-axis" aria-hidden="true"><span>6 am</span><span>12 pm</span><span>6 pm</span><span>12 am</span></div>' +
        '<p class="pt-energy-note">Peak focus 9 am – 12 pm · natural dip 1 – 3 pm.</p>' +
        '<div class="pt-energy-prefs"><label>Daily capacity <select id="plannerCapacity" aria-label="Daily capacity in hours">' + capOptions + '</select></label><label class="pt-check"><input type="checkbox" id="plannerEnergyAware"' + (p.energyAware !== false ? " checked" : "") + " /><span>Energy-aware timing</span></label></div>" +
        '<div class="pt-lanes" aria-label="Who is free between 6 am and midnight">' +
          lane("Poppy", "is-poppy", poppyBusy, false) +
          lane("Tany", "is-tany", tanyBusy, false) +
          lane("Together free", "is-free", freeBoth, true) +
        "</div>";
    }

    /* ---------- Rail: goals ---------- */
    let goalFormOpen = false;

    function setGoalFormOpen(open) {
      goalFormOpen = !!open;
      const form = $("plannerGoalForm");
      const toggle = document.querySelector("[data-pt-goal-toggle]");
      if (form) form.hidden = !goalFormOpen;
      if (toggle) toggle.setAttribute("aria-expanded", String(goalFormOpen));
      if (goalFormOpen) {
        const err = $("plannerGoalError");
        if (err) { err.hidden = true; err.textContent = ""; }
        requestAnimationFrame(() => { const input = $("plannerGoalHours"); if (input) input.focus({ preventScroll: true }); });
      }
    }

    function showGoalError(message) {
      const err = $("plannerGoalError");
      if (!err) return;
      err.textContent = message;
      err.hidden = false;
    }

    function weekPlansFor(selected) {
      const days = weekDates(selected);
      const first = days[0], last = days[6];
      return H.allEvents().filter((p) => H.belongs(p, view()) && p.date >= first && p.date <= last);
    }

    function goalMinutes(goal, plans) {
      if (!goal) return 0;
      if (goal.metric === "any") return plans.reduce((sum, p) => sum + H.planDuration(p), 0);
      if (goal.metric === "together") return plans.filter((p) => ownerOf(p) === "us" || ownerOf(p) === "split").reduce((sum, p) => sum + H.planDuration(p), 0);
      return plans.filter((p) => catOf(p) === goal.metric).reduce((sum, p) => sum + H.planDuration(p), 0);
    }

    function submitGoal() {
      const metricEl = $("plannerGoalMetric");
      const hoursEl = $("plannerGoalHours");
      if (!metricEl || !hoursEl) return;
      const metric = metricEl.value;
      const hours = Number(hoursEl.value);
      if (!Object.prototype.hasOwnProperty.call(GOAL_LABELS, metric)) { showGoalError("Choose a goal area."); metricEl.focus(); return; }
      if (!hoursEl.value.trim() || !Number.isFinite(hours)) { showGoalError("Enter how many hours a week you want to aim for."); hoursEl.focus(); return; }
      if (hours < 0.5 || hours > 60) { showGoalError("Choose between 0.5 and 60 hours a week."); hoursEl.focus(); return; }
      const s = state();
      if (!Array.isArray(s.plannerGoals)) s.plannerGoals = [];
      if (s.plannerGoals.length >= 6) { showGoalError("You can keep up to 6 weekly goals. Remove one to add another."); return; }
      if (s.plannerGoals.some((g) => g.metric === metric)) { showGoalError("You already have a " + GOAL_LABELS[metric] + " goal - remove it first to change the target."); metricEl.focus(); return; }
      const targetMin = clamp(Math.round(hours * 60), 30, 3600);
      s.plannerGoals.push({ id: H.uid("goal-"), label: GOAL_LABELS[metric], metric, targetMin });
      H.persist();
      goalFormOpen = false;
      const err = $("plannerGoalError"); if (err) { err.hidden = true; err.textContent = ""; }
      hoursEl.value = "";
      render();
      H.toast("Weekly goal added: " + fmtLongDur(targetMin) + " of " + GOAL_LABELS[metric] + ".");
    }

    function removeGoal(id) {
      const s = state();
      if (!Array.isArray(s.plannerGoals)) return;
      const goal = s.plannerGoals.find((g) => g.id === id);
      if (!goal) return;
      const snap = H.snapshot();
      s.plannerGoals = s.plannerGoals.filter((g) => g.id !== id);
      H.persist();
      render();
      H.toast(goal.label + " goal removed.", H.undo(snap));
    }

    function renderGoals() {
      const host = $("plannerGoals");
      if (!host) return;
      const s = state();
      const goals = Array.isArray(s.plannerGoals) ? s.plannerGoals : [];
      const plans = weekPlansFor(selectedDate());
      const form = $("plannerGoalForm");
      const toggle = document.querySelector("[data-pt-goal-toggle]");
      if (form) form.hidden = !goalFormOpen;
      if (toggle) toggle.setAttribute("aria-expanded", String(goalFormOpen));
      if (!goals.length) { host.innerHTML = '<p class="pt-empty">No weekly goals yet. Add one to track what matters this week.</p>'; return; }
      host.innerHTML = goals.map((g) => {
        const done = goalMinutes(g, plans);
        const pct = g.targetMin > 0 ? Math.round((done / g.targetMin) * 100) : 0;
        return '<div class="pt-goal" data-pt-goal="' + esc(g.id) + '">' +
          '<div class="pt-goal-head"><strong>' + esc(g.label) + "</strong><span>" + fmtLongDur(done) + " of " + fmtLongDur(g.targetMin) + "</span></div>" +
          '<span class="pt-goal-value">' + pct + "%</span>" +
          '<button class="pt-goal-remove" type="button" data-pt-goal-remove="' + esc(g.id) + '" aria-label="Remove ' + esc(g.label) + ' goal" title="Remove goal">' + icon("i-x") + "</button>" +
          '<div class="pt-goal-track" role="progressbar" aria-valuemin="0" aria-valuemax="' + g.targetMin + '" aria-valuenow="' + Math.min(done, g.targetMin) + '" aria-label="' + esc(g.label) + ' weekly goal"><i class="pt-goal-fill" style="width:' + Math.min(100, pct) + '%"></i></div>' +
          "</div>";
      }).join("");
    }

    /* ---------- Rail: upcoming priorities ---------- */
    function renderPriorities() {
      const host = $("plannerPriority");
      if (!host) return;
      const selected = selectedDate();
      const today = H.today();
      const from = selected > today ? selected : today;
      const until = H.shiftDate(from, 30);
      const list = H.allEvents().filter((p) => H.belongs(p, view()) && !H.isDone(p.id) && priorityOf(p) === "high" && p.date >= from && p.date <= until).slice(0, 5);
      if (!list.length) { host.innerHTML = '<p class="pt-empty">No high-priority plans ahead.</p>'; return; }
      host.innerHTML = list.map((p) => '<button class="pt-prio" type="button" data-pt-prio="' + esc(p.id) + '" aria-label="Open ' + esc(p.title) + " on " + esc(fullDate(p.date)) + " at " + clock(planStart(p)) + '">' +
        '<span class="pt-prio-date"><strong>' + esc(relDay(p.date, today)) + "</strong><small>" + clock(planStart(p)) + "</small></span>" +
        '<span class="pt-prio-title">' + esc(p.title) + "</span>" +
        '<span class="pt-prio-go" aria-hidden="true">' + icon("i-chevron-right") + "</span></button>").join("");
    }

    /* ---------- Rail: habits today ---------- */
    function renderHabits() {
      const host = $("plannerHabits");
      if (!host) return;
      const anchors = H.anchorState ? H.anchorState() : { items: [] };
      const basics = H.basicsState ? H.basicsState() : { items: [] };
      const aItems = anchors.items || [], bItems = basics.items || [];
      const aDone = aItems.filter((a) => a.done).length, bDone = bItems.filter((b) => b.done).length;
      const chips = (items, attr, kind) => items.length ? '<div class="pt-habit-chips">' + items.map((item) => '<button class="pt-habit' + (item.done ? " is-done" : "") + (item.linked ? " is-linked" : "") + '" type="button" ' + attr + '="' + esc(item.id) + '" aria-pressed="' + (item.done ? "true" : "false") + '"' + (item.linked ? ' title="Follows your tracker - log there and it ticks itself"' : "") + ">" + icon(item.linked ? "i-bolt" : "i-check") + "<span>" + esc(item.title || item.label) + "</span></button>").join("") + "</div>" : '<p class="pt-empty">' + (kind === "anchor" ? "No little anchors yet." : "No daily basics set up.") + "</p>";
      host.innerHTML = '<div class="pt-habit-group' + (aItems.length && aDone === aItems.length ? " is-complete" : "") + '"><div class="pt-habit-head"><h4>Little anchors</h4><span>' + aDone + "/" + aItems.length + '</span></div>' + chips(aItems, "data-pt-anchor", "anchor") + "</div>" +
        '<div class="pt-habit-group' + (bItems.length && bDone === bItems.length ? " is-complete" : "") + '"><div class="pt-habit-head"><h4>Daily basics</h4><span>' + bDone + "/" + bItems.length + '</span></div>' + chips(bItems, "data-pt-basic", "basic") + "</div>";
    }

    /* ---------- Rail: weekly insights and open time ---------- */
    function freeGapsFor(date) {
      const today = H.today();
      const from = 8 * 60, to = 21 * 60;
      let start = from;
      if (date === today) start = Math.max(from, Math.ceil(nowMinutes() / 15) * 15);
      if (start >= to) return [];
      const ranges = mergeRanges(visibleOn(date).map((p) => [planStart(p), planEnd(p)]));
      const gaps = [];
      let cursor = start;
      ranges.forEach(([a, b]) => {
        if (b <= cursor || a >= to) return;
        if (a > cursor) gaps.push([cursor, Math.min(a, to)]);
        cursor = Math.max(cursor, b);
      });
      if (cursor < to) gaps.push([cursor, to]);
      return gaps.filter(([a, b]) => b - a >= 30);
    }

    function renderInsights() {
      const listHost = $("plannerInsights");
      const freeHost = $("plannerFree");
      const chip = $("ptInsightsWeek");
      if (!listHost) return;
      const selected = selectedDate();
      const today = H.today();
      const days = weekDates(selected);
      if (chip) chip.textContent = weekLabel(days[0], days[6]);
      const plans = weekPlansFor(selected);
      const lines = [];
      if (!plans.length) {
        lines.push("Nothing planned this week yet.");
      } else {
        const totalMin = plans.reduce((sum, p) => sum + H.planDuration(p), 0);
        const doneCount = plans.filter((p) => H.isDone(p.id)).length;
        const byDay = {};
        const byCat = {};
        let highCount = 0;
        plans.forEach((p) => {
          const d = H.planDuration(p);
          byDay[p.date] = (byDay[p.date] || 0) + d;
          const cat = catOf(p);
          byCat[cat] = (byCat[cat] || 0) + d;
          if (priorityOf(p) === "high") highCount += 1;
        });
        let busiestDate = null, busiestMin = -1;
        Object.keys(byDay).sort().forEach((date) => { if (byDay[date] > busiestMin) { busiestMin = byDay[date]; busiestDate = date; } });
        const topCat = Object.keys(byCat).sort((a, b) => byCat[b] - byCat[a] || CATEGORIES.indexOf(a) - CATEGORIES.indexOf(b))[0];
        if (busiestDate) lines.push("Busiest day: " + fullDate(busiestDate) + " · " + fmtLongDur(busiestMin) + ".");
        lines.push("Most planned time: " + CAT_LABEL[topCat] + " · " + fmtLongDur(byCat[topCat]) + " (" + Math.round((byCat[topCat] / totalMin) * 100) + "%).");
        lines.push(doneCount + " of " + plans.length + " plans kept · " + fmtLongDur(totalMin) + " planned.");
        if (highCount) lines.push(highCount + " high-priority " + (highCount === 1 ? "plan" : "plans") + " this week.");
      }
      listHost.innerHTML = '<ul class="pt-insight-list">' + lines.map((line) => '<li class="pt-insight"><span class="pt-insight-dot" aria-hidden="true"></span><span>' + esc(line) + "</span></li>").join("") + "</ul>";

      if (!freeHost) return;
      const gaps = freeGapsFor(selected).slice(0, 3);
      let html = '<div class="pt-free-head"><h4>Open time · ' + esc(selected === today ? "Today" : shortDate(selected)) + "</h4><span>8 am – 9 pm</span></div>";
      if (!gaps.length) html += '<p class="pt-empty">No open gaps of 30 min or more between 8 am and 9 pm.</p>';
      else html += gaps.map(([a, b]) => '<div class="pt-slot-row"><span class="pt-slot-time"><strong>' + clock(a) + " – " + clock(b) + "</strong><small>" + fmtDur(b - a) + ' free</small></span><button class="pt-slot-btn" type="button" data-pt-slot="' + H.minsToTime(a) + '" aria-label="Plan something at ' + clock(a) + " on " + esc(shortDate(selected)) + '">' + icon("i-plus") + "<span>Plan</span></button></div>").join("");
      freeHost.innerHTML = html;
    }

    function renderRail() {
      renderClock();
      renderBalance();
      renderEnergy();
      renderGoals();
      renderPriorities();
      renderHabits();
      renderInsights();
    }

    function renderDayBrief() {
      const date = selectedDate();
      const upcoming = visibleOn(date, false).find((plan) => date !== H.today() || planEnd(plan) > nowMinutes());
      const next = upcoming ? '<button type="button" class="pt-brief-next" data-pt-open="' + esc(upcoming.id) + '"><small>Next · ' + esc(clock(planStart(upcoming))) + '</small><strong>' + esc(upcoming.title) + '</strong></button>'
        : '<div class="pt-brief-next"><small>' + esc(relDay(date,H.today())) + '</small><strong>No upcoming plans</strong></div>';
      $("plannerDayBrief").innerHTML = '<span class="pt-brief-icon" aria-hidden="true">' + icon("i-calendar") + '</span>' + next + '<div class="pt-brief-actions"><button type="button" class="btn btn-secondary btn-small" data-pt-find-slots>' + icon("i-clock") + 'Find a time</button><button type="button" class="pt-iconbtn" data-pt-prefs aria-label="Planning preferences" title="Planning preferences">' + icon("i-sliders") + '</button></div>';
    }

    function showPlanningDialog(title, content) {
      const dialog = $("plannerActionDialog");
      $("plannerActionTitle").textContent = title;
      $("plannerActionBody").innerHTML = content;
      if (!dialog.open) dialog.showModal();
    }

    function showSlotFinder() {
      showPlanningDialog("Find a time", '<form id="plannerSlotForm" class="pt-form">' +
        '<label>Plan for<select name="owner"><option value="' + view() + '">' + esc(H.personaName()) + '</option><option value="us">Together</option></select></label>' +
        '<label>Start looking on<input name="date" type="date" min="' + H.today() + '" value="' + (selectedDate() < H.today() ? H.today() : selectedDate()) + '" required></label>' +
        '<label>Minutes<input name="duration" type="number" value="30" min="5" max="720" required></label>' +
        '<label>Category<select name="category">' + CATEGORIES.map((key) => '<option value="' + key + '"' + (key === "personal" ? ' selected' : '') + '>' + CAT_LABEL[key] + '</option>').join("") + '</select></label>' +
        '<button class="btn btn-primary btn-small" type="submit">Find openings</button></form><div id="plannerSlotResults" aria-live="polite"></div>');
      searchSlots($("plannerSlotForm"));
    }

    function searchSlots(form) {
      const options = new FormData(form);
      const start = options.get("date"), owner = options.get("owner"), duration = Number(options.get("duration"));
      if (!H.validDate(start) || start < H.today()) return;
      const category = options.get("category");
      const slots = [];
      for (let offset = 0; offset < 7 && slots.length < 3; offset += 1) {
        const date = H.shiftDate(start, offset);
        const pool = slotCandidates(date, {owner,duration,category,energy:DEFAULT_ENERGY[category]});
        const todaySlots = [];
        for (const candidate of pool) {
          if (todaySlots.every((item) => Math.abs(item.start - candidate.start) >= Math.max(duration,60))) todaySlots.push(candidate);
          if (todaySlots.length >= 2) break;
        }
        slots.push(...todaySlots.map((slot) => ({...slot,date})));
      }
      $("plannerSlotResults").innerHTML = slots.length ? '<div class="pt-slot-results">' + slots.slice(0,3).map((slot) => {
        const reason = (owner === "us" ? "Both calendars free" : "Calendar free") + ' for ' + fmtLongDur(duration) + (slot.buffer ? ' · ' + slot.buffer + ' min buffer' : '') +
          (energyAt(slot.start + duration / 2,owner) === "high" ? ' · preferred focus hours' : '');
        return '<button type="button" data-pt-book-slot="' + H.minsToTime(slot.start) + '" data-pt-date="' + slot.date + '" data-pt-owner="' + owner + '" data-pt-duration="' + duration + '" data-pt-category="' + category + '"><strong>' + shortDate(slot.date) + ' · ' + clock(slot.start) + ' – ' + clock(slot.start + duration) + '</strong><small>' + esc(reason) + '</small></button>';
      }).join("") + '</div>' : '<p>No opening fits these hours and buffers in the next seven days.</p>';
    }

    function showPreferences() {
      const p = personalPrefs(view());
      const fields = [["focusStart","Focus from"],["focusEnd","Focus until"],["quietStart","Quiet from"],["quietEnd","Quiet until"]];
      showPlanningDialog(H.personaName() + "’s planning preferences", '<form id="plannerPreferencesForm" class="pt-form">' + fields.map(([key,label]) =>
        '<label>' + label + '<input required type="time" name="' + key + '" value="' + H.minsToTime(p[key]) + '"></label>'
      ).join("") + '<label>Buffer between plans<input required type="number" name="buffer" min="0" max="90" value="' + p.buffer + '"></label><button class="btn btn-primary btn-small" type="submit">Save preferences</button></form><p>Matching start and end times turn that window off.</p>');
    }

    function showManualMove(plan) {
      showPlanningDialog("Move " + plan.title, '<form id="plannerManualMove" class="pt-form" data-plan-id="' + esc(plan.id) + '">' +
        '<label>Date<input name="date" type="date" required value="' + plan.date + '"></label><label>Time<input type="time" name="time" required value="' + H.minsToTime(planStart(plan)) + '"></label>' +
        '<button class="btn btn-primary btn-small" type="submit">Move plan</button><p class="pqp-warn" id="plannerMoveWarning" role="status" hidden></p></form>');
    }

    function submitManualMove(form) {
      const plan = findPlan(form.dataset.planId);
      if (!plan || !H.belongs(plan, view())) return;
      const date = form.elements.date.value, start = H.timeToMins(form.elements.time.value);
      if (!H.validDate(date) || start === null) return;
      const conflict = overlapsAny(busyFor(date,ownerOf(plan),plan.id), start, H.planDuration(plan));
      const fingerprint = date + ':' + start;
      if (conflict && form.dataset.confirmed !== fingerprint) {
        const warning = $("plannerMoveWarning");
        warning.hidden = false;
        warning.textContent = "This time overlaps another plan. Select Move anyway to confirm.";
        form.dataset.confirmed = fingerprint;
        form.querySelector('[type="submit"]').textContent = "Move anyway";
        return;
      }
      const snap = H.snapshot();
      if (!setPlanDateRaw(plan.id,date,start)) return;
      $("plannerActionDialog").close();
      finish(snap, "Plan moved to " + shortDate(date) + " at " + clock(start) + ".", () => { state().plannerDate=date; selectedPlanId=plan.id; });
    }

    /* ---------- Detail helpers, selection and timeline dragging ---------- */
    function editSpec(plan) {
      const raw = rawPlan(plan.id) || plan;
      return Object.assign({}, raw, { time: plan.time, dur: H.planDuration(plan) + " min", title: plan.title });
    }

    function revealDetail() {
      const detail = $("planDetail");
      if (!detail || detail.hidden) return;
      const rect = detail.getBoundingClientRect();
      const viewH = window.innerHeight || document.documentElement.clientHeight;
      if (rect.top < 70 || rect.bottom > viewH) {
        try { detail.scrollIntoView({ behavior: H.reduced() ? "auto" : "smooth", block: "nearest" }); } catch (e) {}
      }
    }

    function selectPlan(id, opts) {
      const options = opts || {};
      const plan = findPlan(id);
      if (!plan) return;
      selectedPlanId = id;
      if (plan.date !== selectedDate()) {
        state().plannerDate = plan.date;
        H.persist();
      }
      render();
      if (options.reveal !== false) revealDetail();
    }

    function scrollTimelineToPlan(id) {
      const scrollEl = $("plannerTimelineScroll");
      if (!scrollEl) return;
      const block = scrollEl.querySelector('[data-pt-plan="' + cssEsc(id) + '"]');
      if (!block) return;
      const top = block.offsetTop, bottom = top + block.offsetHeight;
      if (top < scrollEl.scrollTop + 8) scrollEl.scrollTop = Math.max(0, top - 24);
      else if (bottom > scrollEl.scrollTop + scrollEl.clientHeight - 8) scrollEl.scrollTop = Math.max(0, bottom - scrollEl.clientHeight + 24);
    }

    function zoomTo(nextZoom) {
      const value = nextZoom === "full" ? "full" : "day";
      if (zoom === value) return;
      const scrollEl = $("plannerTimelineScroll");
      const oldHour = HOUR_PX[zoom] || HOUR_PX.day;
      if (scrollEl) {
        const midMin = RANGE_MIN[zoom] + ((scrollEl.scrollTop + scrollEl.clientHeight / 2) / oldHour) * 60;
        zoomAnchorMin = clamp(midMin, RANGE_MIN[value], RANGE_MAX);
      }
      zoom = value;
      renderTimeline();
    }

    function hourPx() { return HOUR_PX[zoom] || HOUR_PX.day; }

    function onPointerDown(e) {
      const block = e.target && e.target.closest ? e.target.closest("#plannerTimeline [data-pt-plan]") : null;
      if (!block) return;
      if (e.pointerType === "mouse" && e.button !== 0) return;
      const id = block.dataset.ptPlan;
      const plan = findPlan(id);
      if (!plan) return;
      const handle = e.target.closest("[data-pt-resize]");
      drag = {
        id, pointerId: e.pointerId, mode: handle ? "resize" : "move",
        startX: e.clientX, startY: e.clientY, origStart: planStart(plan), origDur: H.planDuration(plan),
        moved: false, block, timeEl: block.querySelector(".pt-block-time"), date:plan.date, owner:ownerOf(plan),
        nextDate:plan.date, nextStart: planStart(plan), nextDur: H.planDuration(plan)
      };
      try { block.setPointerCapture && e.pointerId != null && block.setPointerCapture(e.pointerId); } catch (err) {}
    }

    function onPointerMove(e) {
      if (!drag || (drag.pointerId != null && e.pointerId !== drag.pointerId)) return;
      const dy = e.clientY - drag.startY, dx = e.clientX - drag.startX;
      if (!drag.moved) {
        if (Math.abs(dy) < 3 && Math.abs(dx) < 4) return;
        drag.moved = true;
        drag.block.classList.add("is-dragging");
      }
      e.preventDefault();
      const deltaMin = Math.round((dy / hourPx()) * 60 / 5) * 5;
      if (drag.mode === "move") {
        const nextStart = clamp(drag.origStart + deltaMin, 0, 1440 - drag.origDur);
        drag.nextStart = nextStart;
        const lane = document.elementFromPoint(e.clientX,e.clientY)?.closest("[data-pt-lane]");
        if (lane !== drag.targetLane) {
          drag.targetLane?.classList.remove("is-drop-target","is-drop-conflict");
          lane?.classList.add("is-drop-target");
          drag.targetLane = lane;
        }
        drag.nextDate = lane?.dataset.ptLane || drag.date;
        const pxPerMin = hourPx() / 60;
        drag.block.style.top = ((nextStart - RANGE_MIN[zoom]) * pxPerMin).toFixed(1) + "px";
        if (drag.timeEl) drag.timeEl.textContent = (drag.nextDate !== drag.date ? shortDate(drag.nextDate) + " · " : "") + clock(nextStart) + " – " + clock(nextStart + drag.origDur);
        drag.block.classList.toggle("is-snapped", nextStart !== drag.origStart);
      } else {
        const maxDur = Math.min(720, 1440 - drag.origStart);
        const nextDur = clamp(drag.origDur + deltaMin, 5, Math.max(5, maxDur));
        drag.nextDur = nextDur;
        const pxPerMin = hourPx() / 60;
        drag.block.style.height = Math.max(14, nextDur * pxPerMin).toFixed(1) + "px";
        if (drag.timeEl) drag.timeEl.textContent = clock(drag.origStart) + " – " + clock(drag.origStart + nextDur);
        drag.block.classList.toggle("is-snapped", nextDur !== drag.origDur);
      }
      if (drag.busyDate !== drag.nextDate) {
        drag.busyDate = drag.nextDate;
        drag.busy = busyFor(drag.nextDate,drag.owner,drag.id);
      }
      const conflict = overlapsAny(drag.busy,drag.nextStart,drag.nextDur);
      drag.block.classList.toggle("is-drop-conflict",conflict);
      drag.targetLane?.classList.toggle("is-drop-conflict",conflict);
    }

    function endDrag(commit) {
      if (!drag) return;
      const d = drag;
      drag = null;
      if (d.block) d.block.classList.remove("is-dragging");
      d.targetLane?.classList.remove("is-drop-target","is-drop-conflict");
      if (!d.moved) return;
      suppressClick = true;
      setTimeout(() => { suppressClick = false; }, 0);
      if (!commit) { renderTimeline(); return; }
      if (d.mode === "move" && d.nextDate !== d.date) {
        const snap = H.snapshot();
        setPlanDateRaw(d.id,d.nextDate,d.nextStart);
        finish(snap,"Plan moved to " + shortDate(d.nextDate) + " at " + clock(d.nextStart) + ".",() => { state().plannerDate=d.nextDate; selectedPlanId=d.id; });
      }
      else if (d.mode === "move" && d.nextStart !== d.origStart) movePlanTime(d.id, d.nextStart, { quiet: true });
      else if (d.mode === "resize" && d.nextDur !== d.origDur) resizePlanDuration(d.id, d.nextDur, { quiet: true });
      else { renderTimeline(); }
    }

    /* ---------- Delegated events inside #week ---------- */
    function openCarryover(id, date) {
      const plan = findPlan(id);
      if (!plan) return;
      H.openAdd({ plan: editSpec(plan), date: date || selectedDate() });
    }

    function handlePlannerClick(e) {
      const t = e.target && e.target.closest ? e.target : null;
      if (!t) return;
      if (suppressClick) { suppressClick = false; return; }

      const stepBtn = t.closest("[data-planner-step]");
      if (stepBtn) { shiftPeriod(Number(stepBtn.dataset.plannerStep) < 0 ? -1 : 1); return; }
      const modeBtn = t.closest("[data-planner-mode]");
      if (modeBtn) { setMode(modeBtn.dataset.plannerMode); return; }
      if (t.closest("[data-planner-today]")) { selectedPlanId = null; setSelectedDate(H.today()); return; }
      const dayBtn = t.closest(".week-day[data-planner-date]");
      if (dayBtn) { setSelectedDate(dayBtn.dataset.plannerDate); return; }
      const dayColumn = t.closest("[data-pt-column]");
      if (dayColumn) { state().plannerMode = "day"; setSelectedDate(dayColumn.dataset.ptColumn); return; }
      if (t.closest("[data-planner-add]")) { H.openAdd({ date: selectedDate() }); return; }
      if (t.closest("[data-pt-quick-review]")) { showQuickEditor(true); return; }
      if (t.closest("[data-pt-quick-close]")) { showQuickEditor(false); quickInput().focus(); return; }
      if (t.closest("[data-pt-dialog-close]")) { $("plannerActionDialog").close(); return; }
      if (t.closest("[data-pt-find-slots]")) { showSlotFinder(); return; }
      if (t.closest("[data-pt-prefs]")) { showPreferences(); return; }
      const bookedSlot = t.closest("[data-pt-book-slot]");
      if (bookedSlot) {
        const {ptDate,ptBookSlot,ptDuration,ptOwner,ptCategory} = bookedSlot.dataset;
        $("plannerActionDialog").close();
        H.openAdd({date:ptDate,time:ptBookSlot,duration:Number(ptDuration),owner:ptOwner,category:ptCategory});
        return;
      }

      const alerts = t.closest("#plannerAlertsBtn");
      if (alerts) { handleAlertsClick(); return; }

      const useUsual = t.closest("[data-pt-use-usual]");
      if (useUsual) {
        quickDurationOverride = clamp(Number(useUsual.dataset.ptUseUsual) || 30, 5, 720);
        updateQuickPreview();
        const input = quickInput();
        if (input) input.focus({ preventScroll: true });
        return;
      }

      const zoomBtn = t.closest("[data-pt-zoom]");
      if (zoomBtn) { zoomTo(zoomBtn.dataset.ptZoom); return; }

      const conflictBtn = t.closest("[data-pt-conflict-move]");
      if (conflictBtn) { movePlanTime(conflictBtn.dataset.ptConflictMove, Number(conflictBtn.dataset.ptConflictTime)); return; }
      if (t.closest("[data-pt-rebalance]")) { showRebalance(); return; }

      const heat = t.closest("[data-pt-heat]");
      if (heat) { setSelectedDate(heat.dataset.ptHeat); return; }

      const goalToggle = t.closest("[data-pt-goal-toggle]");
      if (goalToggle) { setGoalFormOpen(!goalFormOpen); return; }
      const goalRemove = t.closest("[data-pt-goal-remove]");
      if (goalRemove) { removeGoal(goalRemove.dataset.ptGoalRemove); return; }

      const prio = t.closest("[data-pt-prio]");
      if (prio) {
        const plan = findPlan(prio.dataset.ptPrio);
        if (!plan) return;
        state().plannerDate = plan.date;
        selectedPlanId = plan.id;
        H.persist();
        render();
        revealDetail();
        scrollTimelineToPlan(plan.id);
        return;
      }

      const anchor = t.closest("[data-pt-anchor]");
      if (anchor) {
        const id = anchor.dataset.ptAnchor;
        H.toggleAnchor(id);
        const fresh = document.querySelector('.pt-habits [data-pt-anchor="' + cssEsc(id) + '"]');
        if (fresh && fresh.getAttribute("aria-pressed") === "true") H.burst(fresh, false);
        return;
      }
      const basic = t.closest("[data-pt-basic]");
      if (basic) {
        const id = basic.dataset.ptBasic;
        H.toggleBasic(id);
        const fresh = document.querySelector('.pt-habits [data-pt-basic="' + cssEsc(id) + '"]');
        if (fresh && fresh.getAttribute("aria-pressed") === "true") H.burst(fresh, false);
        return;
      }
      const goto = t.closest("[data-pt-goto]");
      if (goto) { H.navigate(goto.dataset.ptGoto); return; }

      const slot = t.closest("[data-pt-slot]");
      if (slot) { H.openAdd({ date: slot.dataset.ptDate || selectedDate(), time: slot.dataset.ptSlot, owner:view() }); return; }

      const carry = t.closest("[data-pt-carry]");
      if (carry) { openCarryover(carry.dataset.ptCarry, carry.dataset.ptCarryDate); return; }

      const open = t.closest("[data-pt-open]");
      if (open) { selectPlan(open.dataset.ptOpen); return; }
      const toggle = t.closest("[data-pt-toggle]");
      if (toggle) {
        const id = toggle.dataset.ptToggle;
        togglePlanDone(id, '[data-pt-toggle="' + cssEsc(id) + '"]');
        return;
      }
      const edit = t.closest("[data-pt-edit]");
      if (edit) {
        const plan = findPlan(edit.dataset.ptEdit);
        if (plan) H.openAdd({ plan: editSpec(plan), date: plan.date });
        return;
      }

      const detailBtn = t.closest("[data-pt-detail]");
      if (detailBtn) {
        const action = detailBtn.dataset.ptDetail;
        const id = selectedPlanId;
        const plan = id ? findPlan(id) : null;
        if (action === "close") { const prev = selectedPlanId; selectedPlanId = null; render(); focusAfter(prev ? '[data-pt-plan="' + cssEsc(prev) + '"]' : ""); return; }
        if (!plan) return;
        if (action === "done") { togglePlanDone(plan.id, '[data-pt-detail="done"]'); return; }
        if (action === "move") { showManualMove(plan); return; }
        if (action === "fixed") {
          const raw = rawPlan(plan.id);
          if (!raw) return;
          const snap = H.snapshot();
          raw.fixed = !plan.fixed;
          focusNext = '[data-pt-detail="fixed"]';
          finish(snap, raw.fixed ? "Plan marked fixed." : "Plan marked flexible.");
          return;
        }
        if (action === "edit") { H.openAdd({ plan: editSpec(plan), date: plan.date }); return; }
        if (action === "duplicate") { duplicatePlan(plan.id); return; }
        if (action === "priority") { setPlanPriority(plan.id, priorityOf(plan) === "high" ? "normal" : "high"); return; }
        if (action === "delete") { removePlanById(plan.id); return; }
        return;
      }

      const focusBtn = t.closest("[data-pt-focus]");
      if (focusBtn) {
        const id = selectedPlanId;
        if (!id) return;
        const action = focusBtn.dataset.ptFocus;
        if (action === "start") focusStart(id);
        else if (action === "toggle") { const f = state().plannerFocus; if (f && f.running) focusPause(); else focusStart(id); }
        else if (action === "stop") focusStop();
        return;
      }

      const subToggle = t.closest("[data-pt-subtask]");
      if (subToggle) { toggleSubtask(subToggle.dataset.ptSubPlan, subToggle.dataset.ptSubtask); return; }
      const subRemove = t.closest("[data-pt-sub-remove]");
      if (subRemove) { removeSubtask(subRemove.dataset.ptSubPlan, subRemove.dataset.ptSubRemove); return; }

      const block = t.closest("#plannerTimeline [data-pt-plan]");
      if (block && !t.closest("[data-pt-resize]")) {
        const id = block.dataset.ptPlan;
        const plan = findPlan(id);
        if (plan && plan.date !== selectedDate()) { selectPlan(id); return; }
        // Selecting from the timeline never scrolls the page (the detail panel
        // sits right below), so the second click of a double-click still lands
        // on the block even though the first click re-rendered it.
        const nowMs = performance.now();
        if (lastTimelineClick.id === id && nowMs - lastTimelineClick.at < 450) {
          lastTimelineClick = { id: "", at: 0 };
          const plan = findPlan(id);
          if (plan) H.openAdd({ plan: editSpec(plan), date: plan.date });
          return;
        }
        lastTimelineClick = { id, at: nowMs };
        if (selectedPlanId !== id) selectedPlanId = id; else selectedPlanId = null;
        render();
        if (selectedPlanId && matchMedia("(max-width:760px)").matches) revealDetail();
        return;
      }
    }

    // Backup for the double-click gesture: if the browser delivers a native
    // dblclick on the fresh block, open the same edit modal (once).
    function handlePlannerDblClick(e) {
      if (suppressClick) return;
      const modal = $("addModal");
      if (modal && !modal.hidden) return;
      const under = document.elementFromPoint(e.clientX, e.clientY);
      const block = under && under.closest ? under.closest("#plannerTimeline [data-pt-plan]") : null;
      if (!block) return;
      lastTimelineClick = { id: "", at: 0 };
      const plan = findPlan(block.dataset.ptPlan);
      if (plan) H.openAdd({ plan: editSpec(plan), date: plan.date });
    }

    function handlePlannerSubmit(e) {
      const form = e.target;
      if (!form) return;
      // The step form has no id, so it must be recognised before the id check;
      // otherwise Enter would submit the page and reload the app.
      if (form.dataset && form.dataset.ptSubForm) {
        e.preventDefault();
        const planId = form.dataset.ptSubForm;
        const input = form.querySelector("[data-pt-sub-input]");
        if (!input) return;
        const title = input.value.trim();
        if (!title) { input.focus(); return; }
        addSubtask(planId, title);
        return;
      }
      if (form.id === "plannerQuickForm") { e.preventDefault(); submitQuickAdd(); return; }
      if (form.id === "plannerQuickEdit") {
        e.preventDefault();
        const fields = new FormData(form);
        const date = fields.get("date");
        if (!H.validDate(date)) { form.elements.date.focus(); return; }
        quickEdits = {date,time:fields.get("time"),duration:Number(fields.get("duration")),repeat:fields.get("repeat"),count:Number(fields.get("count"))};
        showQuickEditor(false); updateQuickPreview(); $("plannerQuickAdd").focus(); return;
      }
      if (form.id === "plannerSlotForm") { e.preventDefault(); searchSlots(form); return; }
      if (form.id === "plannerManualMove") { e.preventDefault(); submitManualMove(form); return; }
      if (form.id === "plannerRebalanceForm") { e.preventDefault(); applyRebalance(form); return; }
      if (form.id === "plannerPreferencesForm") {
        e.preventDefault();
        const person = personalPrefs(view());
        for (const field of ["focusStart","focusEnd","quietStart","quietEnd"]) person[field] = H.timeToMins(form.elements[field].value);
        person.buffer = Number(form.elements.buffer.value);
        const saved = H.persist();
        $("plannerActionDialog").close();
        render();
        if (saved) H.toast("Planning preferences saved.");
        return;
      }
      if (form.id === "plannerGoalForm") { e.preventDefault(); submitGoal(); return; }
    }

    function handlePlannerChange(e) {
      const t = e.target;
      if (!t || !t.id && !t.dataset) return;
      if (t.form?.id === "plannerQuickEdit" && t.name === "repeat") {
        t.form.querySelector("[data-pt-repeat-count]").hidden = ["parsed","once"].includes(t.value);
        return;
      }
      if (t.id === "plannerCapacity") {
        const value = clamp(Number(t.value) || 480, 120, 1080);
        state().plannerPrefs.capacityMin = value;
        H.persist();
        render();
        H.toast("Daily capacity set to " + fmtLongDur(value) + ".");
        return;
      }
      if (t.id === "plannerEnergyAware") {
        state().plannerPrefs.energyAware = !!t.checked;
        H.persist();
        render();
        H.toast(t.checked ? "Energy-aware timing is on." : "Energy-aware timing is off - smart slots pick the next free time.");
        return;
      }
      if (t.dataset && t.dataset.ptReminder) {
        setPlanReminder(t.dataset.ptReminder, t.value);
        return;
      }
    }

    function handlePlannerInput(e) {
      const t = e.target;
      if (t && t.id === "plannerQuickInput") {
        quickDurationOverride = null;
        quickEdits = null;
        showQuickEditor(false);
        updateQuickPreview();
      }
    }

    function handlePlannerKeydown(e) {
      const t = e.target;
      if (!t || !t.closest || t.closest("#plannerActionDialog")) return;
      const typing = t.matches && t.matches("input, textarea, select, [contenteditable='true']");
      const block = t.closest("#plannerTimeline [data-pt-plan]");
      if (block && !typing) {
        const id = block.dataset.ptPlan;
        const plan = findPlan(id);
        if (!plan) return;
        if (e.key === "ArrowUp" || e.key === "ArrowDown") {
          if (!e.altKey) return;
          e.preventDefault();
          const dir = e.key === "ArrowUp" ? -1 : 1;
          if (e.shiftKey) resizePlanDuration(id, H.planDuration(plan) + dir * 15);
          else movePlanTime(id, planStart(plan) + dir * 15);
          focusAfter('[data-pt-plan="' + cssEsc(id) + '"]');
          return;
        }
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
        if (key === "e") { e.preventDefault(); H.openAdd({ plan: editSpec(plan), date: plan.date }); return; }
        if (key === "c") { e.preventDefault(); togglePlanDone(id, '[data-pt-plan="' + cssEsc(id) + '"]'); focusAfter('[data-pt-plan="' + cssEsc(id) + '"]'); return; }
        if (key === "d") { e.preventDefault(); duplicatePlan(id); return; }
        if (key === "f") { e.preventDefault(); selectedPlanId = id; if (state().plannerFocus && state().plannerFocus.planId === id && state().plannerFocus.running) focusPause(); else focusStart(id); return; }
        if (key === "Delete" || key === "Backspace") {
          e.preventDefault();
          const wasCustom = !!rawPlan(id) && rawPlan(id).custom !== false;
          if (!wasCustom) { H.toast("Sample plans from the day can't be removed."); return; }
          removePlanById(id);
          return;
        }
        if (key === "Escape") { selectedPlanId = null; render(); return; }
        // Any other key falls through to the page shortcuts below, so "/", T,
        // W, M and [ ] keep working while a timeline block has focus.
      }
      if (typing) {
        if (e.key === "Escape" && selectedPlanId && t.closest("#planDetail")) {
          const prev = selectedPlanId;
          selectedPlanId = null; render(); focusAfter('[data-pt-plan="' + cssEsc(prev) + '"]');
        }
        return;
      }
      if (H.currentPage && H.currentPage() !== "planner") return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const anyModal = document.querySelector(".overlay.is-open, .modal.is-open, dialog[open]");
      if (anyModal) return;
      const key = e.key;
      if (key === "/") { e.preventDefault(); const inp = quickInput(); if (inp) { inp.focus(); inp.select(); } return; }
      if (key === "t" || key === "T") { e.preventDefault(); selectedPlanId = null; setSelectedDate(H.today()); return; }
      if (key === "[") { e.preventDefault(); shiftPeriod(-1); return; }
      if (key === "]") { e.preventDefault(); shiftPeriod(1); return; }
      if (key === "w" || key === "W") { e.preventDefault(); setMode("week"); return; }
      if (key === "m" || key === "M") { e.preventDefault(); setMode("month"); return; }
      if (key === "Escape" && selectedPlanId) {
        const prev = selectedPlanId;
        selectedPlanId = null; render(); focusAfter('[data-pt-plan="' + cssEsc(prev) + '"]');
      }
    }

    /* ---------- Full render ---------- */
    function render() {
      const week = $("week");
      if (!week) return;
      week.dataset.plannerView = mode();
      const token = captureFocusToken();
      const selected = selectedDate();
      if (selectedPlanId) {
        const sel = findPlan(selectedPlanId);
        if (!sel || sel.date !== selected) selectedPlanId = null;
      }
      renderPeriod();
      renderWeekdays();
      if ($("plannerQuickEdit").hidden && quickInput().value.trim()) updateQuickPreview();
      renderDayBrief();
      renderTimeline();
      renderBanners();
      renderAgenda();
      renderCarryover();
      renderDetail();
      renderConsistency();
      renderConsistency(true);
      renderRail();
      updateAlertsButton();
      if (lastRenderedDate !== selected) lastRenderedDate = selected;
      if (focusNext) {
        const selector = focusNext;
        focusNext = "";
        const el = document.querySelector(selector);
        if (el && el.getClientRects().length && el.focus) { try { el.focus({ preventScroll: true }); } catch (e) {} }
      } else {
        restoreFocusToken(token);
      }
    }

    function enter() {
      render();
      updateAlertsButton();
      revealActiveDay();
    }

    /* ---------- Boot ---------- */
    const weekEl = $("week");
    if (weekEl) {
      weekEl.addEventListener("click", handlePlannerClick);
      weekEl.addEventListener("submit", handlePlannerSubmit);
      weekEl.addEventListener("change", handlePlannerChange);
      weekEl.addEventListener("input", handlePlannerInput);
      weekEl.addEventListener("keydown", handlePlannerKeydown);
      [$("consistencyGrid"), $("todayConsistencyGrid")].forEach((grid) => grid?.addEventListener("keydown", moveConsistencyFocus));
      const consistencyCell = (target) => target && target.closest ? target.closest("#todayConsistencyGrid [data-consistency-date], #consistencyGrid [data-consistency-date]") : null;
      // When the pointer or keyboard focus leaves the grid, the footer goes back to the selected day.
      const resetConsistencyFooter = (cell) => {
        const grid = cell.closest(".consistency-grid");
        const dashboard = grid?.id === "todayConsistencyGrid";
        const key = dashboard ? "today" : "planner";
        const data = consistencyData[key];
        if (!data) return;
        consistencyActive[key] = data.base;
        updateConsistencyFooter(dashboard);
      };
      const leftGrid = (cell, related) => {
        const grid = cell.closest(".consistency-grid");
        return !(related && related.nodeType === 1 && grid.contains(related));
      };
      document.addEventListener("pointerover", (e) => {
        const cell = consistencyCell(e.target);
        if (!cell) return;
        const dashboard = !!cell.closest("#todayConsistencyGrid");
        const key = dashboard ? "today" : "planner";
        const date = cell.getAttribute("data-consistency-date");
        if (date && consistencyActive[key] !== date) { consistencyActive[key] = date; updateConsistencyFooter(dashboard); }
      });
      document.addEventListener("pointerout", (e) => {
        const cell = consistencyCell(e.target);
        if (cell && leftGrid(cell, e.relatedTarget)) resetConsistencyFooter(cell);
      });
      document.addEventListener("focusin", (e) => {
        const cell = consistencyCell(e.target);
        if (!cell || cell.tagName !== "BUTTON") return;
        const dashboard = !!cell.closest("#todayConsistencyGrid");
        consistencyActive[dashboard ? "today" : "planner"] = cell.getAttribute("data-consistency-date");
        updateConsistencyFooter(dashboard);
      });
      document.addEventListener("focusout", (e) => {
        const cell = consistencyCell(e.target);
        if (cell && leftGrid(cell, e.relatedTarget)) resetConsistencyFooter(cell);
      });
      document.addEventListener("change", (e) => {
        const select = e.target && e.target.closest ? e.target.closest("[data-consistency-category]") : null;
        if (!select) return;
        const value = select.value;
        if (value === "" || CATEGORIES.includes(value)) {
          consistencyCategory = value;
          consistencyActive.today = ""; consistencyActive.planner = "";
          renderConsistency(false); renderConsistency(true);
        }
      });
      document.addEventListener("click", (e) => {
        const button = e.target && e.target.closest ? e.target.closest("[data-consistency-year]") : null;
        if (!button || button.disabled) return;
        const todayYear = Number(H.today().slice(0, 4));
        const base = consistencyYear == null ? todayYear : consistencyYear;
        consistencyYear = clamp(base + Number(button.dataset.consistencyYear), CONSISTENCY_MIN_YEAR, CONSISTENCY_MAX_YEAR);
        consistencyActive.today = ""; consistencyActive.planner = "";
        renderConsistency(false); renderConsistency(true);
        button.closest("[data-consistency-scope]")?.querySelector('[data-consistency-year="' + button.dataset.consistencyYear + '"]')?.focus({ preventScroll: true });
      });
      weekEl.addEventListener("pointerdown", onPointerDown);
      weekEl.addEventListener("dblclick", handlePlannerDblClick);
    }
    window.addEventListener("pointermove", onPointerMove, { passive: false });
    window.addEventListener("pointerup", (e) => { if (drag && (drag.pointerId == null || e.pointerId === drag.pointerId)) endDrag(true); });
    window.addEventListener("pointercancel", () => endDrag(false));
    document.addEventListener("keydown", (e) => {
      if (drag && e.key === "Escape") { e.preventDefault(); endDrag(false); }
      else if (H.currentPage && H.currentPage() === "planner" && !(e.target && e.target.closest && e.target.closest("#week"))) {
        handlePlannerKeydown(e);
      }
    });
    if (intervalId) clearInterval(intervalId);
    intervalId = setInterval(() => {
      tickCount += 1;
      focusTick();
      if (tickCount % 20 === 0) checkReminders();
      if (tickCount % 15 === 0) updateNowMarkers();
    }, 1000);
    try { checkReminders(); } catch (e) {}

    window.__dearmePlanner = {
      parse: (text, date) => parseQuickAdd(text, date),
      checkReminders,
      smartSlot,
      get selectedPlanId() { return selectedPlanId; },
      set selectedPlanId(v) { selectedPlanId = v; },
      get zoom() { return zoom; },
      render
    };

    render();

    return { render, enter, checkReminders, focusStatus, focus(action,id,minutes,company) {
      if (action === "resume") { const f = state().plannerFocus; if (f) focusStart(f.planId,f.targetMin); }
      else if (action === "start") focusStart(id,minutes,company);
      else if (action === "pause") focusPause();
      else if (action === "stop") focusStop();
    } };
  };
})();
