/* ==========================================================================
   Dear Me — planner interactions
   Vanilla JS, local-first. Checks, plans, edits and view live in localStorage.
   ========================================================================== */
(function () {
  "use strict";

  const STORAGE_KEY = "dearme-2027-v1";
  const SCHEMA = 2; // 2 = blank slate (lists live in the save); 1 = old sample-day save
  const RING_C = 2 * Math.PI * 19; // legacy ring circumference, kept for old saves/QA
  const DURATIONS = ["15 min", "20 min", "30 min", "45 min", "60 min", "90 min"];
  const RITUAL_ICONS = ["i-sparkles", "i-sun", "i-heart", "i-book", "i-leaf", "i-moon", "i-coffee"];
  const MAX_RITUALS = 12;

  // Everyday care — gentle daily targets, logged separately for Poppy and Tany.
  const WELL_GOALS = { water: 2000, protein: 90, sleep: 480, move: 30, runKm: 3 }; // ml, g, minutes, minutes
  const WELL_LIMITS = { water: 6000, protein: 400, sleep: 960, move: 600, nap: 240 };
  const WELL_GLASS = 250; // matches the glass button / Glass chip in index.html
  const WELL_MEAL = 30;   // matches the Meal chip / palette quick log
  const MOOD_LABELS = ["", "Rough", "A bit off", "Okay", "Good", "Happy"];
  const WELL_BASICS = [
    { id: "vitamins", label: "Vitamins" },
    { id: "meds", label: "Medicine" },
    { id: "daylight", label: "Daylight" },
    { id: "stretch", label: "Stretch" }
  ];
  // Original demo date used by the care records and pre-calendar plans.
  const LEGACY_DAY = "2026-12-27";
  const LINK_LABELS = { water: "Water", move: "Movement", sleep: "Sleep" };
  const CARE_DEFAULT_ORDER = ["water", "protein", "sleep", "mood", "move", "basics", "checkin", "weight"];
  const CARE_DEFAULT_SIZES = { mood: "expanded", basics: "expanded", weight: "expanded" };
  const CARE_CATALOG = [
    { id: "water", label: "Water", icon: "i-droplet" },
    { id: "protein", label: "Calories", icon: "i-utensils" },
    { id: "sleep", label: "Sleep", icon: "i-moon" },
    { id: "mood", label: "Mood", icon: "i-heart" },
    { id: "move", label: "Movement", icon: "i-activity" },
    { id: "basics", label: "Daily basics", icon: "i-sparkles" },
    { id: "checkin", label: "Body & mind check-in", icon: "i-leaf" },
    { id: "weight", label: "Body Progress", icon: "i-scale" }
  ];
  // Body Progress stores canonical readings in kilograms for each profile.
  const WEIGHT_MIN = 20;
  const WEIGHT_MAX = 500;

  const CARE_CUSTOM_TYPES = {
    yesno: { label: "Yes / no", hint: "one tap when done" },
    counter: { label: "Counter", hint: "add one at a time" },
    quantity: { label: "Quantity", hint: "add a number with a unit" },
    duration: { label: "Duration", hint: "minutes" },
    slider: { label: "Slider", hint: "0 to 10" },
    rating: { label: "Rating", hint: "1 to 5 stars" },
    notes: { label: "Notes", hint: "a few private lines" }
  };
  const CARE_COLORS = ["plum", "sage", "rose", "sky", "honey"];
  const CARE_ICONS = ["i-sparkles", "i-heart", "i-leaf", "i-sun", "i-book", "i-droplet", "i-moon", "i-pill", "i-activity", "i-pen", "i-coffee", "i-scale"];
  const CARE_SHARE_KEYS = ["water", "protein", "sleep", "move", "mood", "basics", "checkin"];
  const CARE_SHARE_LABELS = {
    water: "Water",
    protein: "Protein",
    sleep: "Sleep",
    move: "Movement",
    mood: "Mood",

    basics: "Daily basics",
    checkin: "Check-in"
  };
  const SHARE_HINTS = {
    water: "Today’s water total and target",
    protein: "Today’s protein total and target",
    sleep: "Last night’s sleep length",
    move: "Today’s movement distance",
    mood: "Your latest mood label",

    basics: "How many daily basics are ticked",
    checkin: "Stress and comfort numbers from your last check-in"
  };
  // Money: one shared household ledger (not split per profile).
  const FIN_CURRENCIES = { INR: "\u20b9", USD: "$", EUR: "\u20ac", GBP: "\u00a3" };
  const FIN_CATEGORIES = {
    expense: ["Groceries", "Eating out", "Transport", "Home", "Health", "Fun", "Gifts", "Other"],
    income: ["Salary", "Freelance", "Gift", "Refund", "Other"]
  };
  const FIN_WHO = { poppy: "Poppy", tany: "Tany", us: "Together" };
  // Dedicated cameos keep the care meter visually separate from the hero poses.
  const BODY_ART = {
    poppy: "public/art/poppy-protein.webp",
    tany: "public/art/tany-protein.webp"
  };
  const SLEEP_ARC_C = 2 * Math.PI * 42; // sleep dial ring circumference (r = 42 in the 100-unit viewBox)

  // Tap the character in the hero to cycle poses.
  const POSES = {
    poppy: [
      { src: "public/art/poppy-twirl.png", note: "Poppy does a little twirl." },
      { src: "public/art/poppy-cheer.png", note: "Poppy cheers — you’ve got this." },
      { src: "public/art/poppy-read.png", note: "Poppy found a quiet page." },
      { src: "public/art/poppy-wave.webp", note: "Poppy waves hello." },
      { src: "public/art/poppy-mug.webp", note: "Poppy takes a moment for tea." },
      { src: "public/art/poppy-stretch.webp", note: "Poppy takes a morning stretch." }
    ],
    tany: [
      { src: "public/art/tany-stand.png", note: "Tany is on it." },
      { src: "public/art/tany-peace.png", note: "Tany sends a little peace." },
      { src: "public/art/tany-laptop.png", note: "Tany is heads-down on his side project." },
      { src: "public/art/tany-coffee.webp", note: "Tany takes a coffee break." },
      { src: "public/art/tany-stretch.webp", note: "Tany takes a morning stretch." },
      { src: "public/art/tany-headphones.webp", note: "Tany walks to his favourite playlist." }
    ]
  };
  const poseIndex = { poppy: 0, tany: 0 };
  const preloadedPoses = new Set();

  const PROFILES = {
    poppy: {
      name: "Poppy",
      avatar: "public/art/avatar-poppy.jpg",
      heroEm: "Poppy.",
      ritualsEyebrow: "Poppy’s rituals",
      ritualsTitle: "Little anchors",
      rituals: [
        { id: "p-stretch", title: "Sunrise stretch", meta: "10 minutes · before coffee", icon: "i-sun", week: [1, 1, 1, 0, 1, 1] },
        { id: "p-read", title: "Read 10 pages", meta: "The Midnight Library · 24 pages left", icon: "i-book", week: [1, 0, 1, 1, 1, 0] },
        { id: "p-water", title: "Water before coffee", meta: "A full glass, slowly", icon: "i-droplet", week: [1, 1, 1, 1, 0, 1] },
        { id: "p-phone", title: "No phone until 9", meta: "Protect the quiet morning", icon: "i-phone-off", week: [0, 1, 1, 0, 1, 1] },
        { id: "p-gratitude", title: "Write 3 good things", meta: "Before bed, in your journal", icon: "i-pen", week: [1, 1, 0, 1, 1, 1] }
      ],
      footAll: "All anchors kept.",
      noteEyebrow: "A little note from Tany",
      noteTitle: "For you, Poppy",
      noteText: "P \u2014 up before the alarm again? Kettle's on and your list can wait till nine. Sit with me first.",
      noteSign: "all my love, T.",
      noteAvatar: "public/art/avatar-tany.jpg"
    },
    tany: {
      name: "Tany",
      avatar: "public/art/avatar-tany.jpg",
      heroEm: "Tany.",
      ritualsEyebrow: "Tany’s rituals",
      ritualsTitle: "Little anchors",
      rituals: [
        { id: "t-walk", title: "Morning walk", meta: "15 minutes · no headphones", icon: "i-leaf", week: [1, 1, 1, 1, 0, 1] },
        { id: "t-deep", title: "Deep work block", meta: "90 minutes · phone in a drawer", icon: "i-laptop", week: [1, 0, 1, 1, 1, 1] },
        { id: "t-inbox", title: "Inbox to zero", meta: "One quiet sweep", icon: "i-inbox", week: [1, 1, 1, 0, 1, 1] },
        { id: "t-move", title: "Move after lunch", meta: "10 minute stretch or walk", icon: "i-activity", week: [0, 1, 0, 1, 1, 1] },
        { id: "t-sleep", title: "Lights out by 11", meta: "Phone sleeps in the kitchen", icon: "i-moon", week: [1, 1, 0, 1, 0, 1] }
      ],
      footAll: "All anchors kept.",
      noteEyebrow: "A little note from Poppy",
      noteTitle: "For you, Tany",
      noteText: "T \u2014 three lists going at once again? Leave the rest for later. Save me a seat at lunch, I'm bringing the good sandwiches.",
      noteSign: "yours, always. P.",
      noteAvatar: "public/art/avatar-poppy.jpg"
    }
  };

  /* ---------- Sample templates -------------------------------------------------
     The app boots to a blank day: no plans and no anchors. These templates are
     only used to migrate a save from the old sample-day version (schema 1)
     into the new shape, so nothing a user checked or wrote is lost.
     -------------------------------------------------------------------------- */
  const SAMPLE_EVENTS = [
    { id: "e1", time: "07:30", dur: "20 min", title: "Sunrise stretch", meta: "Slow wake-up on the balcony", owner: "us", icon: "i-sun" },
    { id: "e2", time: "08:00", dur: "45 min", title: "Slow breakfast", meta: "Poppy makes pancakes · Tany brews coffee", owner: "us", icon: "i-coffee" },
    { id: "e3", time: "09:30", dur: "45 min", title: "Focus & journal", owner: "split", icon: "i-book", parts: {
      poppy: { title: "Read & journal", meta: "The Midnight Library" },
      tany: { title: "Inbox zero", meta: "Clear the week before the new one" }
    } },
    { id: "e4", time: "11:00", dur: "45 min", title: "Sunday reset", meta: "Groceries, fresh sheets, flowers for the table", owner: "us", icon: "i-home" },
    { id: "e5", time: "13:00", dur: "45 min", title: "Lunch on the balcony", meta: "Leftover pancakes + the last of the oranges", owner: "us", icon: "i-utensils" },
    { id: "e6", time: "15:00", dur: "60 min", title: "Creative hour", owner: "split", icon: "i-palette", parts: {
      poppy: { title: "Watercolour in the park", meta: "Try the new lavender set" },
      tany: { title: "Build the side project", meta: "Ship the little landing page" }
    } },
    { id: "e7", time: "18:30", dur: "60 min", title: "Cook something new", meta: "Lemon ricotta pasta · one new recipe", owner: "us", icon: "i-pot" },
    { id: "e8", time: "20:30", dur: "30 min", title: "No-screen wind-down", meta: "Tea, our playlist, three good things", owner: "us", icon: "i-moon" }
  ];
  const SAMPLE_EVENT_IDS = SAMPLE_EVENTS.map((e) => e.id);
  const SAMPLE_CHECKS = {
    events: { e1: true, e2: true, e3: true, e4: false, e5: false, e6: false, e7: false, e8: false },
    rituals: {
      poppy: { "p-stretch": true, "p-read": true, "p-water": true, "p-phone": false, "p-gratitude": false },
      tany: { "t-walk": true, "t-deep": true, "t-inbox": true, "t-move": false, "t-sleep": false }
    }
  };

  const templatePlans = () => SAMPLE_EVENTS.map((e) => Object.assign({ custom: true, date: LEGACY_DAY }, JSON.parse(JSON.stringify(e))));
  const templateRituals = (who) => (PROFILES[who].rituals || []).map((r) => ({
    id: r.id, title: r.title, meta: r.meta || "", icon: r.icon || "i-sparkles",
    week: Array.isArray(r.week) ? r.week.slice(0, 6).map((v) => (v ? 1 : 0)) : null
  }));

  function makeWellness() {
    const ids = { vitamins: false, meds: false, daylight: false, stretch: false };
    const share = {};
    CARE_SHARE_KEYS.forEach((k) => { share[k] = false; });
    return {
      water: 0,
      protein: 0,
      sleep: 0,
      move: 0,
      mood: 0,
      energy: 0,
      basics: Object.assign({}, ids),
      nutrients: { fibre: 0, calcium: 0, calories: 0 },
      logs: { water: [], protein: [], fibre: [], calcium: [], calories: [], sleep: [], naps: [], mood: [], energy: [], move: [], checkin: [], weight: [] },
      sleepSheet: { bed: 1380, wake: 420, awake: 0, quality: 0, notes: "", date: planDateKey() },
      proteinMetric: "calories",
      nutritionView: "calories",
      checkedBasics: { date: planDateKey(), ids: {} },
      customValues: {},
      checkinDraft: null,
      config: {
        order: CARE_DEFAULT_ORDER.slice(),
        hidden: [],
        sizes: { ...CARE_DEFAULT_SIZES },
        targets: { water: 2000, protein: 90, fibre: 0, calcium: 0, calories: 2000, sleep: 480, move: 30, runKm: 3 },
        glass: 250,
        bottle: 500,
        basics: [
          { id: "vitamins", label: "Vitamins", icon: "i-pill", link: null, schedule: null, hidden: false },
          { id: "meds", label: "Medicine", icon: "i-heart", link: null, schedule: null, hidden: false },
          { id: "daylight", label: "Daylight", icon: "i-sun", link: null, schedule: null, hidden: false },
          { id: "stretch", label: "Stretch", icon: "i-activity", link: null, schedule: null, hidden: false }
        ],
        custom: [],
        share
      }
    };
  }

  // Shared household ledger: entries dated by the real day, budget per month.
  function makeFinance() {
    return { currency: "INR", month: null, budget: 0, budgetCurrency: "INR", entries: [] };
  }

  // Planner intelligence data (additive, inside the same save).
  const PLAN_CATEGORIES = ["work", "health", "home", "social", "rest", "learn", "personal"];
  const PLAN_PRIORITIES = ["low", "normal", "high"];
  const PLAN_ENERGIES = ["low", "medium", "high"];
  const PLAN_CATEGORY_ICONS = { work: "i-laptop", health: "i-activity", home: "i-home", social: "i-heart", rest: "i-moon", learn: "i-book", personal: "i-sparkles" };
  const GOAL_METRICS = { work: "Work", health: "Health", home: "Home", social: "Social", rest: "Rest", learn: "Learning", personal: "Personal", together: "Together", any: "Any plan" };
  const DEFAULT_PLANNER_GOALS = [
    { id: "goal-work", label: "Work", metric: "work", targetMin: 600 },
    { id: "goal-health", label: "Health", metric: "health", targetMin: 150 },
    { id: "goal-together", label: "Together", metric: "together", targetMin: 420 }
  ];
  const REPEAT_WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

  // Goals are editable; a save without a goals array starts from the defaults,
  // while an explicitly emptied list stays empty.
  function sanitizePlannerGoals(raw) {
    if (!Array.isArray(raw)) return DEFAULT_PLANNER_GOALS.map((g) => Object.assign({}, g));
    const seen = new Set();
    const out = [];
    raw.forEach((g) => {
      if (out.length >= 6 || !g || typeof g !== "object") return;
      if (typeof g.id !== "string" || !g.id.trim() || seen.has(g.id) || !GOAL_METRICS[g.metric]) return;
      const target = Math.round(Number(g.targetMin));
      if (!Number.isFinite(target)) return;
      seen.add(g.id);
      out.push({ id: g.id.slice(0, 40), label: cleanText(g.label, 32) || GOAL_METRICS[g.metric], metric: g.metric, targetMin: Math.min(10080, Math.max(30, target)) });
    });
    return out;
  }

  function sanitizePlannerPrefs(raw) {
    const src = raw && typeof raw === "object" ? raw : {};
    const cap = Math.round(Number(src.capacityMin));
    const byProfile = {};
    for (const person of ["poppy", "tany"]) {
      const saved = src.byProfile?.[person];
      const minute = (key, fallback) => Number.isInteger(saved?.[key]) && saved[key] >= 0 && saved[key] < 1440 ? saved[key] : fallback;
      byProfile[person] = {
        quietStart: minute("quietStart", 1380), quietEnd: minute("quietEnd", 360),
        focusStart: minute("focusStart", 540), focusEnd: minute("focusEnd", 720),
        buffer: Number.isInteger(saved?.buffer) ? Math.max(0, Math.min(90, saved.buffer)) : 0
      };
    }
    return { capacityMin: Number.isFinite(cap) ? Math.min(1080, Math.max(120, cap)) : 480, energyAware: src.energyAware !== false, byProfile };
  }

  function sanitizePlannerStats(raw) {
    const out = { durations: {} };
    PLAN_CATEGORIES.forEach((cat) => {
      const list = raw && raw.durations && Array.isArray(raw.durations[cat]) ? raw.durations[cat] : [];
      out.durations[cat] = list.map((v) => Math.round(Number(v))).filter((v) => Number.isFinite(v) && v >= 5 && v <= 720).slice(-60);
    });
    return out;
  }

  function sanitizePlannerFocus(raw, plans) {
    if (!raw || typeof raw !== "object") return null;
    const planId = typeof raw.planId === "string" ? raw.planId : null;
    const standalone = raw.planId === null && Number.isInteger(raw.targetMin) && raw.targetMin >= 1 && raw.targetMin <= 180;
    if (!standalone && (!planId || !plans.some((p) => p.id === planId))) return null;
    const accumulated = Number(raw.accumulated);
    const startedAt = Number(raw.startedAt);
    const running = !!raw.running;
    return {
      planId,
      ...(standalone ? {targetMin:raw.targetMin} : {}),
      who: ["poppy","tany"].includes(raw.who) ? raw.who : undefined,
      company: raw.company === "together" ? "together" : "solo",
      accumulated: Number.isFinite(accumulated) && accumulated > 0 ? Math.min(accumulated, 86400000) : 0,
      startedAt: running && Number.isFinite(startedAt) && startedAt > 0 ? startedAt : 0,
      running,
      notified: !!raw.notified
    };
  }

  const DASH_DEFAULT_ORDER = ["rhythm-anchors", "care", "upcoming", "shared"];
  const DASH_WIDGET_LABELS = {
    "rhythm-anchors": "Today’s rhythm & Little anchors",
    care: "Everyday care quick-log cards",
    upcoming: "Upcoming & reminders",
    shared: "Shared together"
  };
  const DASH_CARE_KEYS = ["water", "protein", "sleep", "move", "mood", "basics"];
  function makeDashboard() {
    return { order: DASH_DEFAULT_ORDER.slice(), hidden: [] };
  }
  function sanitizeDashboard(raw) {
    const out = makeDashboard();
    if (!raw || typeof raw !== "object") return out;
    if (Array.isArray(raw.order)) {
      const seen = new Set();
      const order = raw.order.filter((id) => DASH_DEFAULT_ORDER.indexOf(id) >= 0 && !seen.has(id) && seen.add(id));
      DASH_DEFAULT_ORDER.forEach((id) => { if (!seen.has(id)) order.push(id); });
      out.order = order;
    }
    if (Array.isArray(raw.hidden)) {
      out.hidden = raw.hidden.filter((id, i, arr) => DASH_DEFAULT_ORDER.indexOf(id) >= 0 && arr.indexOf(id) === i);
      if (out.hidden.length >= DASH_DEFAULT_ORDER.length) out.hidden.pop();
    }
    return out;
  }

  // The blank day every fresh install starts on.
  function makeDefaultState() {
    return {
      schema: SCHEMA,
      view: "poppy",
      plannerDate: null,
      plannerMode: null,
      plannerGoals: DEFAULT_PLANNER_GOALS.map((g) => Object.assign({}, g)),
      plannerPrefs: sanitizePlannerPrefs(),
      plannerFocus: null,
      plannerStats: { durations: {} },
      checks: { events: {}, rituals: { poppy: {}, tany: {} } },
      customEvents: [],
      rituals: { poppy: [], tany: [] },
      edits: {},
      wellness: { poppy: makeWellness(), tany: makeWellness() },
      dashboard: { poppy: makeDashboard(), tany: makeDashboard() },
      finance: makeFinance(),
      period: [],
      notifications: [],
      anchorDays: { poppy: {}, tany: {} },
      anchorDate: planDateKey(),
      bellRead: false,
      reduceMotion: false
    };
  }

  let state = makeDefaultState();
  let littleHome, homeFrame;
  let onboarding;
  let openOverlay = null; // { el, type, restore }
  let toastTimer = 0;
  let activeUndo = null;
  // Water keeps its own short undo history so the visible Undo button can step back past a mis-tap.
  const waterUndoStacks = { poppy: [], tany: [] };
  let paletteItems = [];
  let paletteIndex = 0;
  // Ephemeral view state (not saved): expansion, inline editing, drag, menu, envelope, add forms.
  const expanded = new Set();
  let editingId = null;
  let dragId = null;
  let menuEventId = null;
  let menuTriggerEl = null;
  let noteSealed = false;
  let addKind = null; // "ritual" while the inline anchor form is open

  /* ---------- Small helpers ---------- */
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const icon = (id, cls) => `<svg class="ico${cls ? " " + cls : ""}" aria-hidden="true"><use href="#${id}"></use></svg>`;
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const toMinutes = (t) => { const p = String(t || "00:00").split(":"); return (Number(p[0]) || 0) * 60 + (Number(p[1]) || 0); };
  const persona = () => {
    const profile = PROFILES[state.view];
    const name = state.profileSetup?.name;
    return name ? { ...profile, name, heroEm: name + ".", ritualsEyebrow: name + "’s rituals", noteTitle: "For you, " + name } : profile;
  };
  const eventDone = (id) => !!(state.checks.events && state.checks.events[id]);
  const prefersReduced = () => state.reduceMotion || (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const snapshotState = () => JSON.parse(JSON.stringify(state));
  const cssEscape = (value) => {
    if (window.CSS && typeof window.CSS.escape === "function") return window.CSS.escape(value);
    return String(value).replace(/["\\]/g, "\\$&");
  };
  const numWord = (n) => ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"][n] || String(n);

  let storedState = null;
  let storageIssue = "";
  let unreadableSave = false;

  function setStorageIssue(message) {
    storageIssue = message;
    const banner = $("#storageStatus");
    if (banner) {
      banner.textContent = message;
      banner.hidden = !message;
    }
  }

  function persist() {
    try {
      if (unreadableSave) {
        setStorageIssue("The saved data could not be read. Restore a backup to replace it.");
        return false;
      }
      if (localStorage.getItem(STORAGE_KEY) !== storedState) {
        setStorageIssue("A newer save exists in another tab. Changes here are unsaved. Export a backup before reloading.");
        return false;
      }
      const next = JSON.stringify(state);
      if (next !== storedState) localStorage.setItem(STORAGE_KEY, next);
      storedState = next;
      setStorageIssue("");
      if (littleHome && !homeFrame) homeFrame = requestAnimationFrame(() => { homeFrame = 0; littleHome.render(); });
      return true;
    } catch {
      setStorageIssue("Changes are unsaved. Browser storage is unavailable or full. Export a backup before closing this tab.");
      return false;
    }
  }

  /* ---------- Loading, sanitising and old-save migration ---------- */
  const cleanText = (v, max) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, max) : "");
  const isIconName = (v) => typeof v === "string" && /^i-[a-z-]+$/.test(v);
  const hasKeys = (o) => !!o && typeof o === "object" && Object.keys(o).length > 0;

  // Any save written by the old sample-day version carries checks, edits or
  // custom plans. If nothing like that is there (just a view/day), it is blank.
  function legacyHasOwnData(raw) {
    if (Array.isArray(raw.customEvents) && raw.customEvents.length) return true;
    if (hasKeys(raw.edits)) return true;
    const rc = raw.checks && typeof raw.checks === "object" ? raw.checks : {};
    return hasKeys(rc.events) || hasKeys(rc.us) || hasKeys(rc.rituals && rc.rituals.poppy) || hasKeys(rc.rituals && rc.rituals.tany);
  }

  function sanitizePlans(list) {
    if (!Array.isArray(list)) return [];
    const seen = new Set();
    const out = [];
    list.forEach((e) => {
      if (!e || typeof e !== "object") return;
      if (typeof e.id !== "string" || !e.id.trim() || seen.has(e.id)) return;
      const title = cleanText(e.title, 58);
      if (!title) return;
      if (typeof e.time !== "string" || !/^\d{2}:\d{2}$/.test(e.time)) return;
      if (["us", "poppy", "tany", "split"].indexOf(e.owner) < 0) return;
      const plan = {
        id: e.id.slice(0, 60),
        date: validPlanDate(e.date) ? e.date : LEGACY_DAY,
        time: e.time,
        dur: typeof e.dur === "string" && /^\d{1,3} min$/.test(e.dur) ? e.dur : "30 min",
        title,
        meta: cleanText(e.meta, 160),
        owner: e.owner,
        icon: isIconName(e.icon) ? e.icon : "i-sparkles",
        custom: true
      };
      if (typeof e.seriesId === "string" && e.seriesId && Number.isInteger(e.seriesIndex) && e.seriesIndex >= 0 && e.seriesIndex < 400) {
        plan.seriesId = e.seriesId.slice(0, 60);
        plan.seriesIndex = e.seriesIndex;
      }
      // Planner intelligence fields are optional and additive.
      if (PLAN_CATEGORIES.indexOf(e.category) >= 0) plan.category = e.category;
      if (PLAN_PRIORITIES.indexOf(e.priority) >= 0) plan.priority = e.priority;
      if (PLAN_ENERGIES.indexOf(e.energy) >= 0) plan.energy = e.energy;
      if (e.fixed === true) plan.fixed = true;
      if (typeof e.notes === "string" && e.notes.trim()) plan.notes = e.notes.trim().slice(0, 600);
      if (Number.isInteger(e.reminder) && e.reminder >= -1 && e.reminder <= 240) plan.reminder = e.reminder;
      if (Number.isFinite(e.createdAt) && e.createdAt > 0) plan.createdAt = Math.round(e.createdAt);
      if (Array.isArray(e.subtasks)) {
        const steps = [];
        const seenSteps = new Set();
        e.subtasks.forEach((step) => {
          if (steps.length >= 20 || !step || typeof step !== "object") return;
          const stepTitle = cleanText(step.title, 90);
          if (!stepTitle) return;
          let stepId = typeof step.id === "string" && step.id.trim() ? step.id.slice(0, 40) : "";
          if (!stepId || seenSteps.has(stepId)) stepId = "st-" + (seenSteps.size + 1) + "-" + steps.length;
          seenSteps.add(stepId);
          steps.push({ id: stepId, title: stepTitle, done: !!step.done });
        });
        if (steps.length) plan.subtasks = steps;
      }
      if (e.owner === "split" && e.parts && typeof e.parts === "object") {
        const parts = {};
        ["poppy", "tany"].forEach((who) => {
          const src = e.parts[who];
          if (!src || typeof src !== "object") return;
          const halfTitle = cleanText(src.title, 58);
          if (halfTitle) parts[who] = { title: halfTitle, meta: cleanText(src.meta, 160) };
        });
        if (Object.keys(parts).length) plan.parts = parts;
      }
      seen.add(plan.id);
      out.push(plan);
    });
    return out;
  }

  function sanitizeRitualList(list, max) {
    if (!Array.isArray(list)) return [];
    const limit = max || MAX_RITUALS;
    const seen = new Set();
    const out = [];
    list.forEach((it) => {
      if (out.length >= limit || !it || typeof it !== "object") return;
      if (typeof it.id !== "string" || !it.id.trim() || seen.has(it.id)) return;
      const title = cleanText(it.title, 58);
      if (!title) return;
      seen.add(it.id);
      out.push({
        id: it.id.slice(0, 60),
        title,
        meta: cleanText(it.meta, 80),
        icon: isIconName(it.icon) ? it.icon : "i-sparkles",
        week: Array.isArray(it.week) ? it.week.slice(0, 6).map((v) => (v ? 1 : 0)) : null
      });
    });
    return out;
  }

  function sanitizeWellness(src) {
    const out = makeWellness();
    if (!src || typeof src !== "object") return out;
    const whole = (v, min, max) => {
      const n = Math.round(Number(v));
      return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : 0;
    };
    out.water = whole(src.water, 0, WELL_LIMITS.water);
    out.protein = whole(src.protein, 0, WELL_LIMITS.protein);
    out.sleep = whole(src.sleep, 0, WELL_LIMITS.sleep);
    out.move = whole(src.move, 0, WELL_LIMITS.move);
    out.mood = whole(src.mood, 0, 5);
    out.energy = whole(src.energy, 0, 5);
    const basics = src.basics && typeof src.basics === "object" ? src.basics : {};
    WELL_BASICS.forEach((b) => { out.basics[b.id] = !!basics[b.id]; });
    sanitizeWellLogs(out, src);
    return out;
  }

  // Keep only checks that belong to something that still exists on the page.
  function keepChecks(obj, list) {
    const out = {};
    (list || []).forEach((item) => { if (obj && obj[item.id]) out[item.id] = true; });
    return out;
  }

  // Money is additive: older saves start with an empty ledger. Bad rows are dropped,
  // amounts and budgets are clamped, and unknown categories fall back to Other.
  function sanitizeFinance(raw) {
    const out = makeFinance();
    if (!raw || typeof raw !== "object") return out;
    if (Object.hasOwn(FIN_CURRENCIES, raw.currency)) out.currency = raw.currency;
    out.budgetCurrency = Object.hasOwn(FIN_CURRENCIES, raw.budgetCurrency) ? raw.budgetCurrency : out.currency;
    if (typeof raw.month === "string" && /^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(raw.month)) out.month = raw.month;
    const budget = Number(raw.budget);
    if (isFinite(budget) && budget > 0) out.budget = Math.min(Math.round(budget * 100) / 100, 1e12);
    const seen = new Set();
    (Array.isArray(raw.entries) ? raw.entries : []).forEach((e) => {
      if (!e || typeof e !== "object") return;
      if (typeof e.id !== "string" || !e.id.trim() || seen.has(e.id)) return;
      const title = cleanText(e.title, 60);
      const amount = Number(e.amount);
      if (!title || !isFinite(amount) || amount <= 0) return;
      const type = e.type === "income" ? "income" : "expense";
      const cats = FIN_CATEGORIES[type];
      out.entries.push({
        id: e.id.slice(0, 60),
        title,
        amount: Math.min(Math.round(amount * 100) / 100, 1e12),
        currency: Object.hasOwn(FIN_CURRENCIES, e.currency) ? e.currency : out.currency,
        type,
        category: cats.indexOf(e.category) >= 0 ? e.category : "Other",
        who: FIN_WHO[e.who] ? e.who : "us",
        date: validPlanDate(e.date) ? e.date : LEGACY_DAY,
        at: typeof e.at === "string" && /^\d{2}:\d{2}$/.test(e.at) ? e.at : "12:00"
      });
      seen.add(e.id);
    });
    finSortEntries(out.entries);
    return out;
  }

  function loadState() {
    let raw = {};
    try {
      storedState = localStorage.getItem(STORAGE_KEY);
      raw = JSON.parse(storedState || "{}");
      if (!raw || Array.isArray(raw) || typeof raw !== "object") throw Error("Invalid save");
    } catch {
      unreadableSave = true;
      raw = {};
      setStorageIssue("The existing save could not be read. Restore a backup or try another browser profile.");
    }
    return sanitizeState(raw);
  }

  function sanitizeState(raw, applyQuery = true) {
    if (!raw || typeof raw !== "object") raw = {};
    const legacy = raw.schema !== SCHEMA;
    // A save from the old sample-day version: keep the sample lists so the
    // checks and edits it holds still point at something (the migration path).
    const migrate = legacy && legacyHasOwnData(raw);
    const savedChecks = raw.checks && typeof raw.checks === "object" ? raw.checks : {};
    const savedRituals = savedChecks.rituals && typeof savedChecks.rituals === "object" ? savedChecks.rituals : {};
    const s = makeDefaultState();

    s.profileSetup = window.DearMeOnboarding.sanitize(raw.profileSetup);
    s.view = raw.view === "tany" ? "tany" : "poppy";
    const q = new URLSearchParams(location.search).get("view");
    if (s.profileSetup) s.view = s.profileSetup.profile;
    else if (applyQuery && window.DearMeOnboarding.isProfile(q)) s.view = q;
    s.plannerDate = validPlanDate(raw.plannerDate) ? raw.plannerDate : null;
    s.plannerMode = ["day", "week", "month"].includes(raw.plannerMode) ? raw.plannerMode : null;
    s.plannerGoals = sanitizePlannerGoals(raw.plannerGoals);
    s.plannerPrefs = sanitizePlannerPrefs(raw.plannerPrefs);
    s.plannerStats = sanitizePlannerStats(raw.plannerStats);
    s.finance = sanitizeFinance(raw.finance);
    if (Array.isArray(raw.period)) {
      const entries = new Map();
      raw.period.forEach((entry) => {
        if (entry && validPlanDate(entry.date) && PERIOD_FLOWS.includes(entry.flow)) {
          entries.set(entry.date, { date: entry.date, flow: entry.flow, note: cleanText(entry.note, 160) });
        }
      });
      s.period = [...entries.values()];
    }
    s.bellRead = !!raw.bellRead;
    const home = raw.littleHome;
    if (home && typeof home === "object") {
      const objects = (val) => Array.isArray(val) ? val.filter((item) => item && typeof item === "object") : [];
      s.littleHome = {
        people: Object.fromEntries(["poppy","tany"].flatMap((who) => home.people?.[who] && typeof home.people[who] === "object" ? [[who,home.people[who]]] : [])),
        goals: objects(home.goals).filter((item) => ["goal","ritual","savings"].includes(item.type) && typeof item.id === "string" && typeof item.name === "string"),
        jar: objects(home.jar).filter((item) => typeof item.id === "string" && typeof item.text === "string"),
        memories: objects(home.memories).filter((item) => typeof item.id === "string" && typeof item.text === "string"),
        focus: objects(home.focus).filter((item) => validPlanDate(item.date) && Number.isFinite(item.ms)),
        anniversary: validPlanDate(home.anniversary) ? home.anniversary : ""
      };
    }
    if (typeof raw.photoAlbum === "string" && /^album[a-z0-9-]+$/.test(raw.photoAlbum)) s.photoAlbum = raw.photoAlbum;
    s.notifications = (Array.isArray(raw.notifications) ? raw.notifications : []).filter((entry) =>
      entry && typeof entry.id === "string" && ["poppy", "tany", "us"].includes(entry.owner) &&
      typeof entry.title === "string" && Number.isFinite(entry.at) && Math.abs(entry.at) <= 8640000000000000).slice(-100).map((entry) => ({
        id: entry.id, owner: entry.owner, title: entry.title.slice(0, 200), at: entry.at,
        readBy: Array.isArray(entry.readBy) ? entry.readBy.filter((profile) => ["poppy", "tany"].includes(profile)) : entry.read ? ["poppy", "tany"] : []
      }));
    s.anchorDate = validPlanDate(raw.anchorDate) ? raw.anchorDate : LEGACY_DAY;
    for (const profile of ["poppy", "tany"]) {
      for (const [date, checks] of Object.entries(raw.anchorDays?.[profile] || {})) {
        if (validPlanDate(date) && checks && typeof checks === "object") s.anchorDays[profile][date] = Object.fromEntries(Object.entries(checks).filter(([, done]) => done === true));
      }
    }
    s.reduceMotion = !!raw.reduceMotion;
    // Everyday-care logs are additive: older saves simply start with a blank log.
    s.wellness = {
      poppy: sanitizeWellness(raw.wellness && raw.wellness.poppy),
      tany: sanitizeWellness(raw.wellness && raw.wellness.tany)
    };
    s.dashboard = {
      poppy: sanitizeDashboard(raw.dashboard && raw.dashboard.poppy),
      tany: sanitizeDashboard(raw.dashboard && raw.dashboard.tany)
    };

    if (migrate) {
      // Sample plans come first (so equal times keep their order), then anything
      // the user added themselves.
      s.customEvents = templatePlans().concat(sanitizePlans(raw.customEvents).filter((e) => SAMPLE_EVENT_IDS.indexOf(e.id) < 0));
      s.rituals = { poppy: templateRituals("poppy"), tany: templateRituals("tany") };
    } else if (legacy) {
      // A save with only a view/day/bell flag: nothing to keep, start blank.
      s.customEvents = sanitizePlans(raw.customEvents);
    } else {
      s.customEvents = sanitizePlans(raw.customEvents);
      s.rituals = {
        poppy: sanitizeRitualList(raw.rituals && raw.rituals.poppy),
        tany: sanitizeRitualList(raw.rituals && raw.rituals.tany)
      };
    }

    const evChecks = Object.assign({}, migrate ? SAMPLE_CHECKS.events : {}, savedChecks.events || {});
    const poppyChecks = Object.assign({}, migrate ? SAMPLE_CHECKS.rituals.poppy : {}, savedRituals.poppy || {});
    const tanyChecks = Object.assign({}, migrate ? SAMPLE_CHECKS.rituals.tany : {}, savedRituals.tany || {});
    s.checks = {
      events: keepChecks(evChecks, s.customEvents),
      rituals: { poppy: keepChecks(poppyChecks, s.rituals.poppy), tany: keepChecks(tanyChecks, s.rituals.tany) }
    };

    // A focus session survives reloads only while its plan still exists.
    s.plannerFocus = sanitizePlannerFocus(raw.plannerFocus, s.customEvents);

    // Inline edits are additive and are keyed by plan id.
    const validIds = new Set(s.customEvents.map((e) => e.id));
    const cleanEdits = {};
    if (raw.edits && typeof raw.edits === "object") {
      Object.keys(raw.edits).forEach((id) => {
        if (!validIds.has(id)) return;
        const ed = raw.edits[id];
        if (!ed || typeof ed !== "object") return;
        const next = {};
        if (typeof ed.time === "string" && /^\d{2}:\d{2}$/.test(ed.time)) next.time = ed.time;
        if (typeof ed.dur === "string" && /^\d{1,3} min$/.test(ed.dur)) next.dur = ed.dur;
        if (typeof ed.title === "string" && ed.title.trim()) next.title = ed.title.trim().slice(0, 80);
        if (typeof ed.note === "string") next.note = ed.note.slice(0, 160);
        // Split plans keep title + note edits per owner, so one person's
        // rewrite of their half never leaks onto the other's page.
        if (ed.parts && typeof ed.parts === "object") {
          const parts = {};
          ["poppy", "tany"].forEach((who) => {
            const src = ed.parts[who];
            if (!src || typeof src !== "object") return;
            const half = {};
            if (typeof src.title === "string" && src.title.trim()) half.title = src.title.trim().slice(0, 80);
            if (typeof src.note === "string") half.note = src.note.slice(0, 160);
            if (Object.keys(half).length) parts[who] = half;
          });
          if (Object.keys(parts).length) next.parts = parts;
        }
        if (Object.keys(next).length) cleanEdits[id] = next;
      });
    }
    s.edits = cleanEdits;

    const today = planDateKey();
    if (validPlanDate(raw.anchorDate) && raw.anchorDate !== today) {
      if (s.plannerDate === raw.anchorDate) s.plannerDate = today;
      if (s.finance.month === raw.anchorDate.slice(0, 7)) s.finance.month = null;
    }
    rollDaily(s, today);
    return s;
  }

  function toast(message, undoFn) {
    if (storageIssue) { message = storageIssue; undoFn = null; }
    const el = $("#toast");
    if (!el) return;
    const msg = $("#toastMsg");
    const undo = $("#toastUndo");
    if (msg) msg.textContent = message; else el.textContent = message;
    activeUndo = typeof undoFn === "function" ? undoFn : null;
    if (undo) undo.hidden = !activeUndo;
    el.classList.add("is-on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.classList.remove("is-on");
      activeUndo = null;
      if (undo) undo.hidden = true;
    }, activeUndo ? 5600 : 2800);
  }

  function dismissToast() {
    activeUndo = null;
    clearTimeout(toastTimer);
    const el = $("#toast");
    if (el) el.classList.remove("is-on");
    const undo = $("#toastUndo");
    if (undo) undo.hidden = true;
  }

  function undoLast() {
    const fn = activeUndo;
    if (!fn) return;
    dismissToast();
    fn();
  }

  function pushUndoEntry(stacks, fn) {
    const stack = stacks[state.view] || (stacks[state.view] = []);
    let used = false;
    const entry = () => {
      if (used) return;
      used = true;
      const i = stack.indexOf(entry);
      if (i >= 0) stack.splice(i, 1);
      fn();
    };
    stack.push(entry);
    if (stack.length > 40) stack.shift();
    return entry;
  }

  function undoEntry(stacks) {
    const stack = stacks[state.view] || [];
    const entry = stack[stack.length - 1];
    if (entry) entry();
  }

  // Food logs share one short history per profile (protein, calories and the other plate metrics).
  const foodUndoStacks = { poppy: [], tany: [] };
  const pushWaterUndo = (fn) => pushUndoEntry(waterUndoStacks, fn);
  const pushFoodUndo = (fn) => pushUndoEntry(foodUndoStacks, fn);
  const undoWater = () => undoEntry(waterUndoStacks);
  const undoFood = () => undoEntry(foodUndoStacks);

  function burst(originEl, big) {
    if (prefersReduced()) return;
    const host = $("#burst");
    if (!host) return;
    const r = originEl && originEl.getBoundingClientRect ? originEl.getBoundingClientRect() : null;
    const x = r ? r.left + r.width / 2 : window.innerWidth / 2;
    const y = r ? r.top + r.height / 2 : window.innerHeight * 0.36;
    const colors = state.view === "poppy"
      ? ["#c8963e", "#7951A8", "#e59b7c", "#fffdf9", "#b79ad9"]
      : ["#e6c576", "#9bafff", "#ffad9b", "#f4f6ff", "#c9a6ff"];
    const count = big ? 32 : 16;
    for (let i = 0; i < count; i++) {
      const bit = document.createElement("i");
      bit.className = "burst-bit" + (i % 4 === 0 ? " is-star" : i % 7 === 0 ? " is-ring" : "");
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
      const dist = 54 + Math.random() * (big ? 140 : 90);
      const size = 4 + Math.random() * 5.5;
      bit.style.left = x + "px";
      bit.style.top = y + "px";
      bit.style.setProperty("--dx", Math.cos(angle) * dist + "px");
      bit.style.setProperty("--dy", (Math.sin(angle) * dist - 34) + "px");
      bit.style.setProperty("--rot", Math.round(Math.random() * 320 - 160) + "deg");
      bit.style.setProperty("--s", size.toFixed(1) + "px");
      bit.style.setProperty("--c", colors[i % colors.length]);
      bit.style.setProperty("--delay", (Math.random() * 0.07).toFixed(2) + "s");
      host.appendChild(bit);
      setTimeout(() => bit.remove(), 1300);
    }
  }

  /* ---------- Theme + persona ---------- */
  function applyTheme() {
    document.documentElement.setAttribute("data-theme", state.view);
    const p = persona();
    $("#activeProfileImage").src = p.avatar;
    $("#activeProfileName").textContent = p.name;
    $(".active-profile").setAttribute("aria-label", "Open settings for " + p.name);
    $("#settingsProfileName").textContent = p.name;
    $("#onboardingPartner").textContent = "Invite " + window.DearMeOnboarding.profiles[state.view === "poppy" ? "tany" : "poppy"];
    document.documentElement.classList.toggle("gentle-motion", !!state.reduceMotion);
  }

  function renderAll(animate) {
    applyTheme();
    renderPersona(animate !== false);
    renderTimeline(animate !== false);
    updateDerived();
    updateBell();
    syncSettingsCards();
    syncSidebarToggle();
    syncNote();
    renderFinance();
    renderTodayDashboard();
    requestAnimationFrame(positionNavIndicator);
  }

  const sameSaveValue = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b);
  const saveObject = (value) => value && typeof value === "object" && !Array.isArray(value);
  const undoConflict = Symbol("undo conflict");

  function reverseSaveChange(before, after, current) {
    if (sameSaveValue(before, after)) return current;
    if (sameSaveValue(after, current)) return before;
    if (sameSaveValue(before, current)) return current;
    if ([before, after, current].every(saveObject)) {
      const result = { ...current };
      for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) {
        const value = reverseSaveChange(before[key], after[key], current[key]);
        if (value === undefined) delete result[key];
        else Object.defineProperty(result, key, { value, enumerable: true, writable: true, configurable: true });
      }
      return result;
    }
    if ([before, after, current].every(Array.isArray)) {
      // Merge unrelated records by identity. Lists without distinct identities are atomic.
      const lists = [before, after, current];
      const key = ["id", "date"].find((field) => lists.every((list) =>
        list.every((record) => saveObject(record) && typeof record[field] === "string") &&
        new Set(list.map((record) => record[field])).size === list.length));
      if (key) {
        const [oldRows, savedRows, liveRows] = lists.map((list) => new Map(list.map((record) => [record[key], record])));
        const common = (a, b) => [...a.keys()].filter((id) => b.has(id));
        if (!sameSaveValue(common(oldRows, savedRows), common(savedRows, oldRows))) throw undoConflict;
        for (const id of new Set([...oldRows.keys(), ...savedRows.keys()])) {
          const value = reverseSaveChange(oldRows.get(id), savedRows.get(id), liveRows.get(id));
          if (value === undefined) liveRows.delete(id);
          else liveRows.set(id, value);
        }
        const order = current.map((record) => record[key]).filter((id) => liveRows.has(id));
        const oldOrder = [...oldRows.keys()];
        oldOrder.forEach((id, index) => {
          if (!liveRows.has(id) || order.includes(id)) return;
          const next = oldOrder.slice(index + 1).find((other) => order.includes(other));
          order.splice(next === undefined ? order.length : order.indexOf(next), 0, id);
        });
        return order.map((id) => liveRows.get(id));
      }
    }
    throw undoConflict;
  }

  function undoSnapshot(before) {
    const after = snapshotState();
    // An undo acts on records, never on the current view, calendar selection or inbox.
    const excluded = ["view", "plannerDate", "notifications"];
    const changes = [...new Set([...Object.keys(before), ...Object.keys(after)])]
      .filter((key) => !excluded.includes(key) && !sameSaveValue(before[key], after[key]));
    return () => {
      let reverted;
      try {
        reverted = changes.map((key) => [key, reverseSaveChange(before[key], after[key], state[key])]);
      } catch (error) {
        if (error !== undoConflict) throw error;
        toast("This item has changed since then. Your newer changes were kept.");
        return;
      }
      for (const [key, value] of reverted) state[key] = value;
      rollDaily(state);
      resetSleepDraft(true);
      editingId = null;
      closeRowMenu(false);
      persist();
      renderAll(false);
      toast("Change undone.");
    };
  }

  function renderPersona(animate) {
    const p = persona();
    const hero = $(".hero");
    const partnerKey = state.view === "poppy" ? "tany" : "poppy";
    // Only the page owner's character appears in the hero — the partner is
    // never drawn on the other person's page.
    const main = $("#heroMain");
    $("#heroName").textContent = p.heroEm;
    main.dataset.who = state.view;
    main.src = POSES[state.view][poseIndex[state.view]].src;
    updatePoseLabel(state.view);

    // The letter is from the other profile.
    const other = PROFILES[partnerKey];
    const tlEyebrow = $("#timelineEyebrow");
    if (tlEyebrow) tlEyebrow.textContent = p.name + "’s day";
    $("#ritualsEyebrow").textContent = p.ritualsEyebrow;
    $("#ritualsTitle").textContent = p.ritualsTitle;
    $("#noteEyebrow").textContent = p.noteEyebrow;
    $("#noteTitle").textContent = p.noteTitle;
    const envTo = $("#envTo");
    if (envTo) envTo.textContent = "for " + p.name;
    $("#noteText").textContent = p.noteText;
    $("#noteSign").textContent = p.noteSign;
    $("#noteAvatar").src = p.noteAvatar;
    $("#noteAvatar").alt = state.view === "poppy" ? "Tany" : "Poppy";
    const sealAvatar = $("#noteSealAvatar");
    if (sealAvatar) { sealAvatar.src = other.avatar; sealAvatar.alt = ""; }
    syncTitle();
    renderRituals();
    renderWellness();
    renderPeriodTracker();
    syncSettingsCards();
    if (animate) {
      hero.classList.remove("is-swapping");
      void hero.offsetWidth;
      hero.classList.add("is-swapping");
      setTimeout(() => hero.classList.remove("is-swapping"), 650);
    }
  }

  function updatePoseLabel(who) {
    const current = poseIndex[who] + 1;
    const total = POSES[who].length;
    $("#poseCount").textContent = current + " / " + total;
    $("#heroPose").setAttribute("aria-label", "Change " + persona().name + "’s pose. Pose " + current + " of " + total);
  }

  function preloadPoses() {
    const who = state.view;
    if (preloadedPoses.has(who)) return;
    preloadedPoses.add(who);
    for (const { src } of POSES[who]) {
      const image = new Image();
      image.src = src;
    }
  }

  function cyclePose() {
    const who = state.view;
    const charEl = $("#heroMain");
    preloadPoses();
    poseIndex[who] = (poseIndex[who] + 1) % POSES[who].length;
    const pose = POSES[who][poseIndex[who]];
    charEl.src = pose.src;
    updatePoseLabel(who);
    if (!prefersReduced() && charEl.animate) {
      charEl.getAnimations().filter((animation) => animation.id === "pose-transition").forEach((animation) => animation.cancel());
      const animation = charEl.animate([
        { opacity: .5, translate: "0 6px", scale: ".94", rotate: "-3deg" },
        { opacity: 1, translate: "0 -2px", scale: "1.018", rotate: "1deg", offset: .66 },
        { opacity: 1, translate: "0 0", scale: "1", rotate: "0deg" }
      ], { duration: 390, easing: "cubic-bezier(.2,.72,.28,1)" });
      animation.id = "pose-transition";
    }
    toast(pose.note);
  }

  /* ---------- Personal anchors ---------- */
  function remainingFoot(left, allDoneText) {
    if (left <= 0) return allDoneText;
    return (numWord(left) || left) + " anchor" + (left === 1 ? "" : "s") + " to go.";
  }

  function anchorWeekHtml(item, done) {
    const w = wellState();
    const history = state.anchorDays[state.view];
    const linked = w.config.movement?.anchor === item.id;
    const week = Array.from({length: 6}, (_, index) => {
      const day = shiftPlanDate(planDateKey(), index - 6);
      return linked ? w.logs.move.reduce((total, entry) => total + (entry.date === day ? Number(entry.km) || 0 : 0), 0) >= w.config.targets.runKm : !!history[day]?.[item.id];
    }).concat([done]);
    const kept = week.filter(Boolean).length;
    return `<span class="anchor-week" role="img" aria-label="Kept on ${kept} of the last 7 days">${week.map((on, i) => `<i class="${on ? "is-on" : ""}${i === 6 ? " is-today" : ""}"></i>`).join("")}</span>`;
  }

  function emptyCheckHtml(who, adding) {
    return `<li class="check-empty">
      <span class="check-empty-icon">${icon("i-sparkles")}</span>
      <strong>No anchors yet</strong>
      ${adding ? "" : `<button class="btn btn-secondary btn-small" type="button" data-add-ritual>${icon("i-plus")}<span>Add an anchor</span></button>`}
    </li>`;
  }

  // Inline "new anchor" form.
  function addFormHtml() {
    return `<form class="inline-add-form" data-add-form="ritual" novalidate>
      <div class="iaf-head">
        <span class="iaf-heading">New anchor</span>
        <div class="iaf-icons" role="radiogroup" aria-label="Pick an icon">
          ${RITUAL_ICONS.map((ic, i) => `<label class="iaf-icon" title="${ic.replace("i-", "").replace("-", " ")}"><input type="radio" name="icon" value="${ic}"${i === 0 ? " checked" : ""} /><span>${icon(ic)}</span></label>`).join("")}
        </div>
      </div>
      <label class="tl-field"><span>Name</span><input type="text" name="title" maxlength="58" placeholder="e.g. Read 20 pages" autocomplete="off" /></label>
      <label class="tl-field"><span>Note <em>optional</em></span><input type="text" name="meta" maxlength="80" placeholder="Optional note" autocomplete="off" /></label>
      <p class="tl-edit-error" data-add-error hidden></p>
      <div class="iaf-actions">
        <button class="btn btn-quiet btn-mini" type="button" data-add-cancel>Cancel</button>
        <button class="btn btn-primary btn-mini" type="submit">Add anchor</button>
      </div>
    </form>`;
  }

  function slotHtml(empty, count) {
    if (addKind === "ritual") return addFormHtml();
    if (empty) return "";
    if (count >= MAX_RITUALS) return `<p class="add-limit">${numWord(MAX_RITUALS)} is plenty for one day.</p>`;
    return `<button class="btn btn-text btn-small add-inline" type="button" data-add-ritual>${icon("i-plus")}<span>Add an anchor</span></button>`;
  }

  function renderAddSlots() {
    const rituals = state.rituals[state.view] || [];
    const rSlot = $("#ritualAdd");
    if (rSlot) rSlot.innerHTML = slotHtml(!rituals.length, rituals.length);
  }

  function checkRow(item, done, owner) {
    return `<li class="check-item">
      <button class="check-row${done ? " is-done" : ""}" type="button" data-check="ritual" data-owner="${owner}" data-id="${esc(item.id)}" aria-pressed="${done ? "true" : "false"}">
        <span class="check-icon">${icon(item.icon)}</span>
        <span class="check-text"><span class="check-title">${esc(item.title)}</span>${item.meta ? `<span class="check-meta">${esc(item.meta)}</span>` : ""}</span>
        ${anchorWeekHtml(item, done)}
        <span class="check-box">${icon("i-check")}</span>
      </button>
      <button class="check-del" type="button" data-del-ritual="${esc(item.id)}" aria-label="Remove ${esc(item.title)}" title="Remove">${icon("i-x")}</button>
    </li>`;
  }

  function renderRituals() {
    const p = persona();
    const list = state.rituals[state.view] || [];
    const checks = state.checks.rituals[state.view] || {};
    const w = wellState();
    const linked = w.config.movement?.anchor;
    const isDone = (r) => r.id === linked ? runDistance(w) >= w.config.targets.runKm : !!checks[r.id];
    const done = list.filter(isDone).length;
    const total = list.length;
    $("#ritualsEyebrow").textContent = p.ritualsEyebrow;
    $("#ritualsTitle").textContent = p.ritualsTitle;
    $("#ritualList").innerHTML = total
      ? list.map((r) => checkRow(r, isDone(r), state.view)).join("")
      : emptyCheckHtml(p.name, addKind === "ritual");
    const pct = total ? done / total : 0;
    const ring = $("#ringFill");
    if (ring) {
      ring.style.width = (pct * 100).toFixed(1) + "%";
      ring.style.strokeDasharray = RING_C.toFixed(2);
      ring.style.strokeDashoffset = (RING_C * (1 - pct)).toFixed(2);
    }
    const wrap = $("#ritualRing");
    if (wrap) {
      wrap.dataset.done = String(done);
      wrap.dataset.total = String(total);
      wrap.setAttribute("aria-label", total ? done + " of " + total + " rituals done" : "No anchors yet");
    }
    $("#ringCount").textContent = done + "/" + total;
    $("#ritualFoot").textContent = total
      ? remainingFoot(total - done, p.footAll)
      : "";
    renderAddSlots();
    renderTodayStats();
  }

  /* ---------- Everyday care (water, protein, sleep, mood, movement) ---------- */
  const fmtInt = (n) => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const fmtSleep = (min) => {
    const total = Math.max(0, Math.round(Number(min) || 0));
    return Math.floor(total / 60) + "h " + String(total % 60).padStart(2, "0") + "m";
  };
  const fmtSleepWords = (min) => {
    const total = Math.max(0, Math.round(Number(min) || 0));
    const h = Math.floor(total / 60);
    const m = total % 60;
    if (!h) return m + " minutes";
    if (!m) return h + (h === 1 ? " hour" : " hours");
    return h + " hours " + m + " minutes";
  };

  /* ==========================================================================
     Everyday care — interactive, personalised wellness widgets
     All records live in state.wellness[poppy|tany] (additive to schema 2).
     ========================================================================== */
  function wellState() {
    if (!state.wellness || typeof state.wellness !== "object") state.wellness = { poppy: makeWellness(), tany: makeWellness() };
    if (!state.wellness[state.view]) state.wellness[state.view] = makeWellness();
    return ensureCare(state.wellness[state.view]);
  }

  function ensureCare(w) {
    if (!w || typeof w !== "object") return makeWellness();
    const base = makeWellness();
    if (!w.basics || typeof w.basics !== "object") w.basics = {};
    WELL_BASICS.forEach((b) => { if (typeof w.basics[b.id] !== "boolean") w.basics[b.id] = false; });
    if (!w.logs || typeof w.logs !== "object") w.logs = {};
    Object.keys(base.logs).forEach((k) => { if (!Array.isArray(w.logs[k])) w.logs[k] = []; });
    if (!w.nutrients || typeof w.nutrients !== "object") w.nutrients = { fibre: 0, calcium: 0, calories: 0 };
    w.nutrients.calories = Math.max(0, Math.round(Number(w.nutrients.calories) || 0));
    if (!w.sleepSheet || typeof w.sleepSheet !== "object") {
      // A legacy sleep total (minutes) becomes a sheet with a plausible bedtime.
      const total = Math.min(WELL_LIMITS.sleep, Math.max(0, Math.round((Number(w.sleep) || 0) / 30) * 30));
      w.sleepSheet = { bed: 1380, wake: (1380 + total) % 1440, awake: 0, quality: 0, notes: "", date: LEGACY_DAY };
    }
    if (["protein", "fibre", "calcium", "calories"].indexOf(w.nutritionView) < 0) w.nutritionView = "calories";
    w.proteinMetric = w.nutritionView;
    if (!w.checkedBasics || typeof w.checkedBasics !== "object") w.checkedBasics = { date: planDateKey(), ids: {} };
    if (!w.checkedBasics.ids || typeof w.checkedBasics.ids !== "object") w.checkedBasics.ids = {};
    if (!w.customValues || typeof w.customValues !== "object") w.customValues = {};
    if (!w.checkinDraft || typeof w.checkinDraft !== "object") w.checkinDraft = null;
    if (!w.config || typeof w.config !== "object") w.config = {};
    const c = w.config;
    if (!Array.isArray(c.order)) c.order = [];
    // keep only known tracker ids, then append any missing built-ins
    const known = CARE_DEFAULT_ORDER.slice();
    (Array.isArray(c.custom) ? c.custom : []).forEach((d) => { if (d && d.id) known.push(c.customPrefix ? d.id : "c:" + d.id); });
    c.order = c.order.filter((id, i, arr) => known.indexOf(id) >= 0 && arr.indexOf(id) === i);
    CARE_DEFAULT_ORDER.forEach((id) => { if (c.order.indexOf(id) < 0) c.order.push(id); });
    if (!Array.isArray(c.hidden)) c.hidden = [];
    c.hidden = c.hidden.filter((id) => known.indexOf(id) >= 0);
    if (!c.sizes || typeof c.sizes !== "object") c.sizes = {};
    if (!c.targets || typeof c.targets !== "object") c.targets = {};
    const t = c.targets;
    t.water = clampNum(t.water, 250, WELL_LIMITS.water, 2000);
    t.protein = clampNum(t.protein, 10, WELL_LIMITS.protein, 90);
    t.fibre = clampNum(t.fibre, 0, 200, 0);
    t.calcium = clampNum(t.calcium, 0, 6000, 0);
    t.calories = clampNum(t.calories, 0, 20000, 2000);
    t.sleep = clampNum(t.sleep, 240, WELL_LIMITS.sleep, 480);
    t.move = clampNum(t.move, 5, WELL_LIMITS.move, 30);
    t.runKm = clampNum(t.runKm, 0.1, 200, 3);
    c.glass = clampNum(c.glass, 50, 1500, 250);
    c.bottle = clampNum(c.bottle, 100, 2500, 500);
    if (!Array.isArray(c.basics)) c.basics = [];
    if (!Array.isArray(c.custom)) c.custom = [];
    c.custom = c.custom.filter((d) => d && typeof d.id === "string" && CARE_CUSTOM_TYPES[d.type]);
    c.custom.forEach((d) => { if (c.order.indexOf("c:" + d.id) < 0) c.order.push("c:" + d.id); });
    if (!c.share || typeof c.share !== "object") c.share = {};
    CARE_SHARE_KEYS.forEach((k) => { c.share[k] = !!c.share[k]; });
    if (!c.basics.length) c.basics = base.config.basics.map((b) => Object.assign({}, b));
    c.basics.forEach((b) => {
      if (!b.id) b.id = uid("b");
      if (typeof b.label !== "string" || !b.label) b.label = "Check-in";
      if (!b.icon) b.icon = "i-sparkles";
      if (!Array.isArray(b.schedule)) b.schedule = null;
      b.hidden = !!b.hidden;
      if (LINK_LABELS[b.link] === undefined) b.link = null;
    });
    return w;
  }

  function clampNum(v, min, max, dflt) {
    const n = Number(v);
    if (!Number.isFinite(n)) return dflt;
    return Math.min(max, Math.max(min, n));
  }
  function uid(prefix) { return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function careCfg(w) { return w.config; }
  function validLogs(arr) {
    const seen = new Set();
    return (Array.isArray(arr) ? arr : []).filter((entry) => {
      if (!entry || typeof entry.id !== "string" || !entry.id || seen.has(entry.id)) return false;
      seen.add(entry.id);
      return true;
    });
  }
  // Sleep helpers shared by the dashboard dial, the sleep page and save migration.
  function dateDayNumber(key) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(key || ""));
    if (!m) return NaN;
    return Math.floor(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / 86400000);
  }
  function sleepAbsInterval(entry) {
    const end = dateDayNumber(entry.date) * 1440 + entry.wake;
    const span = sleepInterval(entry.bed, entry.wake);
    return { start: end - span, end };
  }
  function napAbsInterval(entry) {
    const day = dateDayNumber(entry.date);
    return { start: day * 1440 + entry.start, end: day * 1440 + entry.end };
  }
  function normalizeSleepLogs(list) {
    const byDate = new Map();
    const seenIds = new Set();
    (Array.isArray(list) ? list : []).forEach((raw) => {
      if (!raw || typeof raw !== "object" || typeof raw.id !== "string" || !raw.id || seenIds.has(raw.id)) return;
      if (!validPlanDate(raw.date)) return;
      const bed = Math.round(Number(raw.bed)), wake = Math.round(Number(raw.wake));
      if (!Number.isFinite(bed) || !Number.isFinite(wake) || bed < 0 || bed > 1439 || wake < 0 || wake > 1439) return;
      const span = sleepInterval(bed, wake);
      if (span <= 0) return;
      const awake = Math.min(span, Math.round(clampNum(raw.awake, 0, 240, 0)));
      const actual = span - awake;
      if (actual <= 0 || actual > WELL_LIMITS.sleep) return;
      seenIds.add(raw.id);
      byDate.set(raw.date, {
        id: raw.id.slice(0, 60), kind: "sleep", date: raw.date, bed, wake, awake, actual,
        quality: Math.round(clampNum(raw.quality, 0, 5, 0)),
        notes: typeof raw.notes === "string" ? raw.notes.slice(0, 140) : "",
        at: typeof raw.at === "string" && /^\d{2}:\d{2}$/.test(raw.at) ? raw.at : "12:00"
      });
    });
    return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
  }
  function normalizeNaps(list, sleepEntries) {
    const seenIds = new Set();
    const candidates = [];
    (Array.isArray(list) ? list : []).forEach((raw) => {
      if (!raw || typeof raw !== "object" || typeof raw.id !== "string" || !raw.id || seenIds.has(raw.id)) return;
      if (!validPlanDate(raw.date)) return;
      const start = Math.round(Number(raw.start)), end = Math.round(Number(raw.end));
      if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || end > 1439 || end <= start) return;
      if (end - start > WELL_LIMITS.nap) return;
      seenIds.add(raw.id);
      candidates.push({
        id: raw.id.slice(0, 60), kind: "nap", date: raw.date, start, end, minutes: end - start,
        at: typeof raw.at === "string" && /^\d{2}:\d{2}$/.test(raw.at) ? raw.at : "12:00"
      });
    });
    candidates.sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start);
    const nights = (Array.isArray(sleepEntries) ? sleepEntries : []).map(sleepAbsInterval);
    const kept = [];
    candidates.forEach((nap) => {
      const interval = napAbsInterval(nap);
      if (nights.some((n) => interval.start < n.end && interval.end > n.start)) return;
      if (kept.some((k) => { const other = napAbsInterval(k); return interval.start < other.end && interval.end > other.start; })) return;
      kept.push(nap);
    });
    return kept;
  }

  // Migrate extra care data from an older save (used by sanitizeWellness at load).
  function sanitizeWellLogs(out, src) {
    if (!src || typeof src !== "object") return out;
    ensureCare(out);
    ensureCare(src);
    Object.keys(out.logs).forEach((k) => { out.logs[k] = validLogs(src.logs?.[k]).map((e) => JSON.parse(JSON.stringify(e))); });
    // Preserve historical weight entries and their context.
    const seenW = new Set();
    out.logs.weight = (Array.isArray(src.logs && src.logs.weight) ? src.logs.weight : []).filter((e) => {
      if (!e || typeof e !== "object" || typeof e.id !== "string" || !e.id.trim() || seenW.has(e.id)) return false;
      const kg = Number(e.kg);
      if (!Number.isFinite(kg) || kg < WEIGHT_MIN || kg > WEIGHT_MAX) return false;
      seenW.add(e.id);
      return true;
    }).map((e) => ({
      id: e.id.slice(0, 60),
      kind: "weight",
      kg: Number(e.kg),
      clothing: typeof e.clothing === "string" ? e.clothing.slice(0, 60) : "",
      note: typeof e.note === "string" ? e.note.slice(0, 500) : "",
      at: typeof e.at === "string" && /^\d{2}:\d{2}$/.test(e.at) ? e.at : "12:00",
      date: validPlanDate(e.date) ? e.date : LEGACY_DAY
    }));
    const legacyNaps = out.logs.sleep.filter((entry) => entry.nap).map((entry) => ({
      ...entry, start: entry.bed, end: entry.wake
    }));
    out.logs.sleep = normalizeSleepLogs(out.logs.sleep.filter((entry) => !entry.nap));
    out.logs.naps = normalizeNaps([...out.logs.naps, ...legacyNaps], out.logs.sleep);
    out.nutrients = { fibre: clampNum(src.nutrients && src.nutrients.fibre, 0, 200, 0), calcium: clampNum(src.nutrients && src.nutrients.calcium, 0, 6000, 0), calories: clampNum(src.nutrients && src.nutrients.calories, 0, 20000, 0) };
    out.sleepSheet = Object.assign({}, out.sleepSheet, {
      bed: clampNum(src.sleepSheet.bed, 0, 1439, 1380),
      wake: clampNum(src.sleepSheet.wake, 0, 1439, 420),
      awake: clampNum(src.sleepSheet.awake, 0, 240, 0),
      quality: clampNum(src.sleepSheet.quality, 0, 5, 0),
      notes: typeof src.sleepSheet.notes === "string" ? src.sleepSheet.notes.slice(0, 140) : "",
      date: validPlanDate(src.sleepSheet.date) ? src.sleepSheet.date : planDateKey()
    });
    // Nutrition starts on Calories; older saves without a view migrate to it.
    out.nutritionView = ["protein", "fibre", "calcium", "calories"].indexOf(src.nutritionView) >= 0 ? src.nutritionView : "calories";
    out.proteinMetric = out.nutritionView;
    out.checkedBasics = { date: validPlanDate(src.checkedBasics?.date) ? src.checkedBasics.date : LEGACY_DAY, ids: Object.assign({}, src.checkedBasics?.ids) };
    out.day = validPlanDate(src.day) ? src.day : null;
    for (const history of ["basicsHistory", "customHistory"]) {
      out[history] = Object.fromEntries(Object.entries(src[history] || {}).filter(([date, values]) =>
        validPlanDate(date) && values && typeof values === "object" && !Array.isArray(values)));
    }
    if (src.legacyTotals && typeof src.legacyTotals === "object") out.legacyTotals = src.legacyTotals;
    out.customValues = Object.assign({}, src.customValues);
    out.checkinDraft = src.checkinDraft && typeof src.checkinDraft === "object" ? { stress: clampNum(src.checkinDraft.stress, 1, 5, 3), comfort: clampNum(src.checkinDraft.comfort, 1, 5, 3) } : null;
    // config: deep-copy through JSON, then let ensureCare validate it
    out.config = src.config && typeof src.config === "object" ? JSON.parse(JSON.stringify(src.config)) : {};
    ensureCare(out);
    return out;
  }

  function rollDaily(save, today = planDateKey()) {
    for (const profile of ["poppy", "tany"]) {
      const w = save.wellness[profile];
      if (w.day !== today) {
        if (w.day) {
          const dailyValues = Object.fromEntries(w.config.custom.filter((item) => item.target > 0)
            .filter((item) => Number(w.customValues[item.id]) > 0)
            .map((item) => [item.id, w.customValues[item.id]]));
          if (Object.keys(dailyValues).length) {
            w.customHistory ||= {};
            w.customHistory[w.day] = dailyValues;
            Object.keys(dailyValues).forEach((id) => { w.customValues[id] = 0; });
          }
        }
        const total = (kind, field) => w.logs[kind].reduce((sum, entry) => sum + (entry.date === today ? Math.max(0, Number(entry[field]) || 0) : 0), 0);
        if (!w.day && (w.water || w.protein || w.sleep || w.nutrients.fibre || w.nutrients.calcium || w.nutrients.calories)) {
          w.legacyTotals ||= { water: w.water, protein: w.protein, sleep: w.sleep, ...w.nutrients };
        }
        w.water = Math.min(WELL_LIMITS.water, total("water", "ml"));
        w.protein = Math.min(WELL_LIMITS.protein, total("protein", "amount"));
        w.nutrients = { fibre: total("fibre", "amount"), calcium: total("calcium", "amount"), calories: Math.min(20000, total("calories", "amount")) };
        const sleep = w.logs.sleep.filter((entry) => entry.date === today && !entry.nap).at(-1);
        w.sleep = Number(sleep?.actual) || 0;
        w.mood = Number(w.logs.mood.filter((entry) => entry.date === today).at(-1)?.mood) || 0;
        if (w.sleepSheet.date !== today) w.sleepSheet = sleepDefaults(today, save, profile);
        w.checkinDraft = null;
        w.day = today;
      }
      if (w.checkedBasics.date !== today) {
        if (Object.values(w.checkedBasics.ids).some(Boolean)) {
          w.basicsHistory ||= {};
          w.basicsHistory[w.checkedBasics.date] = { ...w.checkedBasics.ids };
        }
        w.checkedBasics = { date: today, ids: { ...w.basicsHistory?.[today] } };
      }
      if (save.anchorDate !== today) {
        const prior = save.checks.rituals[profile];
        if (Object.values(prior).some(Boolean)) save.anchorDays[profile][save.anchorDate] = { ...prior };
        save.checks.rituals[profile] = { ...save.anchorDays[profile][today] };
      }
    }
    save.anchorDate = today;
  }

  let renderedDay, lastHomeMinute;
  function updateClock() {
    const now = new Date();
    const today = planDateKey(now);
    const minute = Math.floor(now.getTime() / 60000);
    if (minute !== lastHomeMinute) { lastHomeMinute = minute; littleHome?.render(); }
    const previous = renderedDay;
    renderedDay = today;
    if (previous !== today) {
      $("#topbarDate").dateTime = today;
      $("#topbarWeekday").textContent = now.toLocaleDateString("en-GB", { weekday: "long" });
      $("#topbarMonth").textContent = now.toLocaleDateString("en-GB", { day: "numeric", month: "long" });
    }
    const hour = now.getHours();
    const hero = $("#heroTitle");
    if (hero.firstChild?.nodeType === Node.TEXT_NODE) hero.firstChild.textContent = (hour < 12 ? "Good morning, " : hour < 18 ? "Good afternoon, " : "Good evening, ");
    if (previous && previous !== today) {
      rollDaily(state, today);
      resetSleepDraft(true);
      $("#periodDate").value = today;
      const napDateEl = $("#sleepNapDate");
      if (napDateEl) napDateEl.value = today;
      const movementDate = $("#movementDate");
      movementDate.max = today;
      if (movementDate.value === previous && $("#movementCancelEdit").hidden) movementDate.value = today;
      for (const id of ["bpDate", "bpMeasureDate", "bpPhotoDate"]) {
        const input = document.getElementById(id);
        input.max = today;
        if (input.value === previous && (id === "bpPhotoDate" || (id === "bpDate" ? $("#bpCancel") : $("#bpMeasureCancel")).hidden)) input.value = today;
      }
      if (state.plannerDate === previous) state.plannerDate = today;
      if (state.finance.month === previous.slice(0, 7)) state.finance.month = null;
      persist();
      renderAll(false);
      planner?.render();
      planner?.checkReminders();
    }
  }

  /* ---------- small helpers ---------- */
  const fmtMins = (n) => fmtInt(n);
  const pad2 = (n) => (n < 10 ? "0" : "") + n;
  const minsToTime = (m) => { const t = ((Math.round(m) % 1440) + 1440) % 1440; return pad2(Math.floor(t / 60)) + ":" + pad2(t % 60); };
  const timeToMins = (v) => { const m = /^(\d{1,2}):(\d{2})/.exec(String(v || "")); return m ? (Math.min(23, Number(m[1])) * 60 + Math.min(59, Number(m[2]))) : null; };
  const fmtClock = (m) => { const t = ((m % 1440) + 1440) % 1440; const h = Math.floor(t / 60), mm = t % 60; const h12 = ((h + 11) % 12) + 1; return h12 + ":" + pad2(mm) + (h < 12 ? " am" : " pm"); };
  const nowHM = () => { const d = new Date(); return pad2(d.getHours()) + ":" + pad2(d.getMinutes()); };
  const niceDate = (key) => { const d = new Date(String(key) + "T12:00:00"); return isNaN(d) ? String(key) : d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }); };
  const signed = (n) => (n > 0 ? "+" : "") + n;
  function sleepInterval(bed, wake) { const d = ((wake - bed) % 1440 + 1440) % 1440; return d; }
  function careLabel(id, w) {
    const cat = CARE_CATALOG.find((c) => c.id === id);
    if (cat) return cat.label;
    const def = w && careCfg(w).custom.find((d) => "c:" + d.id === id);
    return def ? def.title : id;
  }
  function todayBasics(w) {
    const list = careCfg(w).basics;
    return list.filter((b) => !b.hidden && (!Array.isArray(b.schedule) || b.schedule.indexOf((new Date().getDay() + 6) % 7) >= 0));
  }
  function linkedBasicDone(w, b, cfg) {
    if (b.link === "water") return w.water >= cfg.targets.water;
    if (b.link === "move") return runDistance(w) >= cfg.targets.runKm;
    if (b.link === "sleep") return w.sleep >= cfg.targets.sleep;
    return false;
  }
  function basicDone(w, b) {
    const cfg = careCfg(w);
    if (b.link) return linkedBasicDone(w, b, cfg);
    return !!(w.checkedBasics && w.checkedBasics.ids && w.checkedBasics.ids[b.id]);
  }

  // Water starts at y=186 (just below the glass) and rises to y=26 when full.
  function waterY(pct) {
    const p = Math.max(0, Math.min(1, pct));
    return 186 - p * (186 - 26);
  }

  /* ---------- unified render ---------- */
  function renderWellness() {
    if (!$("#wellness")) return;
    const w = wellState();
    const p = persona();
    const setText = (sel, text) => { const el = $(sel); if (el) el.textContent = text; };
    setText("#wellnessEyebrow", p.name + "’s body & being");
    setText("#moodTitle", "How are you, " + p.name + "?");
    renderCustomTrackers(w);
    applyCareLayout(w, false);
    renderWater(w);
    renderProtein(w);
    renderSleep(w);
    renderSleepPage(w);
    renderMood(w);
    renderMove(w);
    renderBasics(w);
    renderCheckin(w);
    window.carePolish?.render(w);
    bodyProgress?.render();
    renderShared(w);
    if (!$("#careModal").hidden) renderCareModal();
    renderTodayStats();
    renderTodayCare();
  }

  const PERIOD_FLOWS = ["Light", "Medium", "Heavy", "Spotting"];

  function selectPeriodDate(date) {
    const input = $("#periodDate");
    input.value = date;
    const entry = state.period.find((item) => item.date === date);
    $("#periodFlow").value = entry?.flow || "Light";
    $("#periodNote").value = entry?.note || "";
    $("#periodSave").textContent = entry ? "Save changes" : "Log day";
    $("#periodRemove").hidden = !entry;
    $$("#periodWeek button").forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.periodDate === date)));
  }

  function renderPeriodTracker() {
    const card = $("#periodCard");
    card.hidden = state.view !== "poppy";
    if (card.hidden) {
      card.open = false;
      $("#periodForm").reset();
      $("#periodWeek").replaceChildren();
      $("#periodHistory").replaceChildren();
      return;
    }
    const today = planDateKey();
    const selected = $("#periodDate").value || today;
    const entries = state.period.slice().sort((a, b) => b.date.localeCompare(a.date));
    const byDate = new Map(entries.map((entry) => [entry.date, entry]));
    $("#periodDate").max = today;
    $("#periodStatus").textContent = byDate.has(today) ? "Logged today" : entries.length ? "Last logged " + niceDate(entries[0].date) : "No days logged";
    $("#periodWeek").innerHTML = Array.from({ length: 7 }, (_, i) => {
      const date = shiftPlanDate(today, i - 6);
      const day = new Date(date + "T12:00:00");
      const flow = byDate.get(date)?.flow;
      const label = niceDate(date) + (flow ? " · " + flow : " · No entry");
      return `<button type="button" data-period-date="${date}" class="${flow ? "is-logged" : ""}" aria-label="${esc(label)}"${date === today ? ' aria-current="date"' : ''} title="${esc(label)}"><small>${day.toLocaleDateString("en", { weekday: "short" })}</small><strong>${day.getDate()}</strong><span aria-hidden="true"></span></button>`;
    }).join("");
    $("#periodCount").textContent = entries.length + (entries.length === 1 ? " entry" : " entries");
    $("#periodHistory").innerHTML = entries.length ? entries.map((entry) => `<li class="period-history-row"><span><strong>${esc(niceDate(entry.date))}</strong> · ${esc(entry.flow)}${entry.note ? `<small>${esc(entry.note)}</small>` : ""}</span><button class="btn btn-secondary btn-small" data-period-date="${entry.date}" aria-label="Edit entry for ${esc(niceDate(entry.date))}" type="button">Edit</button></li>`).join("") : "<li>No entries yet.</li>";
    selectPeriodDate(selected);
  }

  const CARE_ORDER_DEFAULT = CARE_DEFAULT_ORDER.slice();
  function applyCareLayout(w, flip, draggedCard) {
    const grid = $("#wellnessGrid");
    if (!grid) return;
    const cfg = careCfg(w);
    const cards = {};
    $$(".well-card[data-well]", grid).forEach((c) => { cards[c.dataset.well] = c; });
    const customIds = cfg.custom.map((d) => "c:" + d.id);
    const ids = cfg.order.filter((id) => cards[id]);
    grid.classList.toggle("care-grid-default", !customIds.length && !cfg.hidden.length &&
      ids.every((id, index) => id === CARE_DEFAULT_ORDER[index] && (cfg.sizes[id] || CARE_DEFAULT_SIZES[id] || "normal") === (CARE_DEFAULT_SIZES[id] || "normal")));
    if (grid.closest("#todayCareMirror")) {
      const moodIndex = ids.indexOf("mood");
      const weightIndex = ids.indexOf("weight");
      if (moodIndex >= 0 && weightIndex >= 0) {
        ids[moodIndex] = "weight";
        ids[weightIndex] = "mood";
      }
    }
    // remove custom cards whose definition was deleted
    Object.keys(cards).forEach((id) => { if (id.indexOf("c:") === 0 && customIds.indexOf(id) < 0) cards[id].remove(); });
    const otherRects = flip ? {} : null;
    if (flip) ids.forEach((id) => { if (cards[id] !== draggedCard && !cards[id].hidden) otherRects[id] = cards[id].getBoundingClientRect(); });
    ids.forEach((id, idx) => {
      const card = cards[id];
      const hidden = cfg.hidden.indexOf(id) >= 0;
      card.hidden = hidden;
      card.dataset.size = cfg.sizes[id] || CARE_DEFAULT_SIZES[id] || "normal";
      const size = card.dataset.size;
      const left = card.querySelector("[data-care-left]");
      const right = card.querySelector("[data-care-right]");
      if (left) { left.disabled = cfg.order.indexOf(id) === 0; }
      if (right) { const vis = ids.filter((x) => cfg.hidden.indexOf(x) < 0); right.disabled = vis.indexOf(id) === vis.length - 1; }
      const label = careLabel(id, w);
      const grip = card.querySelector("[data-care-drag]");
      if (grip) grip.setAttribute("aria-label", "Drag " + label + " to rearrange. Use arrow keys to move it.");
      card.setAttribute("data-size-label", size);
      // Only move a card when its position actually changes, so typing or dragging inside it keeps focus.
      const ref = grid.children[idx] || null;
      if (ref !== card) grid.insertBefore(card, ref);
    });
    const cycle = $("#periodCard");
    if (cycle?.parentElement === grid) grid.appendChild(cycle);
    if (flip) {
      ids.forEach((id) => {
        const card = cards[id];
        if (card === draggedCard || card.hidden || !otherRects[id]) return;
        const now = card.getBoundingClientRect();
        const dx = otherRects[id].left - now.left, dy = otherRects[id].top - now.top;
        if ((Math.abs(dx) > 1 || Math.abs(dy) > 1) && card.animate && !prefersReduced()) {
          card.animate([{ transform: "translate(" + dx + "px," + dy + "px)" }, { transform: "translate(0,0)" }], { duration: 260, easing: "cubic-bezier(.2,.8,.2,1)" });
        }
      });
    }
  }

  /* ---------- Water ---------- */
  function setWaterLiquid(w, sloshDeg) {
    const liquid = $("#waterLiquid");
    if (!liquid) return;
    const target = careCfg(w).targets.water;
    const pct = target > 0 ? Math.min(1, w.water / target) : 0;
    const y = waterY(pct);
    liquid.style.transform = "translateY(" + y.toFixed(2) + "px)" + (sloshDeg ? " rotate(" + sloshDeg.toFixed(2) + "deg)" : "");
  }
  function waterChipIcon(kind) {
    const wrap = (inner) => '<svg viewBox="0 0 32 34" aria-hidden="true" focusable="false">' + inner + '</svg>';
    const shadow = '<ellipse class="wc-shadow" cx="16" cy="30.6" rx="8.8" ry="1.8"/>';
    const bubble = (cx, cy, r) => '<circle class="wc-bubble" cx="' + cx + '" cy="' + cy + '" r="' + r + '"/>';
    if (kind === "sip") {
      return wrap(shadow
        + '<path class="wc-glass" d="M9.4 6h13.2l-1.8 20.4c-.16 1.65-1.25 2.5-2.9 2.5h-3.8c-1.65 0-2.74-.85-2.9-2.5z"/>'
        + '<path class="wc-water" d="M10.6 14.8h10.8l-1.2 11.4c-.1 1.1-.85 1.75-1.95 1.75h-3.4c-1.1 0-1.85-.65-1.95-1.75z"/>'
        + '<ellipse class="wc-surface" cx="16" cy="14.8" rx="5.4" ry="1.15"/>'
        + '<path class="wc-shine" d="M12.2 9.2 11.5 19"/>'
        + bubble(14, 21.2, .9) + bubble(18.4, 18.4, .65));
    }
    if (kind === "glass") {
      return wrap(shadow
        + '<path class="wc-glass" d="M8.4 5.4h15.2l-2 21.2c-.16 1.6-1.25 2.45-2.85 2.45h-5.5c-1.6 0-2.69-.85-2.85-2.45z"/>'
        + '<path class="wc-water" d="M9.7 13.2h12.6l-1.5 13c-.1 1.05-.86 1.65-1.9 1.65h-5.8c-1.04 0-1.8-.6-1.9-1.65z"/>'
        + '<ellipse class="wc-surface" cx="16" cy="13.2" rx="6.3" ry="1.3"/>'
        + '<path class="wc-shine" d="M11.3 8.8 10.4 21"/>'
        + bubble(13.4, 22.6, 1) + bubble(18.6, 18.9, .7) + bubble(15.5, 25.7, .6));
    }
    return wrap(shadow
      + '<rect class="wc-cap" x="12.6" y="2.4" width="6.8" height="3.8" rx="1.3"/>'
      + '<path class="wc-glass" d="M12.8 6.2h6.4c.55 1.5 2 2.15 2.7 3.75.42.96.64 1.93.64 3v12.1c0 1.95-1.4 3.2-3.35 3.2h-6.38c-1.95 0-3.35-1.25-3.35-3.2v-12.1c0-1.07.22-2.04.64-3 .7-1.6 2.15-2.25 2.7-3.75z"/>'
      + '<path class="wc-water" d="M10.3 15.2h11.4v9.9c0 1.25-.95 2.05-2.2 2.05h-7c-1.25 0-2.2-.8-2.2-2.05z"/>'
      + '<ellipse class="wc-surface" cx="16" cy="15.2" rx="5.7" ry="1.2"/>'
      + '<rect class="wc-label" x="11.2" y="16.4" width="9.6" height="4.2" rx="1.1"/>'
      + '<path class="wc-shine" d="M12.1 11.2 11.4 21"/>'
      + bubble(14, 24, .9) + bubble(18.6, 21.4, .65));
  }
  function pulseWaterChip(amount) {
    const button = document.querySelector('.well-water .water-chip[data-well-add="' + amount + '"]');
    if (!button || prefersReduced()) return;
    button.classList.remove("is-pouring");
    void button.offsetWidth;
    button.classList.add("is-pouring");
    clearTimeout(button._pourTimer);
    button._pourTimer = setTimeout(() => button.classList.remove("is-pouring"), 720);
  }
  function renderWater(w) {
    const cfg = careCfg(w);
    const wGoal = cfg.targets.water;
    const pctRaw = w.water / wGoal;
    $("#waterLiquid")?.getAnimations?.().filter((animation) => animation.id === "water-fill").forEach((animation) => animation.cancel());
    setWaterLiquid(w, 0);
    const setText = (sel, text) => { const el = $(sel); if (el) el.textContent = text; };
    setText("#waterValue", fmtInt(w.water));
    setText("#waterGoalLabel", "/ " + fmtInt(wGoal) + " ml");
    setText("#waterPct", Math.round(pctRaw * 100) + "%");
    let status;
    if (w.water <= 0) status = "";
    else if (w.water >= wGoal) status = "Goal reached.";
    else status = fmtInt(wGoal - w.water) + " ml to go.";
    setText("#waterStatus", status);
    const entries = w.logs.water.filter((entry) => entry.date === planDateKey());
    setText("#waterFoot", entries.length ? entries.length + (entries.length === 1 ? " entry" : " entries") + " today." : "No entries yet.");
    const reset = $("#waterReset");
    if (reset) reset.hidden = w.water <= 0;
    const undoBtn = $("#waterUndo");
    if (undoBtn) undoBtn.hidden = !(waterUndoStacks[state.view] || []).length;
    const glassBtn = $("#waterGlass");
    if (glassBtn) {
      glassBtn.dataset.wellAdd = String(cfg.glass);
      glassBtn.setAttribute("title", "Tap for a glass (+" + fmtInt(cfg.glass) + " ml)");
      glassBtn.setAttribute("aria-label", "Add a glass of water, " + fmtInt(cfg.glass) + " millilitres. " + fmtInt(w.water) + " of " + fmtInt(wGoal) + " logged.");
    }
    const quick = $(".well-water .well-quick");
    if (quick) {
      const amts = [];
      const add = (n, label, kind, aria) => { if (amts.every((a) => a.n !== n)) amts.push({ n, label, kind, aria }); };
      add(100, "+100 ml", "sip", "Add 100 millilitres of water, a small sip");
      add(cfg.glass, "Glass +" + fmtInt(cfg.glass), "glass", "Add a glass of water, " + fmtInt(cfg.glass) + " millilitres");
      add(cfg.bottle, "Bottle +" + fmtInt(cfg.bottle), "bottle", "Add a bottle of water, " + fmtInt(cfg.bottle) + " millilitres");
      add(500, "+500 ml", "bottle", "Add 500 millilitres of water");
      quick.innerHTML = amts.map((a) => '<button class="chip-btn water-chip water-chip--' + a.kind + '" type="button" data-well-add="' + a.n + '" aria-label="' + esc(a.aria) + '" title="' + esc(a.aria) + '">'
        + '<span class="water-chip-splash" aria-hidden="true"><i></i><i></i><i></i></span>'
        + '<span class="water-chip-art" aria-hidden="true">' + waterChipIcon(a.kind) + '</span>'
        + '<span class="water-chip-text">' + esc(a.label) + '</span>'
        + '</button>').join("");
    }
    renderLog("#waterLog", "#waterLogCount", w.logs.water, (e) => (validPlanDate(e.date) ? esc(niceDate(e.date)) + " · " : "") + esc(e.at || "") + (e.src === "tap" ? " · tap" : ""), "ml");
  }

  function renderLog(listSel, countSel, entries, labelFn, unit) {
    const count = $(countSel);
    if (count) count.textContent = entries.length + (entries.length === 1 ? " entry" : " entries");
    const ul = $(listSel);
    if (!ul) return;
    if (!entries.length) { ul.innerHTML = '<li class="well-log-empty">No entries yet.</li>'; return; }
    ul.innerHTML = entries.slice().reverse().map((e) => {
      const body = e.html ? e.html : (labelFn ? labelFn(e) : "");
      return '<li class="well-log-item"><span class="well-log-text">' + body + '</span><button class="well-log-del" type="button" data-log-del="' + esc(e.kind + ":" + e.id) + '" aria-label="Delete ' + esc(e.kind) + ' entry" title="Delete entry"><svg class="ico" aria-hidden="true"><use href="#i-x"></use></svg></button></li>';
    }).join("");
  }

  function animateWaterPour(previousLevel) {
    const liquid = $("#waterLiquid");
    const stream = $("#waterPour");
    if (!liquid || !stream || !liquid.animate || prefersReduced()) return;
    liquid.getAnimations().filter((animation) => animation.id === "water-fill").forEach((animation) => animation.cancel());
    stream.getAnimations().forEach((animation) => animation.cancel());
    stream.animate([{ opacity: 0, strokeDashoffset: 55 }, { opacity: .88, strokeDashoffset: 0, offset: .3 }, { opacity: 0, strokeDashoffset: -55 }],
      { duration: 510, easing: "ease-in-out" });
    const end = liquid.style.transform;
    const fill = liquid.animate([
      { transform: "translateY(" + previousLevel + "px)" },
      { transform: end + " rotate(3deg)", offset: .58 },
      { transform: end + " rotate(-1.5deg)", offset: .82 },
      { transform: end }
    ], { duration: 720, easing: "cubic-bezier(.2,.65,.35,1)" });
    fill.id = "water-fill";
  }
  function logWater(amount, originEl, opts) {
    const w = wellState();
    const cfg = careCfg(w);
    const amt = Math.round(Number(amount) || 0);
    if (!amt) return;
    const fromWaterChip = !!(originEl && originEl.classList && originEl.classList.contains("water-chip"));
    const prev = w.water;
    const next = Math.min(WELL_LIMITS.water, Math.max(0, prev + amt));
    if (next === prev) { toast("That’s plenty of water logged for today."); return; }
    const added = next - prev;
    const snap = snapshotState();
    w.water = next;
    w.logs.water.push({ id: uid("w"), kind: "water", ml: added, at: (opts && opts.at) || nowHM(), date: planDateKey(), src: (opts && opts.src) || "chip" });
    const undo = pushWaterUndo(undoSnapshot(snap));
    persist();
    renderWellness();
    animateWaterPour(waterY(prev / cfg.targets.water));
    if (fromWaterChip) pulseWaterChip(amt);
    if (prev < cfg.targets.water && next >= cfg.targets.water) { burst(originEl || $("#waterGlass"), true); toast("Water goal reached: " + fmtInt(cfg.targets.water) + " ml.", undo); }
    else toast("Added " + fmtInt(added) + " ml of water.", undo);
  }
  function deleteWaterLog(id) {
    const w = wellState();
    const i = w.logs.water.findIndex((e) => e.id === id);
    if (i < 0) return;
    const snap = snapshotState();
    const [e] = w.logs.water.splice(i, 1);
    if (e.date === planDateKey()) w.water = Math.max(0, w.water - (Number(e.ml) || 0));
    const undo = pushWaterUndo(undoSnapshot(snap));
    persist();
    renderWellness();
    toast("Removed " + fmtInt(e.ml) + " ml from today’s water.", undo);
  }

  /* ---------- pointer tilt + sloshing for the glass ---------- */
  let waterTiltRaf = 0;
  function onGlassPointerMove(e) {
    if (prefersReduced() || e.pointerType !== "mouse") return;
    const glass = $("#waterGlass");
    if (!glass) return;
    const r = glass.getBoundingClientRect();
    const relX = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1));
    const relY = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height) * 2 - 1));
    const wrap = $("#waterTilt");
    if (wrap) wrap.style.setProperty("--tilt", (relX * 5.5).toFixed(2) + "deg");
    const w = wellState();
    const pct = careCfg(w).targets.water > 0 ? Math.min(1, w.water / careCfg(w).targets.water) : 0;
    const y = waterY(pct);
    const liquid = $("#waterLiquid");
    if (liquid) {
      liquid.style.transitionDuration = "110ms";
      liquid.style.transform = "translateY(" + y.toFixed(2) + "px) rotate(" + (-relX * 4.2).toFixed(2) + "deg)";
    }
    glass.style.setProperty("--ripple-x", (30 + relX * 22).toFixed(1) + "%");
    glass.style.setProperty("--sheen-x", (relX * 8).toFixed(1) + "px");
    glass.style.setProperty("--sheen-y", (relY * 5).toFixed(1) + "px");
    glass.classList.add("is-touching");
    clearTimeout(waterTiltRaf);
    waterTiltRaf = setTimeout(() => { glass.classList.remove("is-touching"); }, 420);
  }
  function onGlassPointerLeave() {
    const wrap = $("#waterTilt");
    const glass = $("#waterGlass");
    const liquid = $("#waterLiquid");
    if (wrap) wrap.style.setProperty("--tilt", "0deg");
    if (glass) glass.classList.remove("is-touching");
    if (liquid) { liquid.style.transitionDuration = ""; setWaterLiquid(wellState(), 0); }
  }

  /* ---------- Protein / nutrient body ---------- */
  const NUTRIENTS = {
    protein: { label: "Protein", unit: "g", step: 20 },
    calories: { label: "Calories", unit: "kcal", step: 100 },
    fibre: { label: "Fibre", unit: "g", step: 5 },
    calcium: { label: "Calcium", unit: "mg", step: 100 }
  };
  function proteinMetric(w) {
    const m = w.nutritionView || w.proteinMetric || "calories";
    const cfg = careCfg(w);
    if (m === "fibre" && cfg.targets.fibre <= 0) return cfg.targets.calories > 0 ? "calories" : "protein";
    if (m === "calcium" && cfg.targets.calcium <= 0) return cfg.targets.calories > 0 ? "calories" : "protein";
    if (m === "calories" && cfg.targets.calories <= 0) return "protein";
    return NUTRIENTS[m] ? m : "calories";
  }
  function nutrientStats(w, metric) {
    const cfg = careCfg(w);
    if (metric === "protein") return { value: w.protein, target: cfg.targets.protein, unit: "g", label: "Protein" };
    return { value: w.nutrients[metric] || 0, target: cfg.targets[metric] || 0, unit: NUTRIENTS[metric].unit, label: NUTRIENTS[metric].label };
  }
  function ensureProteinParticles() {
    const host = $("#proteinParticles");
    if (!host || host.childElementCount) return;
    const dots = [[22, 10, 3.2, 5.4, 0, -5, .1], [38, 18, 2.2, 6.2, 1.1, 4, .5], [56, 12, 2.8, 5.8, .5, -3, .9], [70, 22, 1.8, 6.8, 1.6, 5, .3], [30, 34, 2.4, 6, .8, -4, .7], [50, 30, 3.4, 5.2, 1.3, 3, .2], [64, 40, 2, 6.6, .2, -5, 1.1], [42, 48, 1.6, 7, 1.9, 4, .6], [26, 56, 2.2, 6.1, .6, -2, .4], [58, 60, 2.6, 5.6, 1.4, 5, .8]];
    host.innerHTML = dots.map((d) => '<i class="particle" style="--x:' + d[0] + '%;--y:' + d[1] + '%;--s:' + d[2] + 'px;--d:' + d[3] + 's;--delay:' + d[4] + 's;--dx:' + d[5] + 'px"></i>').join("");
  }

  function kcalChipIcon(kind) {
    const wrap = (inner) => '<svg viewBox="0 0 32 34" aria-hidden="true" focusable="false">' + inner + '</svg>';
    const shadow = '<ellipse class="kc-shadow" cx="16" cy="30.5" rx="8.6" ry="1.8"/>';
    if (kind === "snack") {
      // A cookie with a bite out of the corner and a couple of stray crumbs.
      return wrap('<defs><mask id="kcalBite" maskUnits="userSpaceOnUse" x="0" y="0" width="32" height="34">'
        + '<circle cx="16" cy="17.4" r="10" fill="#fff"/><circle cx="24.2" cy="9.4" r="4.4" fill="#000"/><circle cx="29" cy="15.2" r="3.2" fill="#000"/></mask></defs>'
        + shadow
        + '<g mask="url(#kcalBite)"><circle class="kc-snack" cx="16" cy="17.4" r="10"/>'
        + '<path class="kc-snack-shine" d="M9.2 15.6a7.2 7.2 0 0 1 4.8-5.1"/></g>'
        + '<circle class="kc-bit" cx="12.3" cy="14.2" r="1.5"/><circle class="kc-bit" cx="17.6" cy="13" r="1.25"/>'
        + '<circle class="kc-bit" cx="14.6" cy="19.6" r="1.6"/><circle class="kc-bit" cx="19.6" cy="18.2" r="1.35"/>'
        + '<circle class="kc-bit" cx="12" cy="23" r="1.15"/><circle class="kc-bit" cx="17.2" cy="23.6" r="1.3"/>'
        + '<circle class="kc-crumb" cx="27.2" cy="22" r="1.2"/><circle class="kc-crumb" cx="24.6" cy="25.6" r=".8"/>');
    }
    // A little serving cloche with steam rising off it.
    return wrap(shadow
      + '<path class="kc-steam" d="M12.2 6.4c-1.1-1.3.9-2.2-.2-3.7"/>'
      + '<path class="kc-steam" d="M19.8 6.2c-1.1-1.3.9-2.2-.2-3.7"/>'
      + '<rect class="kc-base" x="3.6" y="25.4" width="24.8" height="3.3" rx="1.65"/>'
      + '<path class="kc-dome" d="M6.4 25.4a9.6 9.6 0 0 1 19.2 0z"/>'
      + '<circle class="kc-knob" cx="16" cy="13.2" r="1.9"/>'
      + '<path class="kc-shine" d="M9.4 23.2a6.8 6.8 0 0 1 4.4-5.2"/>');
  }
  function pulseKcalChip(amount) {
    const button = document.querySelector('.well-protein .kcal-chip[data-well-add="' + amount + '"]');
    if (!button || prefersReduced()) return;
    button.classList.remove("is-popping");
    void button.offsetWidth;
    button.classList.add("is-popping");
    clearTimeout(button._popTimer);
    button._popTimer = setTimeout(() => button.classList.remove("is-popping"), 720);
  }

  function renderProtein(w) {
    const cfg = careCfg(w);
    const p = persona();
    ensureProteinParticles();
    const metric = proteinMetric(w);
    const st = nutrientStats(w, metric);
    const raw = st.target > 0 ? st.value / st.target : 0;
    const pct = Math.min(1, Math.max(0, raw));
    const card = $(".well-protein");
    if (card) { card.dataset.metric = metric; card.classList.toggle("is-target", st.target > 0 && st.value >= st.target); }
    const art = BODY_ART[state.view];
    $$(".well-protein .body-art").forEach((img) => { if (img.getAttribute("src") !== art) img.setAttribute("src", art); });
    const fig = $("#proteinBody");
    if (fig) {
      fig.style.setProperty("--fill", pct.toFixed(4));
      fig.dataset.fill = (pct * 100).toFixed(2);
      fig.classList.toggle("is-filling", pct > 0);
      fig.setAttribute("aria-label", p.name + "’s body showing " + st.label + " progress: " + fmtInt(st.value) + " of " + fmtInt(st.target) + " " + st.unit + " — " + Math.round(raw * 100) + "% full.");
    }
    const setText = (sel, text) => { const el = $(sel); if (el) el.textContent = text; };
    setText("#proteinEyebrow", p.name + "’s plate");
    setText("#proteinTitle", metric === "calories" ? "Calories" : st.label);
    setText("#proteinValue", fmtInt(st.value));
    setText("#proteinGoalLabel", "/ " + fmtInt(st.target) + " " + st.unit);
    setText("#proteinPct", Math.round(raw * 100) + "%");
    setText("#proteinLogTitle", st.label + " log");
    setText("#proteinUnit", st.unit);
    $$("#proteinMetrics [data-protein-metric]").forEach((btn) => {
      const m = btn.dataset.proteinMetric;
      const configured = m === "protein" || (m === "calories" && cfg.targets.calories > 0) || (m === "fibre" && cfg.targets.fibre > 0) || (m === "calcium" && cfg.targets.calcium > 0);
      btn.hidden = !configured;
      const on = m === metric;
      btn.classList.toggle("is-on", on);
      btn.setAttribute("aria-selected", on ? "true" : "false");
    });
    const chips = {
      protein: [[20, "Snack +20 g", "snack"], [30, "Meal +30 g", "meal"]],
      calories: [[100, "Snack +100 kcal", "snack"], [300, "Meal +300 kcal", "meal"]],
      fibre: [[5, "+5 g", "snack"], [10, "+10 g", "meal"]],
      calcium: [[100, "+100 mg", "snack"], [250, "+250 mg", "meal"]]
    };
    const quick = $("#proteinQuick");
    if (quick) {
      const unitWord = metric === "calories" ? "kilocalories" : st.unit === "g" ? "grams" : "milligrams";
      quick.innerHTML = chips[metric].map((c) => {
        const extra = c[1].indexOf("Snack") === 0 ? "a snack" : c[1].indexOf("Meal") === 0 ? "a meal" : "a quick add";
        const aria = "Add " + fmtInt(c[0]) + " " + unitWord + ", " + extra;
        return '<button class="chip-btn kcal-chip kcal-chip--' + c[2] + '" type="button" data-well-add="' + c[0] + '" aria-label="' + esc(aria) + '" title="' + esc(aria) + '">'
          + '<span class="kcal-chip-burst" aria-hidden="true"><i></i><i></i><i></i></span>'
          + '<span class="kcal-chip-art" aria-hidden="true">' + kcalChipIcon(c[2]) + '</span>'
          + '<span class="kcal-chip-text">' + esc(c[1]) + '</span>'
          + "</button>";
      }).join("");
    }
    const input = $("#proteinInput");
    if (input) { input.placeholder = "Enter " + st.unit; input.max = metric === "calories" ? "2000" : (metric === "calcium" ? "3000" : "300"); input.step = metric === "calcium" ? "50" : (metric === "calories" ? "10" : "1"); }
    let status;
    if (st.value <= 0) status = "";
    else if (st.target > 0 && st.value >= st.target) status = "Target met.";
    else if (st.target > 0) status = fmtInt(st.target - st.value) + " " + st.unit + " to go.";
    else status = fmtInt(st.value) + " " + st.unit + " logged.";
    setText("#proteinStatus", status);
    const entries = (w.logs[metric] || []).map((e) => Object.assign({ unitText: fmtInt(e.amount || 0) + " " + st.unit }, e));
    setText("#proteinFoot", entries.length ? entries.length + (entries.length === 1 ? " entry" : " entries") + " today." : "No entries yet.");
    const reset = $("#proteinReset");
    if (reset) reset.hidden = !(st.value > 0) && !(w.logs[metric] || []).length;
    const undoBtn = $("#proteinUndo");
    if (undoBtn) undoBtn.hidden = !(foodUndoStacks[state.view] || []).length;
    renderLog("#proteinLog", "#proteinLogCount", entries, (e) => st.label + " · " + esc(e.unitText) + (e.meal ? " · " + esc(e.meal) : "") + " · " + esc(e.at || ""), st.unit);
  }
  function logProteinActive(amount, originEl, selectedMetric, meal) {
    const w = wellState();
    const cfg = careCfg(w);
    const metric = selectedMetric || proteinMetric(w);
    const st = nutrientStats(w, metric);
    const amt = Math.round(Number(amount) || 0);
    if (!amt || amt < 0) return;
    const limits = { protein: WELL_LIMITS.protein, fibre: 200, calcium: 6000, calories: 20000 };
    const prev = st.value;
    const next = Math.min(limits[metric], prev + amt);
    if (next === prev) { toast("That’s plenty of " + st.label.toLowerCase() + " logged for today."); return; }
    const added = next - prev;
    const snap = snapshotState();
    if (metric === "protein") w.protein = next; else w.nutrients[metric] = next;
    w.logs[metric].push({ id: uid("n"), kind: metric, amount: added, at: nowHM(), date: planDateKey(), ...(meal ? {meal:cleanText(meal,100)} : {}) });
    persist();
    const undo = pushFoodUndo(undoSnapshot(snap));
    renderWellness();
    if (originEl && originEl.classList && originEl.classList.contains("kcal-chip")) pulseKcalChip(added);
    if (prev < st.target && next >= st.target) { burst(originEl || $("#proteinBody"), true); toast(st.label + " target met — " + fmtInt(st.target) + " " + st.unit + " logged.", undo); }
    else toast(metric === "calories" ? "Added " + fmtInt(added) + " kcal." : "Added " + fmtInt(added) + " " + st.unit + " of " + st.label.toLowerCase() + ".", undo);
  }
  function deleteNutrientLog(metric, id) {
    const w = wellState();
    if (metric === "water") { deleteWaterLog(id); return; }
    const arr = w.logs[metric];
    if (!arr) return;
    const i = arr.findIndex((e) => e.id === id);
    if (i < 0) return;
    const snap = snapshotState();
    const [e] = arr.splice(i, 1);
    if (e.date === planDateKey()) {
      if (metric === "protein") w.protein = Math.max(0, w.protein - (Number(e.amount) || 0)); else w.nutrients[metric] = Math.max(0, w.nutrients[metric] - (Number(e.amount) || 0));
    }
    const undo = pushFoodUndo(undoSnapshot(snap));
    persist();
    renderWellness();
    toast("Removed " + fmtInt(e.amount) + " " + (NUTRIENTS[metric] ? NUTRIENTS[metric].unit : "") + (metric === "calories" ? "." : " of " + (NUTRIENTS[metric] ? NUTRIENTS[metric].label.toLowerCase() : metric) + "."), undo);
  }
  function setProteinMetric(metric) {
    const w = wellState();
    const cfg = careCfg(w);
    if (!NUTRIENTS[metric]) return;
    if ((metric === "fibre" && cfg.targets.fibre <= 0) || (metric === "calcium" && cfg.targets.calcium <= 0) || (metric === "calories" && cfg.targets.calories <= 0)) { toast("Set a daily target first to show this nutrient."); return; }
    w.nutritionView = metric;
    w.proteinMetric = metric;
    persist();
    renderWellness();
  }

  /* ---------- Sleep: interactive dial, autosave, naps and the sleep page ---------- */
  const SLEEP_QUALITY = ["", "Restless", "Light", "Okay", "Good", "Deep"];
  const SLEEP_DEFAULT = { bed: 1380, wake: 420, awake: 0, quality: 0, notes: "" };
  let sleepDirty = false;
  let sleepSaveTimer = null;
  let sleepUndoSnap = null;
  let sleepEntryIssue = "";
  let sleepEditorDate = null;
  let sleepEditorQuality = 0;
  let sleepEditorDirty = false;
  let sleepEditorSnap = null;
  let sleepEditorTimer = null;
  let sleepEditorIssue = "";

  function sleepAtmosphere(bed) {
    const h = Math.floor(bed / 60);
    if (h >= 21 || h < 4) return "night";
    if (h >= 18 || h < 6) return "twilight";
    return "day";
  }
  function sleepDefaults(date = planDateKey(), save = state, profile = save.view) {
    const setup = save.profileSetup?.profile === profile ? save.profileSetup : null;
    const weekday = new Date(date + "T12:00:00").getDay();
    const weekend = weekday === 0 || weekday === 6;
    const preferredBed = timeToMins(setup?.routine.bed?.time);
    const preferredWake = timeToMins((weekend && setup?.weekendWake) || setup?.routine.wake?.time);
    const bed = preferredBed ?? SLEEP_DEFAULT.bed;
    const wake = preferredWake ?? SLEEP_DEFAULT.wake;
    return sleepIssueFor(bed, wake, 0)
      ? { ...SLEEP_DEFAULT, awake: 0, quality: 0, notes: "", date }
      : { bed, wake, awake: 0, quality: 0, notes: "", date };
  }
  function sleepActualFor(bed, wake, awake) {
    const span = sleepInterval(bed, wake);
    const awakeM = Math.min(span, Math.max(0, Math.round(Number(awake) || 0)));
    return { span, awake: awakeM, actual: Math.max(0, span - awakeM) };
  }
  function sleepIssueFor(bed, wake, awake) {
    if (!Number.isFinite(bed) || !Number.isFinite(wake)) return "Enter a bedtime and a wake-up time to autosave.";
    const { span, actual } = sleepActualFor(bed, wake, awake);
    if (span <= 0) return "Choose different bed and wake times.";
    if (actual <= 0) return "With that many awake minutes there’s no sleep left — lower the awake time.";
    if (actual > WELL_LIMITS.sleep) return "Check the bed and wake times. A sleep entry can be up to 16 hours.";
    return "";
  }
  function sleepActual(w) {
    const s = w.sleepSheet;
    return sleepActualFor(s.bed, s.wake, s.awake);
  }
  function resetSleepDraft(clearEditorDate) {
    clearTimeout(sleepSaveTimer); sleepSaveTimer = null;
    sleepDirty = false; sleepUndoSnap = null; sleepEntryIssue = "";
    clearTimeout(sleepEditorTimer); sleepEditorTimer = null;
    sleepEditorDirty = false; sleepEditorSnap = null; sleepEditorIssue = "";
    if (clearEditorDate) sleepEditorDate = null;
  }
  function setSleepStatus(sel, text, state) {
    const el = $(sel);
    if (!el) return;
    el.textContent = text;
    el.dataset.state = state || "idle";
    el.classList.toggle("is-error", state === "error");
    el.classList.toggle("is-pending", state === "pending");
    el.classList.toggle("is-saved", state === "saved");
  }
  function napDurationText(min) {
    const m = Math.max(0, Math.round(Number(min) || 0));
    return m >= 60 ? fmtSleep(m) : m + " min";
  }
  function upsertSleepRecord(w, f) {
    const { awake, actual } = sleepActualFor(f.bed, f.wake, f.awake);
    const today = planDateKey();
    const prior = w.logs.sleep.filter((e) => e.date === f.date).at(-1);
    const entry = {
      id: prior?.id || uid("s"), kind: "sleep", date: f.date, bed: f.bed, wake: f.wake, awake, actual,
      quality: Math.round(clampNum(f.quality, 0, 5, 0)), notes: String(f.notes || "").slice(0, 140), at: nowHM()
    };
    // One night per date: replace any earlier record for that date instead of duplicating it.
    const kept = w.logs.sleep.filter((e) => e.date !== f.date);
    kept.push(entry);
    kept.sort((a, b) => a.date.localeCompare(b.date));
    w.logs.sleep = kept;
    if (f.date === today) {
      w.sleep = actual;
      w.sleepSheet = { bed: f.bed, wake: f.wake, awake, quality: entry.quality, notes: entry.notes, date: today };
    }
    return entry;
  }
  function queueSleepSave(snap, delay) {
    if (snap && !sleepUndoSnap) sleepUndoSnap = snap;
    sleepDirty = true;
    clearTimeout(sleepSaveTimer); sleepSaveTimer = null;
    renderSleep(wellState());
    if (delay > 0) sleepSaveTimer = setTimeout(commitSleepAutosave, delay);
    else commitSleepAutosave();
  }
  function commitSleepAutosave() {
    clearTimeout(sleepSaveTimer); sleepSaveTimer = null;
    const w = wellState();
    const s = w.sleepSheet;
    if (sleepEntryIssue || sleepIssueFor(s.bed, s.wake, s.awake)) { renderSleep(w); return; }
    const snap = sleepUndoSnap || snapshotState();
    sleepUndoSnap = null; sleepDirty = false;
    const today = planDateKey();
    const target = careCfg(w).targets.sleep;
    const wasMet = w.sleep > 0 && w.sleep >= target;
    const entry = upsertSleepRecord(w, { date: today, bed: s.bed, wake: s.wake, awake: s.awake, quality: s.quality, notes: s.notes });
    persist();
    renderWellness();
    const undo = undoSnapshot(snap);
    if (entry.actual >= target) {
      if (!wasMet) burst($("#sleepClock"), true);
      toast("Sleep logged: " + fmtSleep(entry.actual) + " — target met.", undo);
    } else {
      toast("Sleep saved: " + fmtSleep(entry.actual) + " (" + fmtClock(entry.bed) + " → " + fmtClock(entry.wake) + ").", undo);
    }
  }

  function quickLogSleep(originEl) {
    const w = wellState();
    const s = w.sleepSheet;
    const issue = sleepIssueFor(s.bed, s.wake, s.awake);
    if (issue) { toast(issue); return; }
    const snap = snapshotState();
    const target = careCfg(w).targets.sleep;
    const wasMet = w.sleep > 0 && w.sleep >= target;
    const entry = upsertSleepRecord(w, { date: planDateKey(), bed: s.bed, wake: s.wake, awake: s.awake, quality: s.quality, notes: s.notes });
    resetSleepDraft(false);
    persist();
    renderWellness();
    const undo = undoSnapshot(snap);
    if (entry.actual >= target) {
      if (!wasMet) burst(originEl || $("#sleepClock"), true);
      toast("Sleep logged: " + fmtSleep(entry.actual) + " — target met.", undo);
    } else {
      toast("Sleep saved: " + fmtSleep(entry.actual) + " (" + fmtClock(entry.bed) + " → " + fmtClock(entry.wake) + ").", undo);
    }
  }

  function saveQuickSleep(bed, wake, nap) {
    const date = planDateKey();
    if (nap) {
      const { error } = addNap({ date, start: bed, end: wake });
      return error || storageIssue || "Nap saved.";
    }
    const issue = sleepIssueFor(bed, wake, 0);
    if (issue) return issue;
    const snap = snapshotState();
    wellState().sleepSheet = { ...wellState().sleepSheet, date, bed, wake, awake: 0 };
    sleepEntryIssue = "";
    queueSleepSave(snap, 0);
    return storageIssue || "Sleep saved.";
  }

  function buildSleepTicks() {
    const g = $("#sleepTicks");
    if (!g || g.childElementCount) return;
    g.innerHTML = Array.from({ length: 48 }, (_, tick) => {
      const type = tick % 12 === 0 ? "dial-tick-major" : tick % 2 === 0 ? "dial-tick-hour" : "dial-tick-half";
      const end = tick % 12 === 0 ? 18 : tick % 2 === 0 ? 16 : 14.8;
      return '<line class="' + type + '" x1="50" x2="50" y1="13" y2="' + end + '" transform="rotate(' + (tick * 7.5) + ' 50 50)"/>';
    }).join("");
  }
  function placeSleepHandles(w) {
    const s = w.sleepSheet;
    const bedH = $("#sleepBedHandle"), wakeH = $("#sleepWakeHandle");
    if (!bedH || !wakeH) return;
    const bedDeg = (s.bed / 1440) * 360, wakeDeg = (s.wake / 1440) * 360;
    bedH.style.transform = "rotate(" + bedDeg.toFixed(2) + "deg)";
    wakeH.style.transform = "rotate(" + wakeDeg.toFixed(2) + "deg)";
    bedH.setAttribute("aria-valuenow", String(Math.round(s.bed)));
    bedH.setAttribute("aria-valuetext", fmtClock(s.bed));
    wakeH.setAttribute("aria-valuenow", String(Math.round(s.wake)));
    wakeH.setAttribute("aria-valuetext", fmtClock(s.wake));
    const span = sleepInterval(s.bed, s.wake);
    const arc = $("#sleepArc");
    if (arc) {
      const frac = span / 1440;
      arc.style.transform = "rotate(" + (bedDeg - 90).toFixed(2) + "deg)";
      arc.style.strokeDasharray = (frac * SLEEP_ARC_C).toFixed(2) + " " + SLEEP_ARC_C.toFixed(2);
      arc.style.opacity = span > 0 ? "1" : "0";
    }
    const card = $(".well-sleep");
    if (card) card.dataset.sky = sleepAtmosphere(s.bed);
  }
  function todayNaps(w) {
    const today = planDateKey();
    return (w.logs.naps || []).filter((n) => n.date === today).sort((a, b) => a.start - b.start);
  }
  function updateNapMeta(errorEl) {
    const meta = $("#napMeta");
    if (!meta) return;
    const start = timeToMins($("#napStart")?.value), end = timeToMins($("#napEnd")?.value);
    if (start === null || end === null) { meta.textContent = "Choose start and end times."; return; }
    const minutes = end - start;
    if (minutes <= 0) meta.textContent = "End time must be after start time.";
    else if (minutes > WELL_LIMITS.nap) meta.textContent = napDurationText(minutes) + " — a nap can be up to 4 hours.";
    else meta.textContent = napDurationText(minutes);
    if (errorEl) { errorEl.hidden = true; errorEl.textContent = ""; }
  }
  function renderNapPopover(w) {
    const list = $("#napToday");
    if (!list) return;
    const todays = todayNaps(w);
    list.innerHTML = todays.length
      ? '<p class="nap-today-title">Today’s naps</p><ul>' + todays.map((n) => '<li class="nap-today-row"><span><b>' + esc(fmtClock(n.start)) + ' → ' + esc(fmtClock(n.end)) + '</b><small>' + esc(napDurationText(n.minutes)) + '</small></span><button type="button" class="nap-del" data-nap-del="' + esc(n.id) + '" aria-label="Remove nap from ' + esc(fmtClock(n.start)) + ' to ' + esc(fmtClock(n.end)) + '"><svg class="ico" aria-hidden="true"><use href="#i-x"></use></svg></button></li>').join("") + '</ul>'
      : '<p class="nap-today-empty">No naps today.</p>';
    const sum = $("#sleepNapSummary");
    if (sum) {
      if (todays.length) {
        const total = todays.reduce((acc, n) => acc + n.minutes, 0);
        sum.hidden = false;
        sum.textContent = todays.length + (todays.length === 1 ? " nap" : " naps") + " · " + napDurationText(total);
      } else { sum.hidden = true; sum.textContent = ""; }
    }
  }
  function renderSleep(w) {
    buildSleepTicks();
    const cfg = careCfg(w);
    const s = w.sleepSheet;
    const target = cfg.targets.sleep;
    const setText = (sel, text) => { const el = $(sel); if (el) el.textContent = text; };
    const { actual, awake, span } = sleepActual(w);
    const issue = sleepEntryIssue || sleepIssueFor(s.bed, s.wake, s.awake);
    placeSleepHandles(w);
    const clock = $("#sleepClock");
    if (clock) clock.setAttribute("aria-label", "Sleep clock: bed at " + fmtClock(s.bed) + ", wake at " + fmtClock(s.wake) + (w.sleep > 0 ? ", " + fmtSleep(w.sleep) + " logged" : "") + ". Choose Bed or Wake, then tap the dial, drag the hand or use the arrow keys.");
    setText("#sleepBedTime", fmtClock(s.bed).padStart(8, "0").toUpperCase());
    setText("#sleepWakeTime", fmtClock(s.wake).padStart(8, "0").toUpperCase());
    const inputBed = $("#sleepBedInput"), inputWake = $("#sleepWakeInput");
    if (inputBed && document.activeElement !== inputBed) inputBed.value = minsToTime(s.bed);
    if (inputWake && document.activeElement !== inputWake) inputWake.value = minsToTime(s.wake);
    setText("#sleepValue", actual > WELL_LIMITS.sleep ? "—" : fmtSleep(actual));
    setText("#sleepGoalSmall", "of " + (target / 60) + " h");
    let hint = fmtClock(s.bed) + " → " + fmtClock(s.wake) + (awake ? " · " + awake + " min awake" : "");
    if (sleepEntryIssue) hint = sleepEntryIssue;
    else if (!span) hint = "Choose different bed and wake times.";
    else if (actual <= 0) hint = "With that many awake minutes there’s no sleep left — lower the awake time.";
    else if (actual > WELL_LIMITS.sleep) hint = "Check the bed and wake times. A sleep entry can be up to 16 hours.";
    setText("#sleepHint", hint);
    const hintEl = $("#sleepHint"); if (hintEl) hintEl.classList.toggle("is-error", !!issue);
    const logged = w.sleep;
    let pctText;
    if (sleepDirty || sleepEntryIssue) pctText = issue ? "—" : Math.round((actual / target) * 100) + "%";
    else pctText = logged > 0 ? Math.round((logged / target) * 100) + "%" : "0%";
    setText("#sleepPct", pctText);
    let foot;
    if (logged <= 0) foot = "No sleep logged yet.";
    else { const left = target - logged; foot = left <= 0 ? "Target met." : fmtSleep(left) + " short of your " + (target / 60) + " h target."; }
    setText("#sleepFoot", foot);
    renderNapPopover(w);
  }
  function setSleepHandle(which, mins, opts) {
    const o = opts || {};
    const w = wellState();
    const s = w.sleepSheet;
    const v = ((Math.round(mins / 5) * 5) % 1440 + 1440) % 1440;
    const current = which === "bed" ? s.bed : s.wake;
    if (current === v) { renderSleep(w); return; }
    if (which === "bed") s.bed = v; else s.wake = v;
    sleepEntryIssue = "";
    if (o.queue) queueSleepSave(o.snap || snapshotState(), o.delay || 0);
    else renderSleep(w);
  }
  function deleteSleepLog(id) {
    const w = wellState();
    const i = w.logs.sleep.findIndex((e) => e.id === id);
    if (i < 0) return;
    const snap = snapshotState();
    const [removed] = w.logs.sleep.splice(i, 1);
    const today = planDateKey();
    w.sleep = w.logs.sleep.filter((entry) => entry.date === today).at(-1)?.actual || 0;
    if (removed.date === today) {
      w.sleepSheet = sleepDefaults(today);
      resetSleepDraft(false);
    }
    persist();
    renderWellness();
    toast("Removed that sleep record.", undoSnapshot(snap));
  }

  function napConflictReason(w, candidate) {
    const interval = napAbsInterval(candidate);
    for (const nap of w.logs.naps || []) {
      if (candidate.id && nap.id === candidate.id) continue;
      if (nap.date === candidate.date && nap.start === candidate.start && nap.end === candidate.end) return "That nap is already logged.";
      const other = napAbsInterval(nap);
      if (interval.start < other.end && interval.end > other.start) return "That nap overlaps another nap.";
    }
    for (const sleep of w.logs.sleep || []) {
      const other = sleepAbsInterval(sleep);
      if (interval.start < other.end && interval.end > other.start) return "That nap overlaps your night sleep.";
    }
    return "";
  }
  function addNap(data) {
    const w = wellState();
    if (!validPlanDate(data.date) || data.date > planDateKey()) return { error: "Choose today or a past date for a nap." };
    if (!Number.isInteger(data.start) || !Number.isInteger(data.end)) return { error: "Choose a start and end time for the nap." };
    if (data.end <= data.start) return { error: "A nap has to end after it starts." };
    const minutes = data.end - data.start;
    if (minutes > WELL_LIMITS.nap) return { error: "A nap can be up to 4 hours. Log longer sleep as a night instead." };
    const candidate = { id: "", kind: "nap", date: data.date, start: data.start, end: data.end, minutes };
    const conflict = napConflictReason(w, candidate);
    if (conflict) return { error: conflict };
    const snap = snapshotState();
    const entry = { id: uid("nap"), kind: "nap", date: data.date, start: data.start, end: data.end, minutes, at: nowHM() };
    w.logs.naps.push(entry);
    w.logs.naps.sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start);
    persist();
    renderWellness();
    toast("Nap added: " + fmtClock(entry.start) + " → " + fmtClock(entry.end) + " (" + napDurationText(minutes) + ").", undoSnapshot(snap));
    return { entry, error: "" };
  }
  function deleteNap(id) {
    const w = wellState();
    const i = (w.logs.naps || []).findIndex((n) => n.id === id);
    if (i < 0) return;
    const snap = snapshotState();
    w.logs.naps.splice(i, 1);
    persist();
    renderWellness();
    toast("Nap removed.", undoSnapshot(snap));
  }

  /* ---------- Dedicated sleep page ---------- */
  function sleepEditorFields() {
    const bed = timeToMins($("#sleepPageBed")?.value);
    const wake = timeToMins($("#sleepPageWake")?.value);
    const raw = $("#sleepPageAwake")?.value;
    const awakeRaw = raw === "" || raw === undefined || raw === null ? 0 : Number(raw);
    const awake = Number.isFinite(awakeRaw) ? Math.round(awakeRaw) : 0;
    return { date: sleepEditorDate, bed, wake, awakeRaw, awake, quality: sleepEditorQuality, notes: String($("#sleepPageNotes")?.value || "").slice(0, 140) };
  }
  function sleepEditorIssueFor(f) {
    if (f.bed === null || f.wake === null) return "Choose a bedtime and a wake-up time to autosave.";
    if (!Number.isFinite(f.awakeRaw) || f.awakeRaw < 0) return "Awake minutes need to be 0 or more.";
    if (f.awakeRaw > 240) return "Awake minutes can be up to 240 for one night.";
    if (!validPlanDate(f.date) || f.date > planDateKey()) return "Choose today or a past date for sleep.";
    return sleepIssueFor(f.bed, f.wake, f.awake);
  }
  function setEditorStatus(text, state) { setSleepStatus("#sleepEditorStatus", text, state); }
  function renderSleepEditorPreview() {
    const f = sleepEditorFields();
    const target = careCfg(wellState()).targets.sleep;
    const issue = sleepEditorIssue || sleepEditorIssueFor(f);
    const setText = (sel, text) => { const el = $(sel); if (el) el.textContent = text; };
    let actual = 0;
    if (f.bed !== null && f.wake !== null) actual = sleepActualFor(f.bed, f.wake, f.awake).actual;
    setText("#sleepEditorValue", issue ? "—" : fmtSleep(actual));
    setText("#sleepEditorGoal", "of " + (target / 60) + " h");
    let hint = "";
    if (issue) hint = issue;
    else hint = fmtClock(f.bed) + " → " + fmtClock(f.wake) + (f.awake ? " · " + f.awake + " min awake" : "");
    setText("#sleepEditorHint", hint);
    const hintEl = $("#sleepEditorHint"); if (hintEl) hintEl.classList.toggle("is-error", !!issue);
    $$("[data-sleep-page-quality]").forEach((btn) => {
      const on = Number(btn.dataset.sleepPageQuality) === sleepEditorQuality;
      btn.classList.toggle("is-on", on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
    });
  }
  function loadSleepEditor(date) {
    const today = planDateKey();
    const d = validPlanDate(date) && date <= today ? date : today;
    sleepEditorDate = d;
    const w = wellState();
    const rec = w.logs.sleep.filter((e) => e.date === d).at(-1);
    const f = rec || sleepDefaults(d);
    const set = (id, value) => { const el = $(id); if (el) el.value = value; };
    set("#sleepPageDate", d);
    const dateEl = $("#sleepPageDate"); if (dateEl) dateEl.max = today;
    set("#sleepPageBed", minsToTime(f.bed));
    set("#sleepPageWake", minsToTime(f.wake));
    set("#sleepPageAwake", String(rec ? f.awake : 0));
    set("#sleepPageNotes", rec ? (f.notes || "") : "");
    sleepEditorQuality = rec ? Math.round(clampNum(f.quality, 0, 5, 0)) : 0;
    clearTimeout(sleepEditorTimer); sleepEditorTimer = null;
    sleepEditorDirty = false; sleepEditorSnap = null; sleepEditorIssue = "";
    const del = $("#sleepPageDelete"); if (del) del.hidden = !rec;
    setEditorStatus(rec ? "Saved" : "No night logged yet", rec ? "saved" : "idle");
    renderSleepEditorPreview();
  }
  function queueEditorSave(snap, delay) {
    if (snap && !sleepEditorSnap) sleepEditorSnap = snap;
    sleepEditorDirty = true;
    sleepEditorIssue = "";
    clearTimeout(sleepEditorTimer); sleepEditorTimer = null;
    renderSleepEditorPreview();
    const issue = sleepEditorIssueFor(sleepEditorFields());
    setEditorStatus(issue ? "Not saved" : "Saving…", issue ? "error" : "pending");
    if (issue) return;
    if (delay > 0) sleepEditorTimer = setTimeout(commitEditorAutosave, delay);
    else commitEditorAutosave();
  }
  function commitEditorAutosave() {
    clearTimeout(sleepEditorTimer); sleepEditorTimer = null;
    const f = sleepEditorFields();
    const issue = sleepEditorIssueFor(f);
    if (issue) { renderSleepEditorPreview(); setEditorStatus("Not saved", "error"); return; }
    const snap = sleepEditorSnap || snapshotState();
    sleepEditorSnap = null; sleepEditorDirty = false; sleepEditorIssue = "";
    const date = sleepEditorDate;
    const today = planDateKey();
    const w = wellState();
    const target = careCfg(w).targets.sleep;
    const wasMet = date === today && w.sleep > 0 && w.sleep >= target;
    const entry = upsertSleepRecord(w, { date, bed: f.bed, wake: f.wake, awake: f.awake, quality: f.quality, notes: f.notes });
    persist();
    renderWellness();
    const del = $("#sleepPageDelete");
    if (del) del.hidden = false;
    setEditorStatus("Saved", "saved");
    const undo = undoSnapshot(snap);
    if (date === today && entry.actual >= target) {
      if (!wasMet) burst($("#sleepChart"), true);
      toast("Sleep logged: " + fmtSleep(entry.actual) + " — target met.", undo);
    } else if (date === today) {
      toast("Sleep saved: " + fmtSleep(entry.actual) + " (" + fmtClock(entry.bed) + " → " + fmtClock(entry.wake) + ").", undo);
    } else {
      toast("Sleep updated for " + niceDate(date) + ": " + fmtSleep(entry.actual) + ".", undo);
    }
  }
  function renderSleepPage(w) {
    const page = $("#sleepPage");
    if (!page) return;
    const cfg = careCfg(w);
    const target = cfg.targets.sleep;
    const today = planDateKey();
    const setText = (sel, text) => { const el = $(sel); if (el) el.textContent = text; };
    setText("#sleepPageEyebrow", persona().name + "’s rest");
    setText("#sleepPageGreeting", "Last 7 nights to " + niceDate(today) + ".");
    setText("#sleepPageGoal", (target / 60) + " h");
    const byDate = new Map();
    w.logs.sleep.forEach((e) => { byDate.set(e.date, e); });
    const days = Array.from({ length: 7 }, (_, i) => shiftPlanDate(today, i - 6));
    const loggedDays = days.map((d) => byDate.get(d)).filter(Boolean);
    const totalMin = loggedDays.reduce((acc, e) => acc + e.actual, 0);
    const avg = loggedDays.length ? Math.round(totalMin / loggedDays.length) : 0;
    const met = loggedDays.filter((e) => e.actual >= target).length;
    const hitRate = loggedDays.length ? Math.round((met / loggedDays.length) * 100) : 0;
    const todayEntry = byDate.get(today);
    const balance = target - (todayEntry ? todayEntry.actual : 0);
    const weekNaps = (w.logs.naps || []).filter((n) => days.includes(n.date));
    const weekNapMin = weekNaps.reduce((acc, n) => acc + n.minutes, 0);
    const balanceText = !todayEntry ? "Not logged" : balance > 0 ? fmtSleep(balance) + " short" : balance === 0 ? "On target" : fmtSleep(-balance) + " extra";
    const stats = $("#sleepPageStats");
    if (stats) {
      stats.innerHTML = [
        ["7-night average", loggedDays.length ? fmtSleep(avg) : "—", loggedDays.length + " of 7 nights logged"],
        ["Goal hit rate", loggedDays.length ? hitRate + "%" : "—", met + " of " + loggedDays.length + " nights at goal"],
        ["Today’s balance", balanceText, "Nightly goal " + (target / 60) + " h"],
        ["Naps this week", weekNapMin ? napDurationText(weekNapMin) : "0 min", weekNaps.length + (weekNaps.length === 1 ? " nap" : " naps")]
      ].map((s) => '<article class="sleep-stat"><span>' + esc(s[0]) + '</span><strong>' + esc(s[1]) + '</strong><small>' + esc(s[2]) + '</small></article>').join("");
    }

    // Last-7-nights chart
    const chart = $("#sleepChart");
    if (chart) {
      const maxScale = Math.max(target * 1.25, ...loggedDays.map((e) => e.actual), 600);
      const goalPct = Math.min(1, target / maxScale);
      const goalBottom = 34 + goalPct * 138;
      const cols = days.map((date) => {
        const e = byDate.get(date);
        const d = new Date(date + "T12:00:00");
        const h = e ? Math.min(1, e.actual / maxScale) : 0;
        const label = d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
        const spoken = e ? label + ": " + fmtSleep(e.actual) + (e.actual >= target ? ", goal met" : ", " + fmtSleep(target - e.actual) + " short") : label + ": not logged";
        return '<div class="sleep-bar-col' + (date === today ? " is-today" : "") + (e ? "" : " is-empty") + '" title="' + esc(spoken) + '" aria-label="' + esc(spoken) + '">'
          + '<div class="sleep-bar-track"><span class="sleep-bar-fill' + (e && e.actual >= target ? " is-met" : "") + '" style="height:' + (h * 100).toFixed(1) + '%"></span></div>'
          + '<span class="sleep-bar-day">' + esc(d.toLocaleDateString("en-GB", { weekday: "short" }).slice(0, 2)) + '</span><span class="sleep-bar-date">' + d.getDate() + '</span></div>';
      }).join("");
      chart.innerHTML = '<div class="sleep-chart-plot"><span class="sleep-chart-goal" style="bottom:' + goalBottom.toFixed(1) + 'px" aria-hidden="true"></span><div class="sleep-chart-cols">' + cols + '</div></div>';
      const summaryText = loggedDays.length ? loggedDays.length + " nights logged · " + met + " at or above goal." : "No nights logged in the last 7 days.";
      chart.setAttribute("aria-label", "Sleep duration over the last seven nights. " + summaryText);
      setText("#sleepChartCaption", "Goal " + (target / 60) + " h");
      setText("#sleepChartSummary", summaryText);
    }

    // Quality summary
    const quality = $("#sleepQuality");
    if (quality) {
      const rated = w.logs.sleep.filter((e) => e.quality >= 1 && e.quality <= 5);
      if (!rated.length) quality.innerHTML = '<p class="sleep-empty">No quality ratings yet. Rate a night in Night details.</p>';
      else {
        const avgQ = rated.reduce((acc, e) => acc + e.quality, 0) / rated.length;
        const rows = [5, 4, 3, 2, 1].map((n) => {
          const count = rated.filter((e) => e.quality === n).length;
          const pct = Math.round((count / rated.length) * 100);
          return '<div class="sleep-q-row"><span>' + n + " · " + esc(SLEEP_QUALITY[n]) + '</span><span class="sleep-q-track"><i style="width:' + pct + '%"></i></span><b>' + count + '</b></div>';
        }).join("");
        quality.innerHTML = '<p class="sleep-q-avg"><strong>' + avgQ.toFixed(1) + '</strong><span>average quality from ' + rated.length + (rated.length === 1 ? " rated night" : " rated nights") + '</span></p><div class="sleep-q-rows">' + rows + '</div>';
      }
    }

    // Night history
    const history = $("#sleepHistory");
    if (history) {
      const logs = w.logs.sleep.slice().sort((a, b) => b.date.localeCompare(a.date));
      history.innerHTML = logs.length ? logs.map((e) => {
        const meta = [];
        if (e.quality) meta.push(SLEEP_QUALITY[e.quality]);
        if (e.awake) meta.push(e.awake + " min awake");
        if (e.notes) meta.push("“" + e.notes + "”");
        return '<li class="sleep-history-row"><div class="sleep-history-main"><span class="sleep-history-date">' + esc(niceDate(e.date)) + '</span><b>' + esc(fmtSleep(e.actual)) + '</b><span class="sleep-history-times">' + esc(fmtClock(e.bed)) + ' → ' + esc(fmtClock(e.wake)) + '</span>' + (meta.length ? '<span class="sleep-history-meta">' + esc(meta.join(" · ")) + '</span>' : "") + '</div><div class="sleep-history-actions"><button type="button" class="link-btn" data-sleep-edit="' + esc(e.date) + '" aria-label="Edit sleep for ' + esc(niceDate(e.date)) + '">Edit</button><button type="button" class="link-btn sleep-danger" data-log-del="sleep:' + esc(e.id) + '" aria-label="Remove sleep for ' + esc(niceDate(e.date)) + '">Remove</button></div></li>';
      }).join("") : '<li class="sleep-empty">No nights logged yet. Changes you make to tonight’s sleep appear here.</li>';
      setText("#sleepHistoryCount", logs.length + (logs.length === 1 ? " night" : " nights"));
    }

    // Naps list and total
    const naps = (w.logs.naps || []).slice().sort((a, b) => b.date.localeCompare(a.date) || b.start - a.start);
    const napList = $("#sleepNapList");
    if (napList) {
      napList.innerHTML = naps.length ? naps.map((n) => '<li class="sleep-nap-row"><span><b>' + esc(niceDate(n.date)) + '</b> · ' + esc(fmtClock(n.start)) + ' → ' + esc(fmtClock(n.end)) + '</span><span class="sleep-nap-dur">' + esc(napDurationText(n.minutes)) + '</span><button type="button" class="nap-del" data-nap-del="' + esc(n.id) + '" aria-label="Remove nap on ' + esc(niceDate(n.date)) + ' from ' + esc(fmtClock(n.start)) + ' to ' + esc(fmtClock(n.end)) + '"><svg class="ico" aria-hidden="true"><use href="#i-x"></use></svg></button></li>').join("") : '<li class="sleep-empty">No naps logged yet.</li>';
      const totalNap = naps.reduce((acc, n) => acc + n.minutes, 0);
      setText("#sleepNapTotal", naps.length ? naps.length + (naps.length === 1 ? " nap · " : " naps · ") + napDurationText(totalNap) : "No naps yet");
    }
    const napDate = $("#sleepNapDate");
    if (napDate) {
      napDate.max = today;
      if (!validPlanDate(napDate.value) || napDate.value > today) { napDate.value = today; napDate.min = shiftPlanDate(today, -365); }
      if (!napDate.min) napDate.min = shiftPlanDate(today, -365);
    }
    updateSleepNapMeta();
    const reset = $("#sleepReset");
    if (reset) reset.hidden = !(w.logs.sleep.length || (w.logs.naps || []).length || w.sleep > 0);
    setText("#sleepPageFoot", w.logs.sleep.length + (w.logs.sleep.length === 1 ? " night" : " nights") + " and " + (w.logs.naps || []).length + ((w.logs.naps || []).length === 1 ? " nap" : " naps") + " saved.");

    // Keep the editor in step with saved data unless the person is editing it.
    const form = $("#sleepEditorForm");
    const wanted = sleepEditorDate || today;
    if (!sleepEditorDirty && form && !form.contains(document.activeElement)) {
      loadSleepEditor(wanted);
    } else if (sleepEditorDirty) {
      renderSleepEditorPreview();
    }
  }
  function updateSleepNapMeta() {
    const meta = $("#sleepNapDuration");
    if (!meta) return;
    const start = timeToMins($("#sleepNapStart")?.value), end = timeToMins($("#sleepNapEnd")?.value);
    if (start === null || end === null) { meta.textContent = "Choose times."; return; }
    const minutes = end - start;
    if (minutes <= 0) meta.textContent = "End must be after start.";
    else if (minutes > WELL_LIMITS.nap) meta.textContent = napDurationText(minutes) + " · max 4 h";
    else meta.textContent = napDurationText(minutes);
  }
  function clearNapPageError() {
    setNapError("#sleepNapError", "");
  }
  function setNapError(selector, message) {
    const el = $(selector);
    if (el) { el.hidden = !message; el.textContent = message; }
  }
  function submitSleepNap() {
    const data = {
      date: $("#sleepNapDate")?.value || "",
      start: timeToMins($("#sleepNapStart")?.value),
      end: timeToMins($("#sleepNapEnd")?.value)
    };
    const { entry, error } = addNap(data);
    setNapError("#sleepNapError", error);
    return entry;
  }
  function onDashboardSleepTime(which, value, immediate) {
    const m = timeToMins(value);
    const w = wellState();
    const s = w.sleepSheet;
    if (m === null) {
      sleepEntryIssue = which === "bed" ? "Enter a bedtime to autosave." : "Enter a wake-up time to autosave.";
      renderSleep(w);
      return;
    }
    sleepEntryIssue = "";
    const current = which === "bed" ? s.bed : s.wake;
    if (current === m) {
      if (immediate && sleepDirty) queueSleepSave(sleepUndoSnap || snapshotState(), 0);
      else renderSleep(w);
      return;
    }
    const before = snapshotState();
    if (which === "bed") s.bed = m; else s.wake = m;
    queueSleepSave(before, immediate ? 0 : 450);
  }
  function onEditorFieldInput(immediate) {
    queueEditorSave(snapshotState(), immediate ? 0 : 650);
  }
  function toggleNapPopover(force) {
    const pop = $("#napPopover"), btn = $("#napToggle");
    if (!pop || !btn) return;
    const open = typeof force === "boolean" ? force : pop.hidden;
    pop.hidden = !open;
    btn.setAttribute("aria-expanded", String(open));
    if (open) {
      if (!prefersReduced()) {
        btn.classList.remove("is-napping");
        void btn.offsetWidth;
        btn.classList.add("is-napping");
        clearTimeout(btn._napTimer);
        btn._napTimer = setTimeout(() => btn.classList.remove("is-napping"), 650);
      }
      const err = $("#napError"); if (err) { err.hidden = true; err.textContent = ""; }
      updateNapMeta();
      const start = $("#napStart"); if (start) start.focus({ preventScroll: true });
    } else if (btn) {
      btn.focus({ preventScroll: true });
    }
  }

  /* ---------- Mood ---------- */
  let moodTags = [];
  let moodStudio;
  function renderMood(w) {
    const card = $(".well-mood");
    if (card) card.dataset.mood = String(w.mood || 0);
    const setText = (sel, text) => { const el = $(sel); if (el) el.textContent = text; };
    const preview = $("#moodAvatar");
    const previewSrc = "public/art/" + state.view + "-mood-" + (w.mood || 3) + ".webp";
    if (preview && preview.getAttribute("src") !== previewSrc) {
      preview.src = previewSrc;
      if (!prefersReduced() && preview.animate) preview.animate([{ opacity: .55, scale: ".94" }, { opacity: 1, scale: "1" }], { duration: 200, easing: "ease-out" });
    }
    $$(".well-mood .mood-pill").forEach((btn) => {
      const on = Number(btn.dataset.wellMood) === w.mood;
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-checked", on ? "true" : "false");
      const img = $("[data-mood-face]", btn);
      const src = "public/art/" + state.view + "-mood-" + btn.dataset.wellMood + ".webp";
      if (img && img.getAttribute("src") !== src) img.src = src;
    });
    $$("#moodTags .tag-btn").forEach((btn) => { const on = moodTags.indexOf(btn.dataset.moodTag) >= 0; btn.classList.toggle("is-on", on); btn.setAttribute("aria-pressed", on ? "true" : "false"); });
    const entries = w.logs.mood;
    const last = entries.filter((entry) => entry.date === planDateKey()).at(-1);
    setText("#moodPct", w.mood ? MOOD_LABELS[w.mood] : "Not set");
    setText("#moodFoot", last ? "Last logged " + last.at + " · " + MOOD_LABELS[last.mood] + (last.tags && last.tags.length ? " · " + last.tags.join(", ") : "") + (last.note && !last.journal ? " · “" + last.note + "”" : "") : (w.mood ? "Selected: " + MOOD_LABELS[w.mood] + " (not logged yet)." : "No mood logged today."));
    const rows = entries.slice().reverse().map((e) => {
      const tags = Array.isArray(e.tags) ? e.tags.join(", ") : "";
      const note = e.note && !e.journal ? "“" + e.note + "”" : "";
      const details = [tags, note].filter(Boolean).join(" — ");
      return { kind: "mood", id: e.id, html: '<span class="wl-main">' + esc(MOOD_LABELS[e.mood]) + " · " + esc(e.at) + "</span>" + (details ? '<span class="wl-meta">' + esc(details) + "</span>" : "") };
    });
    renderLog("#moodLog", "#moodLogCount", rows, null);
    if ($("#moodLogCount")) $("#moodLogCount").textContent = entries.length + (entries.length === 1 ? " check-in" : " check-ins");
    moodStudio?.render();
  }
  function setMood(value) {
    const w = wellState();
    const v = Math.min(5, Math.max(0, value));
    if (w.mood === v) return;
    const snap = snapshotState();
    w.mood = v;
    persist();
    renderWellness();
    toast("Mood set to " + MOOD_LABELS[v] + ".", undoSnapshot(snap));
  }
  function toggleMoodTag(tag) {
    const i = moodTags.indexOf(tag);
    if (i >= 0) moodTags.splice(i, 1); else moodTags.push(tag);
    renderMood(wellState());
  }
  function saveMood() {
    const w = wellState();
    if (!w.mood) { toast("Pick how you feel first — one of the five faces."); return; }
    const noteEl = $("#moodNote");
    const note = noteEl ? noteEl.value.trim().slice(0, 120) : "";
    const snap = snapshotState();
    w.logs.mood.push({ id: uid("m"), kind: "mood", mood: w.mood, energy: moodStudio?.quickEnergy(), tags: moodTags.slice(), note, at: nowHM(), date: planDateKey() });
    moodStudio?.clearQuickEnergy();
    persist();
    moodTags = [];
    if (noteEl) noteEl.value = "";
    renderWellness();
    toast("Mood check-in saved: " + MOOD_LABELS[w.mood] + ".", undoSnapshot(snap));
  }
  function deleteMoodLog(id) {
    const w = wellState();
    const i = w.logs.mood.findIndex((e) => e.id === id);
    if (i < 0) return;
    const snap = snapshotState();
    w.logs.mood.splice(i, 1);
    w.mood = Number(w.logs.mood.filter((entry) => entry.date === planDateKey()).at(-1)?.mood) || 0;
    persist();
    renderWellness();
    toast("Removed that mood check-in.", undoSnapshot(snap));
  }

  /* Movement uses the same activity log as the linked Daily basics and care sharing. */
  let movement;
  function runDistance(w) {
    const today = planDateKey();
    return Math.round(w.logs.move.reduce((total, entry) => total + (entry.date === today ? Math.max(0, Number(entry.km) || 0) : 0), 0) * 100) / 100;
  }

  function renderMove(w) { movement?.render(w); }

  /* ---------- Daily basics ---------- */
  const BASIC_ART = {
    vitamins: { icon: "i-pill", file: "basics-vitamins.webp" },
    meds: { icon: "i-heart", file: "basics-medicine.webp" },
    daylight: { icon: "i-sun", file: "basics-daylight.webp" },
    stretch: { icon: "i-activity", file: "basics-stretch.webp" }
  };

  function renderBasics(w) {
    const list = todayBasics(w);
    const cfg = careCfg(w);
    const host = $("#basicsList");
    if (host) {
      host.innerHTML = list.map((b) => {
        const done = basicDone(w, b);
        const linked = b.link ? '<span class="basic-link" title="Follows your ' + esc(LINK_LABELS[b.link]) + ' tracker automatically">auto</span>' : "";
        const art = BASIC_ART[b.id];
        const icon = art && art.icon === b.icon
          ? '<img class="basic-art" src="public/art/' + art.file + '" width="112" height="112" alt="" draggable="false">'
          : '<svg class="ico" aria-hidden="true"><use href="#' + esc(b.icon || "i-sparkles") + '"></use></svg>';
        return '<button class="basic-btn' + (done ? " is-done" : "") + (b.link ? " is-linked" : "") + '" type="button" data-well-basic="' + esc(b.id) + '" aria-pressed="' + (done ? "true" : "false") + '"' + (b.link ? ' aria-describedby="basicsFoot"' : "") + '>' + icon + '<span>' + esc(b.label) + "</span>" + linked + '<span class="basic-tick" aria-hidden="true"><svg class="ico"><use href="#i-check"></use></svg></span></button>';
      }).join("");
    }
    const done = list.filter((b) => basicDone(w, b)).length;
    const setText = (sel, text) => { const el = $(sel); if (el) el.textContent = text; };
    setText("#basicsCount", done + "/" + list.length);
    setText("#basicsFoot", !list.length ? "No basics scheduled." : done === list.length ? "All " + list.length + " ticked." : done + " of " + list.length + " ticked.");
  }
  function toggleBasic(id) {
    const w = wellState();
    const cfg = careCfg(w);
    const def = cfg.basics.find((b) => b.id === id);
    if (!def) return;
    if (def.link) { toast("“" + def.label + "” follows your " + LINK_LABELS[def.link] + " tracker — log there and it ticks itself."); return; }
    if (w.checkedBasics.date !== planDateKey()) w.checkedBasics = { date: planDateKey(), ids: {} };
    const next = !w.checkedBasics.ids[id];
    const snap = snapshotState();
    w.checkedBasics.ids[id] = next;
    persist();
    renderWellness();
    const undone = undoSnapshot(snap);
    const active = todayBasics(w);
    const allDone = active.length && active.every((b) => basicDone(w, b));
    if (next && allDone) { burst($('.basic-btn[data-well-basic="' + cssEscape(id) + '"]'), true); toast("All basics ticked.", undone); }
    else toast("“" + def.label + "” " + (next ? "ticked off." : "unticked."), undone);
  }

  /* ---------- Body & mind check-in ---------- */
  let checkinTags = [];
  function checkinResponse(stress, comfort) {
    if (stress <= 2 && comfort >= 4) return "Low stress, comfortable body.";
    if (stress >= 4) return "High stress — consider a short pause.";
    if (comfort <= 2) return "Low body comfort — take it gently today.";
    if (stress === 3 && comfort === 3) return "Steady in the middle.";
    return "Check-in saved.";
  }
  function renderCheckin(w) {
    const draft = w.checkinDraft || { stress: 3, comfort: 3 };
    const setText = (sel, text) => { const el = $(sel); if (el) el.textContent = text; };
    const stress = $("#checkinStress"), comfort = $("#checkinComfort");
    if (stress && document.activeElement !== stress) stress.value = String(draft.stress);
    if (comfort && document.activeElement !== comfort) comfort.value = String(draft.comfort);
    setText("#checkinStressVal", (stress ? stress.value : draft.stress) + "/5");
    setText("#checkinComfortVal", (comfort ? comfort.value : draft.comfort) + "/5");
    $$("#checkinTags .tag-btn").forEach((btn) => { const on = checkinTags.indexOf(btn.dataset.checkinTag) >= 0; btn.classList.toggle("is-on", on); btn.setAttribute("aria-pressed", on ? "true" : "false"); });
    const entries = w.logs.checkin;
    const last = entries.filter((entry) => entry.date === planDateKey()).at(-1);
    setText("#checkinPct", last ? "Logged" : "Not set");
    setText("#checkinResponse", last ? checkinResponse(last.stress, last.comfort) : "");
    setText("#checkinFoot", last ? "Last check-in " + last.at + " · stress " + last.stress + "/5 · comfort " + last.comfort + "/5" + (last.tags && last.tags.length ? " · " + last.tags.join(", ") : "") + "." : "No check-in logged today.");
    const rows = entries.slice().reverse().map((e) => ({ kind: "checkin", id: e.id, html: '<span class="wl-main">' + esc(e.at) + " · stress " + e.stress + "/5 · comfort " + e.comfort + "/5</span>" + ((e.tags && e.tags.length) || e.note ? '<span class="wl-meta">' + (e.note ? "“" + esc(e.note) + "”" : "") + (e.tags && e.tags.length ? (e.note ? " — " : "") + esc(e.tags.join(", ")) : "") + "</span>" : "") }));
    renderLog("#checkinLog", "#checkinLogCount", rows, null);
    if ($("#checkinLogCount")) $("#checkinLogCount").textContent = entries.length + (entries.length === 1 ? " check-in" : " check-ins");
  }
  function updateCheckinLabels() {
    const stress = $("#checkinStress"), comfort = $("#checkinComfort");
    const s = Number(stress ? stress.value : 3), c = Number(comfort ? comfort.value : 3);
    const w = wellState();
    w.checkinDraft = { stress: s, comfort: c };
    const setText = (sel, text) => { const el = $(sel); if (el) el.textContent = text; };
    setText("#checkinStressVal", s + "/5");
    setText("#checkinComfortVal", c + "/5");
    setText("#checkinResponse", checkinResponse(s, c));
  }
  function toggleCheckinTag(tag) {
    const i = checkinTags.indexOf(tag);
    if (i >= 0) checkinTags.splice(i, 1); else checkinTags.push(tag);
    renderCheckin(wellState());
  }
  function saveCheckin() {
    const w = wellState();
    const s = Number($("#checkinStress").value) || 3, c = Number($("#checkinComfort").value) || 3;
    const noteEl = $("#checkinNote");
    const note = noteEl ? noteEl.value.trim().slice(0, 140) : "";
    const snap = snapshotState();
    w.checkinDraft = { stress: s, comfort: c };
    w.logs.checkin.push({ id: uid("ci"), kind: "checkin", stress: s, comfort: c, tags: checkinTags.slice(), note, at: nowHM(), date: planDateKey() });
    persist();
    checkinTags = [];
    if (noteEl) noteEl.value = "";
    renderWellness();
    toast("Check-in saved. " + checkinResponse(s, c), undoSnapshot(snap));
  }
  function deleteCheckinLog(id) {
    const w = wellState();
    const i = w.logs.checkin.findIndex((e) => e.id === id);
    if (i < 0) return;
    const snap = snapshotState();
    w.logs.checkin.splice(i, 1);
    persist();
    renderWellness();
    toast("Removed that check-in.", undoSnapshot(snap));
  }

  let bodyProgress;

  /* ---------- Custom trackers ---------- */
  function customDefault(def) { return def.type === "yesno" ? false : def.type === "notes" ? "" : def.type === "slider" || def.type === "rating" ? 0 : 0; }
  function customValue(w, def) { const v = w.customValues[def.id]; return v === undefined || v === null ? customDefault(def) : v; }
  function customSummary(w, def) {
    const v = customValue(w, def);
    const unit = def.unit ? " " + esc(def.unit) : "";
    if (def.type === "yesno") return v ? "Done" : "Not yet";
    if (def.type === "notes") return "";
    if (def.type === "rating") return v ? v + " / 5" : "Not rated";
    if (def.type === "slider") return v ? v + " / 10" : "Not set";
    if (def.target > 0) return fmtInt(v) + " / " + fmtInt(def.target) + unit;
    return fmtInt(v) + unit;
  }
  function renderCustomTrackers(w) {
    const grid = $("#wellnessGrid");
    if (!grid) return;
    const cfg = careCfg(w);
    cfg.custom.forEach((def) => {
      const key = "c:" + def.id;
      let card = grid.querySelector('.well-card[data-well="' + cssEscape(key) + '"]');
      if (!card) {
        card = document.createElement("article");
        card.className = "well-card well-custom well-vessel";
        card.dataset.well = key;
        grid.appendChild(card);
      }
      card.dataset.color = def.color || "plum";
      const v = customValue(w, def);
      const unit = def.unit ? esc(def.unit) : "";
      const pct = def.target > 0 && def.type !== "yesno" && def.type !== "notes" && def.type !== "slider" && def.type !== "rating" ? Math.min(100, Math.round((Number(v) / def.target) * 100)) : null;
      if (card.dataset.sig !== def.type + "|" + def.title + "|" + def.unit + "|" + def.target + "|" + def.icon + "|" + def.color) {
        let body = "";
        if (def.type === "yesno") body = '<button class="custom-yes' + (v ? " is-done" : "") + '" type="button" data-custom-yes="' + esc(def.id) + '" aria-pressed="' + (v ? "true" : "false") + '"><span class="custom-yes-dot"><svg class="ico" aria-hidden="true"><use href="#i-check"></use></svg></span><span>' + (v ? "Done for today" : "Mark as done") + "</span></button>";
        else if (def.type === "notes") body = '<label class="sr-only" for="custNote-' + esc(def.id) + '">' + esc(def.title) + " notes</label>" + '<textarea class="custom-notes" id="custNote-' + esc(def.id) + '" data-custom-notes="' + esc(def.id) + '" rows="3" maxlength="280" placeholder="A line or two for today…">' + esc(v) + "</textarea>";
        else if (def.type === "slider") body = '<div class="custom-slider-wrap"><input type="range" class="custom-slider" data-custom-slider="' + esc(def.id) + '" min="0" max="10" step="1" value="' + (Number(v) || 0) + '" aria-label="' + esc(def.title) + ' level, 0 to 10" /><div class="custom-scale" aria-hidden="true"><span>0</span><span>5</span><span>10</span></div></div>';
        else if (def.type === "rating") body = '<div class="custom-stars" role="group" aria-label="' + esc(def.title) + ' rating">' + [1, 2, 3, 4, 5].map((n) => '<button type="button" class="custom-star' + (n <= (Number(v) || 0) ? " is-on" : "") + '" data-custom-rate="' + esc(def.id) + '" data-rate="' + n + '" aria-pressed="' + (n <= (Number(v) || 0) ? "true" : "false") + '" aria-label="' + n + ' of 5">★</button>').join("") + "</div>";
        else {
          const step = def.type === "duration" ? 5 : 1;
          const preset = def.type === "duration" ? [5, 10, 15] : [1, 2, 5];
          body = '<p class="custom-figure"><strong data-custom-figure="' + esc(def.id) + '">' + fmtInt(v) + "</strong><span>" + (def.target > 0 ? "/ " + fmtInt(def.target) + " " : "") + unit + "</span></p>" + (pct !== null ? '<div class="well-meter custom-meter" role="img" aria-label="' + pct + '% of target"><span style="width:' + pct + '%"></span></div>' : "") + '<div class="well-quick custom-quick">' + preset.map((n) => '<button class="chip-btn chip-mini" type="button" data-custom-add="' + esc(def.id) + '" data-amount="' + n + '">+' + n + (def.type === "duration" ? " min" : "") + "</button>").join("") + (def.type === "quantity" || def.type === "counter" ? '<button class="chip-btn chip-mini chip-ghost" type="button" data-custom-add="' + esc(def.id) + '" data-amount="-1" aria-label="One less">−1</button>' : "") + "</div>";
        }
        card.innerHTML = '<header class="well-card-head"><div class="well-title"><span class="well-icon well-icon-custom"><svg class="ico" aria-hidden="true"><use href="#' + esc(def.icon || "i-sparkles") + '"></use></svg></span><div><p class="eyebrow">Your tracker</p><h3>' + esc(def.title) + '</h3></div></div><div class="well-head-tools"><span class="well-pct" data-custom-summary="' + esc(def.id) + '">' + customSummary(w, def) + '</span><button class="well-grip" type="button" data-care-drag aria-label="Drag ' + esc(def.title) + ' to rearrange"><svg class="ico" aria-hidden="true"><use href="#i-grip"></use></svg></button></div></header><div class="custom-stage">' + body + '</div><footer class="well-foot"><span data-custom-foot="' + esc(def.id) + '"></span><button class="link-btn well-reset" type="button" data-custom-reset="' + esc(def.id) + '"' + (Number(v) ? "" : " hidden") + '>Reset</button></footer>';
        card.dataset.sig = def.type + "|" + def.title + "|" + def.unit + "|" + def.target + "|" + def.icon + "|" + def.color;
      } else {
        const sum = card.querySelector("[data-custom-summary]");
        if (sum) sum.textContent = customSummary(w, def);
        const fig = card.querySelector("[data-custom-figure]");
        if (fig) fig.textContent = fmtInt(v);
        const meter = card.querySelector(".custom-meter");
        if (meter && pct !== null) { meter.firstElementChild.style.width = pct + "%"; meter.setAttribute("aria-label", pct + "% of target"); }
        const yes = card.querySelector("[data-custom-yes]");
        if (yes) { yes.classList.toggle("is-done", !!v); yes.setAttribute("aria-pressed", v ? "true" : "false"); yes.lastElementChild.textContent = v ? "Done for today" : "Mark as done"; }
        const slider = card.querySelector("[data-custom-slider]");
        if (slider && document.activeElement !== slider) slider.value = String(Number(v) || 0);
        const notes = card.querySelector("[data-custom-notes]");
        if (notes && document.activeElement !== notes) notes.value = v || "";
        card.querySelectorAll("[data-custom-rate]").forEach((b) => { const on = Number(b.dataset.rate) <= (Number(v) || 0); b.classList.toggle("is-on", on); b.setAttribute("aria-pressed", on ? "true" : "false"); });
      }
      const foot = card.querySelector("[data-custom-foot]");
      if (foot) {
        let ft;
        if (def.type === "yesno" || def.type === "notes" || def.type === "slider" || def.type === "rating") ft = "";
        else if (def.target > 0) ft = Number(v) >= def.target ? "Target met." : fmtInt(def.target - Number(v)) + " " + (def.unit || "") + " to go.";
        else ft = "";
        foot.textContent = ft;
      }
      const resetBtn = card.querySelector("[data-custom-reset]");
      if (resetBtn) resetBtn.hidden = !(def.type === "notes" ? v : Number(v));
      card.classList.toggle("is-target", def.target > 0 && def.type !== "yesno" && def.type !== "notes" && def.type !== "slider" && def.type !== "rating" && Number(v) >= def.target);
    });
  }
  function bumpCustomValue(id, nextValue, opts) {
    const w = wellState();
    const cfg = careCfg(w);
    const def = cfg.custom.find((d) => d.id === id);
    if (!def) return;
    const snap = opts && opts.snap ? null : snapshotState();
    w.customValues[id] = nextValue;
    persist();
    renderWellness();
    if (opts && opts.toast) toast(opts.toast, snap ? undoSnapshot(snap) : null);
  }
  function customAdd(id, amount) {
    const w = wellState();
    const def = careCfg(w).custom.find((d) => d.id === id);
    if (!def) return;
    const cur = Number(customValue(w, def)) || 0;
    const next = Math.max(0, Math.round((cur + Number(amount) || 0) * 100) / 100);
    if (next === cur) return;
    const snap = snapshotState();
    const was = def.target > 0 && cur >= def.target;
    w.customValues[id] = next;
    persist();
    renderWellness();
    const nowDone = def.target > 0 && next >= def.target;
    if (nowDone && !was) { burst($('.well-custom[data-well="c:' + cssEscape(id) + '"]'), true); toast("“" + def.title + "” target met.", undoSnapshot(snap)); }
    else toast("“" + def.title + "” updated: " + customSummary(w, def) + ".", undoSnapshot(snap));
  }
  function resetCustom(id) {
    const w = wellState();
    const def = careCfg(w).custom.find((d) => d.id === id);
    if (!def) return;
    const snap = snapshotState();
    w.customValues[id] = customDefault(def);
    persist();
    renderWellness();
    toast("“" + def.title + "” reset.", undoSnapshot(snap));
  }

  /* ---------- sharing strip (explicit, opt-in only) ---------- */
  function shareSummary(w, key) {
    const cfg = careCfg(w);
    if (key === "water") return w.water > 0 ? fmtInt(w.water) + " / " + fmtInt(cfg.targets.water) + " ml" : "nothing logged yet";
    if (key === "protein") return w.protein > 0 ? fmtInt(w.protein) + " / " + fmtInt(cfg.targets.protein) + " g" : "nothing logged yet";
    if (key === "sleep") return w.sleep > 0 ? fmtSleep(w.sleep) + " last night" : "nothing logged yet";
    if (key === "move") return runDistance(w) > 0 ? runDistance(w) + " / " + cfg.targets.runKm + " km" : "nothing logged yet";
    if (key === "mood") { const l = w.logs.mood.at(-1); return l ? MOOD_LABELS[l.mood] + (l.energy ? " · energy " + l.energy + "/5" : "") : "no mood logged yet"; }
    if (key === "basics") { const list = todayBasics(w); return list.filter((b) => basicDone(w, b)).length + " / " + list.length + " basics"; }
    if (key === "checkin") { const l = w.logs.checkin[w.logs.checkin.length - 1]; return l ? "stress " + l.stress + "/5 · comfort " + l.comfort + "/5" : "no check-in yet"; }
    return "";
  }
  function renderShared(w) {
    const strip = $("#wellShared");
    if (!strip) return;
    const otherKey = state.view === "poppy" ? "tany" : "poppy";
    const other = ensureCare(state.wellness[otherKey] || makeWellness());
    const who = PROFILES[otherKey].name;
    const shared = CARE_SHARE_KEYS.filter((k) => other.config.share[k]);
    if (!shared.length) { strip.hidden = true; strip.innerHTML = ""; return; }
    strip.hidden = false;
    strip.innerHTML = '<p class="well-shared-title"><svg class="ico" aria-hidden="true"><use href="#i-heart"></use></svg><span>' + esc(who) + " chose to share with you</span></p><div class=\"well-shared-list\">" + shared.map((k) => '<span class="shared-chip"><b>' + esc(CARE_SHARE_LABELS[k]) + "</b> " + esc(shareSummary(other, k)) + "</span>").join("") + "</div>";
    void w;
  }

  /* ==========================================================================
     "Make Everyday Care yours" — customisation panel + live preview + drag
     ========================================================================== */
  let careDrag = null;
  let careSaveTimer = 0;
  function saveCareSoon() { clearTimeout(careSaveTimer); careSaveTimer = setTimeout(() => { try { persist(); } catch (e) {} }, 120); }

  function openCareModal() {
    renderCareModal();
    showOverlay($("#careModal"), "care");
  }
  function careVisibleIds(w) {
    const cfg = careCfg(w);
    return cfg.order.filter((id) => cfg.hidden.indexOf(id) < 0);
  }
  function renderCarePreviewOnly() {
    const w = wellState();
    const cfg = careCfg(w);
    const pv = $("#carePreview");
    if (!pv) return;
    pv.innerHTML = cfg.order.map((id, i) => {
      const hidden = cfg.hidden.indexOf(id) >= 0;
      const size = cfg.sizes[id] || CARE_DEFAULT_SIZES[id] || "normal";
      const cat = CARE_CATALOG.find((c) => c.id === id);
      const def = id.indexOf("c:") === 0 ? cfg.custom.find((d) => "c:" + d.id === id) : null;
      const iconId = cat ? cat.icon : def ? def.icon : "i-sparkles";
      const label = careLabel(id, w);
      return '<div class="pv-tile' + (hidden ? " is-off" : "") + '" data-size="' + size + '" data-pv="' + esc(id) + '"><span class="pv-icon"><svg class="ico" aria-hidden="true"><use href="#' + esc(iconId) + '"></use></svg></span><span class="pv-name">' + esc(label) + '</span><span class="pv-size">' + (size === "expanded" ? "2 cols" : size === "compact" ? "compact" : "1 col") + (hidden ? " · hidden" : "") + '</span></div>';
    }).join("");
  }
  function renderCareModal() {
    if (!$("#careModal")) return;
    const w = wellState();
    const cfg = careCfg(w);
    const p = persona();
    const otherKey = state.view === "poppy" ? "tany" : "poppy";
    const otherName = PROFILES[otherKey].name;
    const setText = (sel, text) => { const el = $(sel); if (el) el.textContent = text; };
    setText("#careModalEyebrow", p.name + "’s Everyday care");
    setText("#careShareWho", otherName);
    renderCarePreviewOnly();
    const list = $("#careList");
    if (list) {
      list.innerHTML = cfg.order.map((id, i) => {
        const hidden = cfg.hidden.indexOf(id) >= 0;
        const size = cfg.sizes[id] || CARE_DEFAULT_SIZES[id] || "normal";
        const isCustom = id.indexOf("c:") === 0;
        const label = careLabel(id, w);
        return '<li class="care-row' + (hidden ? " is-off" : "") + '" data-care-row="' + esc(id) + '">' +
          '<label class="care-vis"><input type="checkbox" data-care-vis="' + esc(id) + '"' + (hidden ? "" : " checked") + ' /><span class="care-row-name">' + esc(label) + (isCustom ? ' <em>custom</em>' : "") + "</span></label>" +
          '<span class="care-row-actions"><button class="care-arrow" type="button" data-care-up="' + esc(id) + '" aria-label="Move ' + esc(label) + ' earlier"' + (i === 0 ? " disabled" : "") + '><svg class="ico" aria-hidden="true"><use href="#i-chevron-up"></use></svg></button><button class="care-arrow" type="button" data-care-down="' + esc(id) + '" aria-label="Move ' + esc(label) + ' later"' + (i === cfg.order.length - 1 ? " disabled" : "") + '><svg class="ico" aria-hidden="true"><use href="#i-chevron-down"></use></svg></button>' +
          '<select class="care-size" data-care-size="' + esc(id) + '" aria-label="Size for ' + esc(label) + '"><option value="compact"' + (size === "compact" ? " selected" : "") + '>Compact</option><option value="normal"' + (size === "normal" ? " selected" : "") + '>Standard</option><option value="expanded"' + (size === "expanded" ? " selected" : "") + '>Expanded</option></select></span></li>';
      }).join("");
    }
    const targets = $("#careTargets");
    if (targets) {
      const rows = [
        ["water", "Water target", "ml", cfg.targets.water, 250, 6000, 50],
        ["glass", "Glass size (tap on the glass)", "ml", cfg.glass, 50, 1500, 10],
        ["bottle", "Bottle size", "ml", cfg.bottle, 100, 2500, 50],
        ["protein", "Protein target", "g", cfg.targets.protein, 10, 400, 5],
        ["calories", "Calories target (0 hides the tab)", "kcal", cfg.targets.calories, 0, 20000, 50],
        ["fibre", "Fibre target (0 hides the tab)", "g", cfg.targets.fibre, 0, 200, 1],
        ["calcium", "Calcium target (0 hides the tab)", "mg", cfg.targets.calcium, 0, 6000, 50],
        ["sleepH", "Sleep target", "h", Math.round((cfg.targets.sleep / 60) * 10) / 10, 4, 14, 0.5],
        ["runKm", "Movement target", "km", cfg.targets.runKm, 0.1, 200, 0.1]
      ];
      targets.innerHTML = rows.map((r) => '<label class="care-target"><span>' + esc(r[1]) + '</span><span class="care-target-input"><input type="number" data-care-target="' + r[0] + '" min="' + r[4] + '" max="' + r[5] + '" step="' + r[6] + '" value="' + r[3] + '" inputmode="decimal" /><em>' + r[2] + "</em></span></label>").join("") + '<p class="care-hint">Set fibre or calcium above 0 to show their tab.</p>';
    }
    const customList = $("#careCustomList");
    if (customList) {
      customList.innerHTML = cfg.custom.length ? '<ul class="care-custom-list">' + cfg.custom.map((d) => '<li><span><svg class="ico" aria-hidden="true"><use href="#' + esc(d.icon || "i-sparkles") + '"></use></svg>' + esc(d.title) + ' <em>' + esc(CARE_CUSTOM_TYPES[d.type].label) + (d.target > 0 ? " · target " + fmtInt(d.target) + (d.unit ? " " + esc(d.unit) : "") : "") + "</em></span>" + '<button class="link-btn care-custom-del" type="button" data-care-custom-del="' + esc(d.id) + '" aria-label="Delete ' + esc(d.title) + '">Delete</button></li>').join("") + "</ul>" : "";
    }
    const share = $("#careShare");
    if (share) {
      share.innerHTML = CARE_SHARE_KEYS.map((k) => '<label class="share-row"><input type="checkbox" data-care-share="' + k + '"' + (cfg.share[k] ? " checked" : "") + ' /><span><b>' + esc(CARE_SHARE_LABELS[k]) + "</b><small>" + esc(SHARE_HINTS[k]) + "</small></span></label>").join("");
    }
    setText("#carePrivacy", "Only a short summary of ticked trackers appears on " + otherName + "’s care header — never raw logs or notes. Poppy and Tany are profiles on this device, not signed-in accounts, so this is not a lock. Real privacy needs separate accounts.");
  }
  function careOrder() { return careCfg(wellState()).order; }
  function careMove(id, dir) {
    const w = wellState();
    const cfg = careCfg(w);
    const i = cfg.order.indexOf(id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= cfg.order.length) return;
    const snap = snapshotState();
    cfg.order.splice(i, 1);
    cfg.order.splice(j, 0, id);
    persist();
    renderWellness();
    renderCarePreviewOnly();
    const rowUp = $('[data-care-up="' + cssEscape(id) + '"]');
    if (rowUp) { const row = rowUp.closest(".care-row"); const btn = row && row.querySelector(dir < 0 ? "[data-care-up]" : "[data-care-down]"); if (btn) btn.focus({ preventScroll: true }); }
    void snap;
  }
  function careToggle(id, show) {
    const w = wellState();
    const cfg = careCfg(w);
    const i = cfg.hidden.indexOf(id);
    if (show && i >= 0) cfg.hidden.splice(i, 1);
    if (!show && i < 0) cfg.hidden.push(id);
    if (!show && cfg.order.indexOf(id) >= 0 && careVisibleIds(w).length === 0) { cfg.hidden.splice(cfg.hidden.indexOf(id), 1); renderCareModal(); toast("Keep at least one tracker visible — hide the rest if you like."); return; }
    persist();
    renderWellness();
    toast(show ? "“" + careLabel(id, w) + "” shown." : "“" + careLabel(id, w) + "” hidden. History kept.");
  }
  function careSetSize(id, size) {
    const w = wellState();
    const cfg = careCfg(w);
    if (["compact", "normal", "expanded"].indexOf(size) < 0) return;
    cfg.sizes[id] = size;
    persist();
    renderWellness();
  }
  function careSetTarget(key, raw) {
    const w = wellState();
    const cfg = careCfg(w);
    const n = Number(raw);
    if (!Number.isFinite(n)) { renderCareModal(); return; }
    const ranges = { water: [250, WELL_LIMITS.water], glass: [50, 1500], bottle: [100, 2500], protein: [10, WELL_LIMITS.protein], calories: [0, 20000], fibre: [0, 200], calcium: [0, 6000], sleepH: [4, 14], runKm: [0.1, 200] };
    const r = ranges[key];
    if (!r) return;
    const v = Math.min(r[1], Math.max(r[0], n));
    if (key === "water") cfg.targets.water = Math.round(v);
    else if (key === "glass") cfg.glass = Math.round(v);
    else if (key === "bottle") cfg.bottle = Math.round(v);
    else if (key === "protein") cfg.targets.protein = Math.round(v);
    else if (key === "calories") cfg.targets.calories = Math.round(v);
    else if (key === "fibre") cfg.targets.fibre = Math.round(v);
    else if (key === "calcium") cfg.targets.calcium = Math.round(v);
    else if (key === "sleepH") cfg.targets.sleep = Math.round(v * 60);
    else if (key === "runKm") cfg.targets.runKm = Math.round(v * 100) / 100;
    // Turning a nutrient's target off falls back to the next available view (Calories, then Protein).
    const view = w.nutritionView || w.proteinMetric || "calories";
    if ((view === "fibre" && cfg.targets.fibre <= 0) || (view === "calcium" && cfg.targets.calcium <= 0) || (view === "calories" && cfg.targets.calories <= 0)) {
      const fallback = view === "calories" ? "protein" : (cfg.targets.calories > 0 ? "calories" : "protein");
      w.nutritionView = fallback;
      w.proteinMetric = fallback;
    }
    persist();
    renderWellness();
  }
  function careResetDefaults() {
    const w = wellState();
    const snap = snapshotState();
    const cfg = careCfg(w);
    cfg.order = CARE_DEFAULT_ORDER.concat(cfg.custom.map((d) => "c:" + d.id));
    cfg.hidden = [];
    cfg.sizes = { ...CARE_DEFAULT_SIZES };
    cfg.targets = { water: 2000, protein: 90, fibre: 0, calcium: 0, calories: 2000, sleep: 480, move: 30, runKm: 3 };
    cfg.glass = 250;
    cfg.bottle = 500;
    w.nutritionView = "calories";
    w.proteinMetric = "calories";
    persist();
    renderWellness();
    toast("Defaults restored. Logs and custom trackers are untouched.", undoSnapshot(snap));
  }
  function careAddCustomTracker() {
    const w = wellState();
    const cfg = careCfg(w);
    const err = $("#careCustomError");
    const fail = (msg) => { if (err) { err.textContent = msg; err.hidden = false; } const el = $("#careCustomName"); if (el) el.focus({ preventScroll: true }); };
    const title = ($("#careCustomName").value || "").trim().slice(0, 28);
    const type = $("#careCustomType").value;
    if (!title) { fail("Give your tracker a short name first."); return; }
    if (!CARE_CUSTOM_TYPES[type]) { fail("Pick a tracker type."); return; }
    if (cfg.custom.some((d) => d.title.toLowerCase() === title.toLowerCase()) || CARE_CATALOG.some((c) => c.label.toLowerCase() === title.toLowerCase())) { fail("You already have a tracker with that name."); return; }
    const targetRaw = Number($("#careCustomTarget").value);
    const target = Number.isFinite(targetRaw) && targetRaw > 0 ? Math.min(100000, Math.round(targetRaw)) : 0;
    const unit = ($("#careCustomUnit").value || "").trim().slice(0, 10);
    const icon = $("#careCustomIcon").value || "i-sparkles";
    const color = CARE_COLORS.indexOf($("#careCustomColor").value) >= 0 ? $("#careCustomColor").value : "plum";
    const def = { id: uid("t"), title, type, unit: type === "duration" ? unit || "min" : unit, target: (type === "yesno" || type === "notes" || type === "rating" || type === "slider") ? 0 : target, icon: CARE_ICONS.indexOf(icon) >= 0 ? icon : "i-sparkles", color };
    if (err) err.hidden = true;
    cfg.custom.push(def);
    cfg.order.push("c:" + def.id);
    w.customValues[def.id] = customDefault(def);
    $("#careCustomForm").reset();
    persist();
    renderWellness();
    toast("“" + title + "” added.");
  }
  function careDeleteCustomTracker(id) {
    const w = wellState();
    const cfg = careCfg(w);
    const i = cfg.custom.findIndex((d) => d.id === id);
    if (i < 0) return;
    if (!window.confirm("Remove this custom tracker and its saved value?")) return;
    const snap = snapshotState();
    const [def] = cfg.custom.splice(i, 1);
    cfg.order = cfg.order.filter((x) => x !== "c:" + id);
    cfg.hidden = cfg.hidden.filter((x) => x !== "c:" + id);
    delete cfg.sizes["c:" + id];
    delete w.customValues[id];
    persist();
    renderWellness();
    toast("“" + def.title + "” removed.", undoSnapshot(snap));
  }

  /* ---------- drag to rearrange on the real dashboard ---------- */
  function careOrderWith(cfg, sourceId, targetId, side) {
    if (!targetId || targetId === sourceId) return null;
    const order = cfg.order.filter((id) => id !== sourceId);
    const ti = order.indexOf(targetId);
    if (ti < 0) return null;
    order.splice(ti + side, 0, sourceId);
    return order;
  }
  function careDropMark(d, target, side) {
    if (!d || (d.dropTarget === target && d.dropSide === side)) return;
    if (d.dropTarget) d.dropTarget.classList.remove("care-drop-before", "care-drop-after");
    d.dropTarget = target || null;
    d.dropSide = side || 0;
    if (d.dropTarget) d.dropTarget.classList.add(d.dropSide ? "care-drop-after" : "care-drop-before");
  }
  function careDropTarget(d, x, y) {
    let target = null, side = 0, best = Infinity;
    for (const c of $$(".well-card[data-well]", d.grid)) {
      if (c === d.card || c.hidden) continue;
      const r = c.getBoundingClientRect();
      const nx = Math.max(r.left, Math.min(x, r.right));
      const ny = Math.max(r.top, Math.min(y, r.bottom));
      const dist = Math.hypot(x - nx, y - ny);
      if (dist < best) {
        best = dist;
        target = c;
        const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        const inRowBand = y >= r.top + r.height * .25 && y <= r.bottom - r.height * .25;
        side = (inRowBand ? x > cx : y > cy) ? 1 : 0;
      }
    }
    if (!target || best > 140) return null;
    return { target, side };
  }
  function createCareGhost(card, rect, grid) {
    const ghost = card.cloneNode(true);
    ghost.classList.remove("is-lifting", "is-dragging", "care-drag-source", "care-drop-before", "care-drop-after");
    ghost.classList.add("care-drag-ghost");
    ["id", "data-well", "aria-labelledby"].forEach((name) => ghost.removeAttribute(name));
    ghost.querySelectorAll("[id]").forEach((node) => node.removeAttribute("id"));
    ghost.querySelectorAll("[data-care-drag]").forEach((node) => node.removeAttribute("data-care-drag"));
    ghost.setAttribute("aria-hidden", "true");
    ghost.setAttribute("inert", "");
    ghost.style.boxSizing = "border-box";
    ghost.style.width = rect.width + "px";
    ghost.style.height = rect.height + "px";
    ghost.style.left = "0";
    ghost.style.top = "0";
    ghost.style.transform = "translate3d(" + rect.left + "px," + rect.top + "px,0) scale(1.015)";
    (grid.closest("#wellness, #todayCareMirror") || document.body).appendChild(ghost);
    return ghost;
  }
  function clearCareDrag() {
    const d = careDrag;
    if (!d) return;
    ["pointermove", "pointerup", "pointercancel"].forEach((ev) => d.grip.removeEventListener(ev, d.handlers[ev]));
    if (d.handlers.keydown) document.removeEventListener("keydown", d.handlers.keydown, true);
    try { d.grip.releasePointerCapture(d.pointerId); } catch (err) {}
    if (d.ghost) d.ghost.remove();
    careDropMark(d, null, 0);
    d.card.classList.remove("is-lifting", "is-dragging", "care-drag-source");
    d.card.style.transform = "";
    document.documentElement.classList.remove("care-dragging");
    careDrag = null;
  }
  function onCareGripDown(e) {
    if (e.button !== undefined && e.button > 0) return;
    const grip = e.target instanceof Element ? e.target.closest("[data-care-drag]") : null;
    if (!grip) return;
    const card = grip.closest(".well-card[data-well]");
    const grid = $("#wellnessGrid");
    if (!card || !grid || card.hidden) return;
    e.preventDefault();
    clearCareDrag();
    const handlers = {};
    careDrag = { id: card.dataset.well, card, grip, grid, startX: e.clientX, startY: e.clientY, pointerId: e.pointerId, moved: false, handlers, ghost: null, dropTarget: null, dropSide: 0 };
    card.classList.add("is-lifting");
    try { grip.setPointerCapture(e.pointerId); } catch (err) {}
    handlers.pointermove = onCareGripMove;
    handlers.pointerup = onCareGripEnd;
    handlers.pointercancel = onCareGripEnd;
    handlers.keydown = (ev) => {
      if (ev.key !== "Escape" || !careDrag) return;
      ev.preventDefault();
      ev.stopPropagation();
      onCareGripEnd({ type: "pointercancel" });
    };
    Object.keys(handlers).forEach((ev) => {
      if (ev === "keydown") document.addEventListener(ev, handlers[ev], true);
      else grip.addEventListener(ev, handlers[ev]);
    });
  }
  function onCareGripMove(e) {
    const d = careDrag;
    if (!d) return;
    const dx = e.clientX - d.startX, dy = e.clientY - d.startY;
    if (!d.moved && Math.hypot(dx, dy) < 6) return;
    if (!d.moved) {
      d.moved = true;
      d.startRect = d.card.getBoundingClientRect();
      d.ghost = createCareGhost(d.card, d.startRect, d.grid);
      d.card.classList.add("care-drag-source");
      document.documentElement.classList.add("care-dragging");
    }
    e.preventDefault();
    d.ghost.style.transform = "translate3d(" + (d.startRect.left + dx).toFixed(1) + "px," + (d.startRect.top + dy).toFixed(1) + "px,0) scale(1.015)";
    const drop = careDropTarget(d, e.clientX, e.clientY);
    careDropMark(d, drop?.target || null, drop?.side || 0);
  }
  function onCareGripEnd(e) {
    const d = careDrag;
    if (!d) return;
    const cancelled = !e || e.type === "pointercancel";
    const moved = d.moved, id = d.id, card = d.card;
    const target = d.dropTarget, side = d.dropSide;
    const ghostRect = d.ghost ? d.ghost.getBoundingClientRect() : null;
    clearCareDrag();
    if (!moved) return;
    const w = wellState();
    const cfg = careCfg(w);
    let changed = false;
    if (!cancelled && target) {
      const order = careOrderWith(cfg, id, target.dataset.well, side);
      if (order && order.join(",") !== cfg.order.join(",")) {
        cfg.order = order;
        changed = true;
      }
    }
    if (!changed) return;
    applyCareLayout(w, true, card);
    persist();
    if (ghostRect && card.animate && !prefersReduced()) {
      const now = card.getBoundingClientRect();
      const tx = ghostRect.left - now.left, ty = ghostRect.top - now.top;
      card.animate([
        { transform: "translate(" + tx + "px," + ty + "px) scale(1.015)" },
        { transform: "translate(0,0) scale(1)" }
      ], { duration: 240, easing: "cubic-bezier(.2,.8,.2,1)" });
    }
    const visible = careVisibleIds(w);
    const pos = visible.indexOf(id) + 1;
    toast("“" + careLabel(id, w) + "” moved to " + pos + " of " + visible.length + ".");
    if (!$("#careModal").hidden) renderCareModal();
  }
  function onCareGripKey(e) {
    const grip = e.target instanceof Element ? e.target.closest("[data-care-drag]") : null;
    if (!grip) return;
    const card = grip.closest(".well-card[data-well]");
    if (!card) return;
    const dir = (e.key === "ArrowLeft" || e.key === "ArrowUp") ? -1 : (e.key === "ArrowRight" || e.key === "ArrowDown") ? 1 : 0;
    if (!dir) return;
    e.preventDefault();
    const id = card.dataset.well;
    careMove(id, dir);
    const again = $('.well-card[data-well="' + cssEscape(id) + '"] [data-care-drag]');
    if (again) again.focus({ preventScroll: true });
  }

  /* ---------- sleep + water pointer interactions ---------- */
  let sleepDrag = null;
  let sleepClockFeedback;
  function selectSleepHand(clock, which) {
    clock.dataset.activeHand = which;
    $$("[data-sleep-select]").forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.sleepSelect === which));
    });
    $$('[data-sleep-handle]', clock).forEach((hand) => {
      hand.classList.toggle("is-selected", hand.dataset.sleepHandle === which);
    });
  }
  function playSleepClockFeedback(clock) {
    const dial = $(".sleep-dial", clock);
    if (!dial?.animate) return;
    sleepClockFeedback?.cancel();
    const light = { filter: "brightness(1.12) drop-shadow(0 0 3px var(--accent-soft))" };
    const frames = prefersReduced()
      ? [{ filter: "none" }, light, { filter: "none" }]
      : [{ transform: "none", filter: "none" },
        { transform: "rotate(-4deg) scale(.98)", ...light },
        { transform: "rotate(2deg)", filter: "none" },
        { transform: "none", filter: "none" }];
    sleepClockFeedback = dial.animate(frames, { duration: 360, easing: "ease-out", id: "sleep-clock-feedback" });
  }
  function dialTimeFromEvent(clock, e) {
    const r = clock.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    let deg = Math.atan2(dx, -dy) * 180 / Math.PI;
    if (deg < 0) deg += 360;
    return Math.round((deg / 360) * 1440 / 5) * 5 % 1440;
  }
  function onSleepPointerDown(e) {
    const clock = e.target instanceof Element ? e.target.closest("#sleepClock") : null;
    if (!clock || sleepDrag || e.target.closest(".sleep-clock-touch") || e.button > 0) return;
    sleepClockFeedback?.cancel();
    const handleEl = e.target instanceof Element ? e.target.closest("[data-sleep-handle]") : null;
    const w = wellState();
    const s = w.sleepSheet;
    let which = handleEl?.dataset.sleepHandle || clock.dataset.activeHand;
    if (!which) {
      const t = dialTimeFromEvent(clock, e);
      const db = Math.abs(((t - s.bed + 720 + 1440) % 1440) - 720);
      const dw = Math.abs(((t - s.wake + 720 + 1440) % 1440) - 720);
      which = db <= dw ? "bed" : "wake";
    }
    e.preventDefault();
    // A drag is one edit: keep the pre-drag snapshot so Undo restores the whole gesture.
    clearTimeout(sleepSaveTimer); sleepSaveTimer = null;
    sleepDrag = { which, clock, pointerId: e.pointerId, snap: snapshotState(), moved: false };
    clock.classList.add("is-dragging");
    selectSleepHand(clock, which);
    const active = which === "bed" ? $("#sleepBedHandle") : $("#sleepWakeHandle");
    if (active && active.focus) active.focus({ preventScroll: true });
    try { clock.setPointerCapture(e.pointerId); } catch (err) {}
    if (!handleEl) {
      const v = dialTimeFromEvent(clock, e);
      if ((which === "bed" ? s.bed : s.wake) !== v) { sleepDrag.moved = true; setSleepHandle(which, v, {}); }
    }
  }
  function onSleepPointerMove(e) {
    if (!sleepDrag || (e.pointerId !== undefined && e.pointerId !== sleepDrag.pointerId)) return;
    const v = dialTimeFromEvent(sleepDrag.clock, e);
    const s = wellState().sleepSheet;
    if ((sleepDrag.which === "bed" ? s.bed : s.wake) === v) return;
    sleepDrag.moved = true;
    setSleepHandle(sleepDrag.which, v, {});
  }
  function onSleepPointerUp(e) {
    if (!sleepDrag || (e && e.pointerId !== undefined && e.pointerId !== sleepDrag.pointerId)) return;
    const drag = sleepDrag;
    drag.clock.classList.remove("is-dragging");
    sleepDrag = null;
    if (drag.moved) queueSleepSave(drag.snap, 0);
    else renderSleep(wellState());
    if (e?.type === "pointerup") playSleepClockFeedback(drag.clock);
  }
  function onSleepHandleKey(e) {
    const handle = e.target instanceof Element ? e.target.closest("[data-sleep-handle]") : null;
    if (!handle) return;
    const which = handle.dataset.sleepHandle;
    const s = wellState().sleepSheet;
    const step = e.shiftKey ? 60 : 15;
    let delta = 0;
    if (e.key === "ArrowRight" || e.key === "ArrowUp") delta = step;
    else if (e.key === "ArrowLeft" || e.key === "ArrowDown") delta = -step;
    else if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      const target = e.key === "Home" ? 0 : 1425;
      setSleepHandle(which, target, { queue: true, snap: snapshotState(), delay: 420 });
      return;
    }
    if (!delta) return;
    e.preventDefault();
    setSleepHandle(which, (which === "bed" ? s.bed : s.wake) + delta, { queue: true, snap: snapshotState(), delay: 420 });
  }

  /* ---------- delegated wellness events ---------- */
  function onWellnessClick(e, t) {
    const custBtn = t.closest('[data-action="customize-care"]');
    if (custBtn) {
      openCareModal();
      if (custBtn.dataset.careTab === "basics") {
        const row = $('#careList [data-care-row="basics"]');
        if (row && row.scrollIntoView) row.scrollIntoView({ block: "center" });
        const vis = $('#careList [data-care-vis="basics"]');
        if (vis) vis.focus({ preventScroll: true });
      }
      return true;
    }
    const wellAdd = t.closest("[data-well-add]");
    if (wellAdd) {
      const card = wellAdd.closest("[data-well]");
      if (card) {
        const kind = card.dataset.well;
        const amt = Number(wellAdd.dataset.wellAdd) || 0;
        if (kind === "water") logWater(amt, wellAdd, { src: wellAdd.id === "waterGlass" ? "tap" : "chip" });
        else if (kind === "protein") logProteinActive(amt, wellAdd);
      }
      return true;
    }
    const logDel = t.closest("[data-log-del]");
    if (logDel) {
      const [kind, id] = String(logDel.dataset.logDel).split(":");
      if (kind === "water") deleteWaterLog(id);
      else if (kind === "sleep") deleteSleepLog(id);
      else if (kind === "mood") deleteMoodLog(id);
      else if (kind === "checkin") deleteCheckinLog(id);
      else deleteNutrientLog(kind, id);
      return true;
    }
    if (t.closest("#waterUndo")) { undoWater(); return true; }
    if (t.closest("#proteinUndo")) { undoFood(); return true; }
    const wellReset = t.closest("[data-well-reset]");
    if (wellReset) {
      const kind = wellReset.dataset.wellReset;
      if (kind === "sleep") deleteAllSleep();
      else resetWellness(kind);
      return true;
    }
    const metricBtn = t.closest("[data-protein-metric]");
    if (metricBtn) { setProteinMetric(metricBtn.dataset.proteinMetric); return true; }
    const moodBtn = t.closest("[data-well-mood]");
    if (moodBtn) { setMood(Number(moodBtn.dataset.wellMood)); return true; }
    const moodTag = t.closest("[data-mood-tag]");
    if (moodTag) { toggleMoodTag(moodTag.dataset.moodTag); return true; }
    if (t.closest("#moodSave")) { saveMood(); return true; }
    const sleepOpen = t.closest("[data-sleep-open]");
    if (sleepOpen) {
      const pop = $("#napPopover"), toggle = $("#napToggle");
      if (pop) pop.hidden = true;
      if (toggle) toggle.setAttribute("aria-expanded", "false");
      goToPage("sleep");
      return true;
    }
    if (t.closest("[data-sleep-back]")) { goToPage("care"); return true; }
    if (t.closest("#napToggle")) { toggleNapPopover(); return true; }
    if (t.closest("#napClose")) { toggleNapPopover(false); return true; }
    const napDel = t.closest("[data-nap-del]");
    if (napDel) { deleteNap(napDel.dataset.napDel); return true; }
    const sleepEdit = t.closest("[data-sleep-edit]");
    if (sleepEdit) {
      const date = sleepEdit.dataset.sleepEdit;
      loadSleepEditor(date);
      const bed = $("#sleepPageBed");
      if (bed) { bed.scrollIntoView({ behavior: prefersReduced() ? "auto" : "smooth", block: "center" }); bed.focus({ preventScroll: true }); }
      return true;
    }
    if (t.closest("#sleepPageDelete")) {
      const rec = wellState().logs.sleep.filter((e) => e.date === sleepEditorDate).at(-1);
      if (rec) deleteSleepLog(rec.id);
      return true;
    }
    const pageQuality = t.closest("[data-sleep-page-quality]");
    if (pageQuality) {
      const v = Number(pageQuality.dataset.sleepPageQuality);
      const before = snapshotState();
      sleepEditorQuality = sleepEditorQuality === v ? 0 : v;
      queueEditorSave(before, 0);
      return true;
    }
    const basicBtn = t.closest("[data-well-basic]");
    if (basicBtn) { toggleBasic(basicBtn.dataset.wellBasic); return true; }
    const cYes = t.closest("[data-custom-yes]");
    if (cYes) {
      const w = wellState();
      const def = careCfg(w).custom.find((d) => d.id === cYes.dataset.customYes);
      if (def) bumpCustomValue(def.id, !customValue(w, def), { toast: "“" + def.title + "” " + (!customValue(w, def) ? "ticked for today." : "unticked.") });
      return true;
    }
    const cAdd = t.closest("[data-custom-add]");
    if (cAdd) { customAdd(cAdd.dataset.customAdd, Number(cAdd.dataset.amount)); return true; }
    const cRate = t.closest("[data-custom-rate]");
    if (cRate) {
      const w = wellState();
      const def = careCfg(w).custom.find((d) => d.id === cRate.dataset.customRate);
      if (def) {
        const v = Number(cRate.dataset.rate);
        const next = Number(customValue(w, def)) === v ? 0 : v;
        bumpCustomValue(def.id, next, { toast: next ? "“" + def.title + "” rated " + next + " of 5." : "“" + def.title + "” rating cleared." });
      }
      return true;
    }
    const cReset = t.closest("[data-custom-reset]");
    if (cReset) { resetCustom(cReset.dataset.customReset); return true; }
    const cTag = t.closest("[data-checkin-tag]");
    if (cTag) { toggleCheckinTag(cTag.dataset.checkinTag); return true; }
    if (t.closest("#checkinSave")) { saveCheckin(); return true; }
    // customisation panel
    if (t.closest("#careResetBtn")) { careResetDefaults(); return true; }
    const careUp = t.closest("[data-care-up]");
    if (careUp) { careMove(careUp.dataset.careUp, -1); return true; }
    const careDown = t.closest("[data-care-down]");
    if (careDown) { careMove(careDown.dataset.careDown, 1); return true; }
    const careDel = t.closest("[data-care-custom-del]");
    if (careDel) { careDeleteCustomTracker(careDel.dataset.careCustomDel); return true; }
    return false;
  }
  function resetWellness(kind) {
    const w = wellState();
    const snap = snapshotState();
    let label = "";
    if (kind === "water") { w.water = 0; w.logs.water = w.logs.water.filter((entry) => entry.date !== planDateKey()); }
    else if (kind === "protein") {
      const m = proteinMetric(w);
      if (m === "protein") { w.protein = 0; w.logs.protein = w.logs.protein.filter((entry) => entry.date !== planDateKey()); }
      else { w.nutrients[m] = 0; w.logs[m] = w.logs[m].filter((entry) => entry.date !== planDateKey()); }
    } else if (kind === "move") { w.move = 0; w.logs.move = []; }
    else return;
    const undo = kind === "water" ? pushWaterUndo(undoSnapshot(snap)) : kind === "protein" ? pushFoodUndo(undoSnapshot(snap)) : null;
    persist();
    renderWellness();
    if (!label) label = kind === "water" ? "Water log cleared." : kind === "protein" ? "Nutrient log cleared." : "Run history cleared.";
    toast(label, undo || undoSnapshot(snap));
  }
  function deleteAllSleep() {
    const w = wellState();
    if (!w.sleep && !w.logs.sleep.length && !(w.logs.naps || []).length) return;
    if (!window.confirm("Clear this profile’s entire sleep history, including naps?")) return;
    const snap = snapshotState();
    w.sleep = 0;
    w.logs.sleep = [];
    w.logs.naps = [];
    w.sleepSheet = sleepDefaults(planDateKey());
    resetSleepDraft(false);
    persist();
    renderWellness();
    toast("Sleep history cleared.", undoSnapshot(snap));
  }
  // Kept as a thin alias so older palette/quick actions still work.
  function logWellness(kind, delta, originEl) {
    if (kind === "water") logWater(delta, originEl);
    else if (kind === "protein") logProteinActive(delta, originEl);
  }

  function clearWellnessError(kind) {
    const map = { water: ["#waterError", "#waterEntry", "#waterInput"], protein: ["#proteinError", "#proteinEntry", "#proteinInput"] };
    const els = map[kind];
    if (!els) return;
    const err = $(els[0]); const entry = $(els[1]); const input = $(els[2]);
    if (err) err.hidden = true;
    if (entry) entry.classList.remove("is-invalid");
    if (input) input.classList.remove("is-invalid");
  }
  function showWellnessError(kind, message, input) {
    const map = { water: ["#waterError", "#waterEntry"], protein: ["#proteinError", "#proteinEntry"] };
    const els = map[kind];
    if (!els) return;
    const err = $(els[0]); const entry = $(els[1]);
    if (err) { err.textContent = message; err.hidden = false; }
    if (entry) entry.classList.add("is-invalid");
    if (input) input.focus({ preventScroll: true });
  }
  function onWellnessSubmit(e) {
    const form = e.target instanceof Element ? e.target.closest("[data-well-form]") : null;
    if (!form) return;
    e.preventDefault();
    const kind = form.dataset.wellForm;
    const input = form.querySelector('input[name="amount"]');
    if (!input) return;
    const raw = input.value.trim();
    const isWater = kind === "water";
    const w = wellState();
    const metric = isWater ? "water" : proteinMetric(w);
    const unit = isWater ? "ml" : NUTRIENTS[metric].unit;
    const maxOne = isWater ? 3000 : metric === "calories" ? 2000 : metric === "calcium" ? 3000 : 300;
    const copy = isWater
      ? { empty: "Enter how much water — even 150 ml counts.", pos: "Enter a positive number of millilitres.", big: "That’s a lot for one entry — try 3,000 ml or less." }
      : { empty: "Enter an amount — even a small one counts.", pos: "Enter a positive number of " + (unit === "g" ? "grams" : unit === "kcal" ? "kilocalories" : "milligrams"), big: unit === "g" ? "Let’s keep one entry under 300 g." : unit === "kcal" ? "Let’s keep one entry at 2,000 kcal or less." : "Let’s keep one entry at 3,000 or less." };
    clearWellnessError(kind);
    if (!raw) { showWellnessError(kind, copy.empty, input); return; }
    const num = Number(raw);
    if (!Number.isFinite(num) || num <= 0) { showWellnessError(kind, copy.pos, input); return; }
    if (num > maxOne) { showWellnessError(kind, copy.big, input); return; }
    const amount = Math.max(1, Math.round(num));
    input.value = "";
    if (isWater) logWater(amount, form, { src: "custom" }); else logProteinActive(amount, form);
  }

  // One-time delegated bindings for the care widgets (pointer, input, change, keydown, submit).
  let careBound = false;
  function bindWellness() {
    if (careBound) return;
    careBound = true;
    const glass = $("#waterGlass");
    if (glass) {
      glass.addEventListener("pointermove", onGlassPointerMove);
      glass.addEventListener("pointerdown", onGlassPointerMove);
      glass.addEventListener("pointerleave", onGlassPointerLeave);
      glass.addEventListener("pointercancel", onGlassPointerLeave);
    }
    const clock = $("#sleepClock");
    if (clock) {
      $(".sleep-clock-touch", clock)?.addEventListener("click", () => playSleepClockFeedback(clock));
      $$("[data-sleep-select]").forEach((button) => {
        button.addEventListener("click", () => {
          const which = button.dataset.sleepSelect;
          selectSleepHand(clock, which);
          $(`[data-sleep-handle="${which}"]`, clock)?.focus({ preventScroll: true });
        });
      });
      clock.addEventListener("pointerdown", onSleepPointerDown);
      clock.addEventListener("pointermove", onSleepPointerMove);
      clock.addEventListener("pointerup", onSleepPointerUp);
      clock.addEventListener("pointercancel", onSleepPointerUp);
    }
    document.addEventListener("pointerdown", onCareGripDown);
    document.addEventListener("keydown", (e) => { if (e.target instanceof Element && e.target.closest("[data-sleep-handle]")) onSleepHandleKey(e); if (e.target instanceof Element && e.target.closest("[data-care-drag]")) onCareGripKey(e); });
    document.addEventListener("keydown", (e) => {
      // roving arrow keys inside the mood radiogroup
      const pill = e.target instanceof Element ? e.target.closest(".mood-pill") : null;
      if (!pill || !/^Arrow(Left|Right|Up|Down)$/.test(e.key)) return;
      e.preventDefault();
      const pills = $$(".well-mood .mood-pill");
      const i = pills.indexOf(pill);
      const next = pills[(i + (/Right|Down/.test(e.key) ? 1 : pills.length - 1)) % pills.length];
      const v = Number(next.dataset.wellMood);
      setMood(v);
      next.focus({ preventScroll: true });
    });
    document.addEventListener("submit", (e) => {
      if (!(e.target instanceof Element)) return;
      else if (e.target.id === "careCustomForm") { e.preventDefault(); careAddCustomTracker(); }
      else if (e.target.id === "napForm") {
        e.preventDefault();
        const { entry, error } = addNap({ date: planDateKey(), start: timeToMins($("#napStart")?.value), end: timeToMins($("#napEnd")?.value) });
        setNapError("#napError", error);
        if (entry) updateNapMeta();
      } else if (e.target.id === "sleepNapForm") { e.preventDefault(); submitSleepNap(); }
      else if (e.target.id === "sleepEditorForm") e.preventDefault();
    });
    document.addEventListener("input", (e) => {
      const el = e.target;
      if (!(el instanceof Element)) return;
      if (el.id === "checkinStress" || el.id === "checkinComfort") { updateCheckinLabels(); return; }
      if (el.dataset.customSlider) {
        const id = el.dataset.customSlider;
        const w = wellState();
        w.customValues[id] = Number(el.value);
        const sum = document.querySelector('[data-custom-summary="' + cssEscape(id) + '"]');
        const def = careCfg(w).custom.find((d) => d.id === id);
        if (sum && def) sum.textContent = customSummary(w, def);
        return;
      }
      if (el.dataset.customNotes) {
        const w = wellState();
        w.customValues[el.dataset.customNotes] = el.value.slice(0, 280);
        clearTimeout(el._saveT);
        el._saveT = setTimeout(() => { persist(); renderWellness(); }, 260);
        return;
      }
      if (el.id === "sleepBedInput" || el.id === "sleepWakeInput") { onDashboardSleepTime(el.id === "sleepBedInput" ? "bed" : "wake", el.value, false); return; }
      if (el.id === "napStart" || el.id === "napEnd") { updateNapMeta($("#napError")); return; }
      if (el.id === "sleepNapStart" || el.id === "sleepNapEnd") { updateSleepNapMeta(); clearNapPageError(); return; }
      if (el.id === "sleepPageBed" || el.id === "sleepPageWake" || el.id === "sleepPageAwake" || el.id === "sleepPageNotes") { onEditorFieldInput(false); return; }
      if (el.id === "moodNote" || el.id === "checkinNote") return;
    });
    document.addEventListener("change", (e) => {
      const el = e.target;
      if (!(el instanceof Element)) return;
      if (el.dataset.customSlider) { const w = wellState(); w.customValues[el.dataset.customSlider] = Number(el.value); persist(); renderWellness(); return; }
      if (el.dataset.customNotes) { persist(); renderWellness(); return; }
      if (el.id === "sleepBedInput" || el.id === "sleepWakeInput") {
        onDashboardSleepTime(el.id === "sleepBedInput" ? "bed" : "wake", el.value, true);
        return;
      }
      if (el.id === "napStart" || el.id === "napEnd") { updateNapMeta($("#napError")); return; }
      if (el.id === "sleepNapStart" || el.id === "sleepNapEnd") { updateSleepNapMeta(); clearNapPageError(); return; }
      if (el.id === "sleepNapDate") {
        clearNapPageError();
        if (!validPlanDate(el.value) || el.value > planDateKey()) el.value = planDateKey();
        return;
      }
      if (el.id === "sleepPageDate") {
        const today = planDateKey();
        if (validPlanDate(el.value) && el.value <= today) loadSleepEditor(el.value);
        else { el.value = sleepEditorDate || today; loadSleepEditor(el.value); }
        return;
      }
      if (el.id === "sleepPageBed" || el.id === "sleepPageWake" || el.id === "sleepPageAwake" || el.id === "sleepPageNotes") {
        onEditorFieldInput(true);
        return;
      }
      // customisation panel
      if (el.dataset.careVis) { careToggle(el.dataset.careVis, el.checked); return; }
      if (el.dataset.careSize) { careSetSize(el.dataset.careSize, el.value); return; }
      if (el.dataset.careShare) {
        const w = wellState();
        const on = el.checked;
        careCfg(w).share[el.dataset.careShare] = on;
        persist();
        renderShared(w);
        toast(on ? CARE_SHARE_LABELS[el.dataset.careShare] + " will be visible to " + PROFILES[state.view === "poppy" ? "tany" : "poppy"].name + " on their page. You can untick this any time." : CARE_SHARE_LABELS[el.dataset.careShare] + " is no longer shared.");
        return;
      }
      if (el.dataset.careTarget) {
        careSetTarget(el.dataset.careTarget, el.value);
        const fresh = document.querySelector('[data-care-target="' + el.dataset.careTarget + '"]');
        if (fresh) fresh.focus({ preventScroll: true });
        return;
      }
      if (el.id === "careCustomType") {
        const t = el.value;
        const unit = $("#careCustomUnit"); const target = $("#careCustomTarget");
        if (unit) { unit.disabled = (t === "yesno" || t === "notes" || t === "rating" || t === "slider"); if (t === "duration" && !unit.value) unit.placeholder = "min (default)"; else if (t === "quantity") unit.placeholder = "e.g. cups"; else unit.placeholder = "optional"; }
        if (target) target.disabled = (t === "yesno" || t === "notes" || t === "rating" || t === "slider");
        return;
      }
    });
  }


  /* ---------- Adding / removing anchors ---------- */
  function openAddRitual() {
    addKind = "ritual";
    renderRituals();
    const slot = $("#ritualAdd");
    const input = slot ? $('input[name="title"]', slot) : null;
    if (slot && slot.scrollIntoView) slot.scrollIntoView({ block: "nearest", behavior: prefersReduced() ? "auto" : "smooth" });
    if (input) requestAnimationFrame(() => input.focus({ preventScroll: true }));
  }

  function closeAddRitual(refocus) {
    if (!addKind) return;
    addKind = null;
    renderRituals();
    if (refocus) {
      const btn = $("[data-add-ritual]");
      if (btn) requestAnimationFrame(() => btn.focus({ preventScroll: true }));
    }
  }

  function onAddRitualSubmit(e) {
    const form = e.target instanceof Element ? e.target.closest("[data-add-form]") : null;
    if (!form) return;
    e.preventDefault();
    const titleEl = form.querySelector('[name="title"]');
    const metaEl = form.querySelector('[name="meta"]');
    const iconEl = form.querySelector('input[name="icon"]:checked');
    const title = cleanText(titleEl.value, 58);
    const meta = cleanText(metaEl ? metaEl.value : "", 80);
    const err = $("[data-add-error]", form);
    const showErr = (msg) => {
      if (err) { err.textContent = msg; err.hidden = false; }
      titleEl.classList.remove("is-invalid");
      void titleEl.offsetWidth;
      titleEl.classList.add("is-invalid");
      titleEl.focus({ preventScroll: true });
    };
    titleEl.classList.remove("is-invalid");
    if (err) err.hidden = true;
    if (!title) { showErr("Give it a name — even “slow coffee” works."); return; }
    const list = state.rituals[state.view];
    if (list.length >= MAX_RITUALS) { showErr("That is plenty for one day — remove one first."); return; }
    const id = "r-" + state.view + "-" + Date.now().toString(36) + Math.floor(Math.random() * 900 + 100);
    const item = { id, title, meta, icon: iconEl && isIconName(iconEl.value) ? iconEl.value : "i-sparkles", week: null };
    const snap = snapshotState();
    list.push(item);
    addKind = null;
    persist();
    renderRituals();
    toast("“" + title + "” added to your anchors.", undoSnapshot(snap));
    requestAnimationFrame(() => {
      const row = $(`.check-row[data-id="${cssEscape(id)}"]`);
      if (row) row.focus({ preventScroll: true });
    });
  }

  function deleteRitual(id) {
    const list = state.rituals[state.view] || [];
    const item = list.find((r) => r.id === id);
    if (!item) return;
    const snap = snapshotState();
    state.rituals[state.view] = list.filter((r) => r.id !== id);
    delete state.checks.rituals[state.view][id];
    persist();
    renderRituals();
    toast("“" + item.title + "” removed.", undoSnapshot(snap));
  }

  function syncSettingsCards() {
    const gentle = $("#gentleToggle");
    if (gentle) gentle.checked = !!state.reduceMotion;
  }

  /* ---------- Timeline data (base events + inline edits + custom plans) ---------- */
  function effectiveEvents() {
    const edits = state.edits || {};
    const raw = state.customEvents || [];
    return raw.map((e, order) => {
      const ed = edits[e.id] || {};
      const part = e.owner === "split" && e.parts && e.parts[state.view] ? e.parts[state.view] : null;
      // On split plans the title and note belong to the owner's half only;
      // time and length are shared.
      const halfEd = e.owner === "split" && ed.parts && ed.parts[state.view] ? ed.parts[state.view] : null;
      const editedTitle = halfEd ? halfEd.title : ed.title;
      const editedNote = halfEd ? halfEd.note : ed.note;
      const baseTitle = part ? part.title : e.title;
      const baseNote = part ? (part.meta || "") : (e.meta || "");
      return Object.assign({}, e, {
        title: typeof editedTitle === "string" && editedTitle.trim() ? editedTitle : baseTitle,
        baseTitle,
        time: ed.time || e.time,
        dur: ed.dur || e.dur || "30 min",
        meta: editedNote != null ? editedNote : baseNote,
        baseNote,
        icon: e.icon || "i-sparkles",
        custom: !!e.custom,
        _order: order
      });
    });
  }

  const allEvents = () => effectiveEvents().sort((a, b) => a.time.localeCompare(b.time) || a._order - b._order);
  // Each page is personal: shared plans + the owner's own plans. Split plans
  // appear once, as that owner's half. The partner's own plans never show.
  const eventBelongs = (e, view) => e.owner === "us" || e.owner === "split" || e.owner === view;
  const visibleEvents = (date = planDateKey()) => allEvents().filter((e) => e.date === date && eventBelongs(e, state.view));
  const eventTitle = (e) => (e ? e.title : "");
  const nextEvent = () => visibleEvents().find((e) => !eventDone(e.id)) || null;

  function setEventTime(id, time) {
    const plan = state.customEvents.find((e) => e.id === id);
    if (plan) plan.time = time;
  }

  function ownerStack() {
    const p = persona();
    return `<span class="avatar-stack" title="${esc(p.name)}"><img src="${p.avatar}" alt=""></span>`;
  }

  function eventKindHtml(e) {
    const shared = e.owner === "us";
    const who = shared ? "Shared plan" : e.owner === "split" ? "Shared plan · your half" : "Just for " + persona().name;
    return `<span class="tl-kind ${shared ? "is-shared" : "is-personal"}" role="img" aria-label="${esc(who)}" title="${esc(who)}"><i></i><i></i></span>`;
  }

  function nowLineHtml(time) {
    return `<div class="tl-now" aria-hidden="true">
      <span class="now-time">Now</span>
      <span class="now-rail"><span class="now-dot"></span></span>
      <span class="now-line"><span>${time}</span></span>
    </div>`;
  }

  function durationOptions(current) {
    const list = DURATIONS.slice();
    if (current && list.indexOf(current) < 0) list.push(current);
    return list.map((d) => `<option value="${esc(d)}"${d === current ? " selected" : ""}>${esc(d)}</option>`).join("");
  }

  function detailsInnerHtml(e, isEditing) {
    const id = e.id;
    if (isEditing) {
      return `<form class="tl-edit-form" data-edit-form="${esc(id)}" novalidate>
        <div class="tl-edit-grid">
          <label class="tl-field tl-field-wide"><span>Title</span><input type="text" name="title" maxlength="80" value="${esc(e.title)}" autocomplete="off" /></label>
          <label class="tl-field"><span>Time</span><input type="time" name="time" value="${esc(e.time)}" /></label>
          <label class="tl-field"><span>Length</span><select name="dur">${durationOptions(e.dur)}</select></label>
          <label class="tl-field tl-field-wide"><span>Note <em>optional</em></span><input type="text" name="note" maxlength="160" value="${esc(e.meta || "")}" placeholder="Optional note" autocomplete="off" /></label>
        </div>
        <p class="tl-edit-error" data-edit-error hidden></p>
        <div class="tl-edit-actions">
          <button class="btn btn-quiet btn-mini" type="button" data-edit-cancel="${esc(id)}">Cancel</button>
          <button class="btn btn-primary btn-mini" type="submit">Save changes</button>
        </div>
      </form>`;
    }
    const kindLabel = e.owner === "us" ? "Together" : e.owner === "split" ? persona().name + "’s half" : "Just for " + persona().name;
    const note = e.meta ? `<p class="tl-note">${esc(e.meta)}</p>` : "";
    return `${note}
      <div class="tl-detail-row">
        <span class="tl-detail-chip">${esc(e.time)}</span>
        <span class="tl-detail-chip">${esc(e.dur || "30 min")}</span>
        <span class="tl-detail-chip">${esc(kindLabel)}</span>
        <span class="tl-detail-actions">
          <button class="btn btn-quiet btn-mini" type="button" data-edit-start="${esc(id)}">${icon("i-pen")}<span>Edit details</span></button>
        </span>
      </div>`;
  }

  // Every row belongs to the page owner, so only their avatar is shown.
  function eventRowHtml(e, index, next) {
    const id = e.id;
    const done = eventDone(id);
    const isNext = !!next && next.id === id && !done;
    const split = e.owner === "split";
    const shared = e.owner === "us";
    const isEditing = editingId === id;
    const isOpen = isEditing || expanded.has(id);
    const title = e.title;
    const badges = isNext ? `<span class="tl-badge">Up next</span>` : "";
    const cls = ["tl-row", done ? "is-done" : "", isNext ? "is-next is-current" : "", split ? "is-split" : "", shared ? "is-shared" : "is-personal", isOpen ? "is-expanded" : "", isEditing ? "is-editing" : ""].filter(Boolean).join(" ");
    return `<article class="${cls}" data-event="${esc(id)}" data-owner="${esc(e.owner)}" style="--i:${index}">
      <div class="tl-time"><span class="tl-clock">${esc(e.time)}</span><span class="tl-dur">${esc(e.dur || "30 min")}</span></div>
      <div class="tl-rail" aria-hidden="true"><span class="tl-node">${icon("i-check")}</span></div>
      <div class="tl-body">
        <div class="tl-main">
          <span class="tl-icon">${icon(e.icon || "i-sparkles")}</span>
          <div class="tl-text">
            <h3><button class="tl-title-btn" type="button" data-expand="${esc(id)}" aria-expanded="${isOpen ? "true" : "false"}" aria-controls="details-${esc(id)}">${esc(title)}</button>${badges}</h3>
          </div>
          <div class="tl-side">
            ${eventKindHtml(e)}
            ${ownerStack()}
            <button class="tl-grip" type="button" draggable="true" data-grip="${esc(id)}" aria-label="Reorder ${esc(title)}. Drag to a new time, or press Alt with Arrow Up or Down." title="Drag to reschedule">${icon("i-grip")}</button>
            <div class="tl-actions">
              <button class="tl-act tl-expand" type="button" data-expand="${esc(id)}" aria-expanded="${isOpen ? "true" : "false"}" aria-controls="details-${esc(id)}" aria-label="${isOpen ? "Hide" : "Show"} details for ${esc(title)}" title="${isOpen ? "Hide" : "Show"} details">${icon(isOpen ? "i-chevron-up" : "i-chevron-down")}</button>
              <button class="tl-act tl-edit" type="button" data-edit-start="${esc(id)}" aria-label="Edit ${esc(title)}" title="Edit details">${icon("i-pen")}</button>
              ${e.custom ? `<button class="tl-act tl-delete" type="button" data-delete="${esc(id)}" aria-label="Remove ${esc(title)} from this day" title="Remove plan">${icon("i-trash")}</button>` : ""}
              <button class="tl-act tl-more" type="button" data-menu-event="${esc(id)}" aria-haspopup="menu" aria-expanded="false" aria-label="More options for ${esc(title)}" title="More options">${icon("i-more")}</button>
            </div>
            <button class="tick${done ? " is-on" : ""}" type="button" data-toggle-event="${esc(id)}" aria-pressed="${done ? "true" : "false"}" aria-label="${done ? "Mark " : "Mark "}${esc(title)} ${done ? "as not done" : "as done"}">${icon("i-check")}</button>
          </div>
        </div>
        <div class="tl-details${isOpen ? "" : " is-hidden"}" id="details-${esc(id)}"${isOpen ? "" : " hidden"}>${detailsInnerHtml(e, isEditing)}</div>
      </div>
    </article>`;
  }

  function routineRowHtml(item, index, done) {
    const { id, icon: glyph, label, time } = item;
    return `<article class="tl-row tl-routine${done ? " is-done" : ""}" data-routine-row="${id}" style="--i:${index}">
      <div class="tl-time"><time class="tl-clock" datetime="${time}">${fmtClock(timeToMins(time))}</time></div>
      <div class="tl-rail" aria-hidden="true"><span class="tl-node">${icon("i-check")}</span></div>
      <div class="tl-body"><div class="tl-main">
        <span class="tl-icon">${icon(glyph)}</span>
        <div class="tl-text"><h3 class="tl-routine-title">${esc(label)}</h3></div>
        <button class="tick${done ? " is-on" : ""}" type="button" data-routine-tick="${id}" aria-pressed="${done}"
          aria-label="Mark ${esc(label)} ${done ? "as not done" : "as done"}">${icon("i-check")}</button>
      </div></div>
    </article>`;
  }

  function renderTimeline(animate) {
    const list = $("#timelineList");
    if (!list) return;
    list.classList.toggle("is-static", animate === false);
    closeRowMenu(false);
    const events = visibleEvents();
    const next = nextEvent();
    const date = new Date();
    const today = planDateKey(date);
    const setup = state.profileSetup;
    const routine = window.DearMeOnboarding.scheduled(setup, today, date.getDay());
    const checked = setup?.completed[today] || [];
    const items = [
      ...events.map((event) => ({ time: event.time, event })),
      ...routine.map((item) => ({ time: item.time, routine: item }))
    ].sort((a, b) => a.time.localeCompare(b.time));
    const focusedRoutine = list.contains(document.activeElement) ? document.activeElement.dataset.routineTick : null;
    onboarding?.renderRoutineControls();

    if (!items.length) {
      list.innerHTML = `<div class="tl-empty"><span class="tl-empty-icon">${icon("i-sparkles")}</span><div class="tl-empty-copy"><strong>Nothing here just yet</strong></div><button class="btn btn-secondary btn-small" type="button" data-action="add">${icon("i-plus")}<span>Add activity</span></button></div>`;
      return;
    }

    let html = "";
    let nowInserted = false;
    const now = nowHM();
    const nowMinutes = toMinutes(now);
    items.forEach((item, index) => {
      if (!nowInserted && toMinutes(item.time) > nowMinutes) {
        html += nowLineHtml(now);
        nowInserted = true;
      }
      html += item.event ? eventRowHtml(item.event, index, next)
        : routineRowHtml(item.routine, index, checked.includes(item.routine.id));
    });
    if (!nowInserted) html += nowLineHtml(now);
    list.innerHTML = html;
    if (focusedRoutine) $(`[data-routine-tick="${focusedRoutine}"]`, list)?.focus({ preventScroll: true });
  }

  function focusInRow(id, selector) {
    requestAnimationFrame(() => {
      const row = $(`.tl-row[data-event="${cssEscape(id)}"]`);
      const target = row ? $(selector, row) : null;
      if (target && target.focus) target.focus({ preventScroll: true });
    });
  }

  /* ---------- Derived header values ---------- */
  function updateNavBadge() {
    const events = visibleEvents();
    const done = events.filter((e) => eventDone(e.id)).length;
    const badge = $("#navDone");
    if (badge) badge.textContent = done + "/" + events.length;
  }

  function updateHeroProgress() {
    const events = visibleEvents();
    const total = events.length;
    const done = events.filter((e) => eventDone(e.id)).length;
    const left = total - done;
    const d = $("#progressDone");
    const t = $("#progressTotal");
    if (d) d.textContent = String(done);
    if (t) t.textContent = String(total);
    const fill = $("#progressFill");
    if (fill) fill.style.width = (total ? (done / total) * 100 : 0).toFixed(1) + "%";
    const leftEl = $("#progressLeft");
    if (leftEl) {
      leftEl.textContent = total === 0
        ? "Nothing planned yet."
        : left === 0
          ? "All plans kept."
          : left + (left === 1 ? " plan" : " plans") + " still ahead";
    }
    const wrap = $("#todayProgress");
    if (wrap) {
      wrap.hidden = total === 0;
      wrap.setAttribute("aria-label", done + " of " + total + " plans kept today");
    }
  }

  function updateNextCard() {
    const events = visibleEvents();
    const next = events.find((e) => !eventDone(e.id)) || null;
    const card = $("#nextCard");
    const primary = $("#heroPrimary");
    const label = $("#heroPrimaryLabel");
    primary.disabled = false;
    card.hidden = !next;
    if (!events.length) {
      // A clear page: the hero offers the first step instead of an empty "done".
      $("#nextTime").textContent = "Today";
      $("#nextTitle").textContent = "Nothing planned yet";
      $("#nextKicker").textContent = "No plans yet";
      card.classList.remove("is-done");
      card.classList.add("is-empty");
      card.setAttribute("aria-label", "Nothing planned yet — add your first plan");
      label.textContent = "Add your first plan";
      primary.setAttribute("aria-label", "Add your first plan");
    } else if (next) {
      const nextName = eventTitle(next);
      $("#nextTime").textContent = next.time;
      $("#nextTitle").textContent = nextName;
      $("#nextKicker").textContent = "Up next";
      card.classList.remove("is-done", "is-empty");
      card.setAttribute("aria-label", "Jump to " + nextName + " at " + next.time);
      label.textContent = "Add a plan";
      primary.setAttribute("aria-label", "Add a plan");
    } else {
      $("#nextTime").textContent = "Today";
      $("#nextTitle").textContent = "All done for today";
      $("#nextKicker").textContent = "Done";
      card.classList.remove("is-empty");
      card.classList.add("is-done");
      card.setAttribute("aria-label", "Everything is done for today");
      label.textContent = "Add a plan";
      primary.setAttribute("aria-label", "Add a plan");
    }
  }

  function updateDerived() {
    renderPlanner();
    updateNavBadge();
    updateHeroProgress();
    updateNextCard();
    renderTodayStats();
    renderTodayUpcoming();
    renderTodayShared();
  }

  /* ---------- Timeline actions ---------- */
  function toggleExpanded(id) {
    if (!allEvents().some((e) => e.id === id)) return;
    closeRowMenu(false);
    if (editingId === id) editingId = null;
    if (expanded.has(id)) expanded.delete(id); else expanded.add(id);
    renderTimeline(false);
    focusInRow(id, expanded.has(id) ? ".tl-expand" : ".tl-title-btn");
  }

  function startEdit(id) {
    if (!allEvents().some((e) => e.id === id)) return;
    closeRowMenu(false);
    expanded.add(id);
    editingId = id;
    renderTimeline(false);
    requestAnimationFrame(() => {
      const input = $(`.tl-edit-form[data-edit-form="${cssEscape(id)}"] input[name="title"]`);
      if (input) { input.focus({ preventScroll: true }); if (input.select) input.select(); }
    });
  }

  function cancelEdit() {
    const id = editingId;
    editingId = null;
    if (id) expanded.delete(id);
    renderTimeline(false);
    if (id) focusInRow(id, ".tl-edit");
  }

  function showEditError(form, message, field) {
    const err = $("[data-edit-error]", form);
    if (err) { err.textContent = message; err.hidden = false; }
    if (field) {
      field.classList.remove("is-invalid");
      void field.offsetWidth;
      field.classList.add("is-invalid");
      field.focus({ preventScroll: true });
    }
  }

  function onTimelineSubmit(e) {
    const form = e.target instanceof Element ? e.target.closest(".tl-edit-form") : null;
    if (!form) return;
    e.preventDefault();
    const id = form.dataset.editForm;
    const current = allEvents().find((ev) => ev.id === id);
    if (!current) return;
    const titleEl = form.querySelector('[name="title"]');
    const timeEl = form.querySelector('[name="time"]');
    const durEl = form.querySelector('[name="dur"]');
    const noteEl = form.querySelector('[name="note"]');
    const title = titleEl.value.trim().replace(/\s+/g, " ");
    const time = timeEl.value;
    const dur = durEl && DURATIONS.concat([durEl.value]).indexOf(durEl.value) >= 0 ? durEl.value : "30 min";
    const note = noteEl ? noteEl.value.trim().replace(/\s+/g, " ").slice(0, 160) : "";
    if (!title) { showEditError(form, "A plan needs a name — even “slow coffee” works.", titleEl); return; }
    if (!/^\d{2}:\d{2}$/.test(time)) { showEditError(form, "Pick a time so it can stay in your day.", timeEl); return; }
    const snap = snapshotState();
    const prevEdits = state.edits[id] || {};
    const textPatch = current.owner === "split"
      ? { parts: Object.assign({}, prevEdits.parts || {}, { [state.view]: { title: title.slice(0, 80), note } }) }
      : { title: title.slice(0, 80), note };
    state.edits[id] = Object.assign({}, prevEdits, { time, dur }, textPatch);
    editingId = null;
    expanded.delete(id);
    persist();
    renderTimeline(false);
    updateDerived();
    toast("“" + title.slice(0, 40) + "” updated.", undoSnapshot(snap));
    focusInRow(id, ".tl-title-btn");
  }

  function onTimelineKeydown(e) {
    if (e.key === "Escape" && editingId) {
      e.preventDefault();
      e.stopPropagation();
      cancelEdit();
      return;
    }
    const grip = e.target instanceof Element ? e.target.closest(".tl-grip") : null;
    if (grip && e.altKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
      e.preventDefault();
      const id = grip.dataset.grip;
      moveEventBy(id, e.key === "ArrowUp" ? -1 : 1);
    }
  }

  // Finishing a plan feeds the duration predictor: future plans in the same
  // category use the median of what similar plans actually took.
  function recordPlanDuration(ev) {
    if (!ev) return;
    const cat = PLAN_CATEGORIES.indexOf(ev.category) >= 0 ? ev.category : "personal";
    if (!state.plannerStats || !state.plannerStats.durations) state.plannerStats = { durations: {} };
    if (!Array.isArray(state.plannerStats.durations[cat])) state.plannerStats.durations[cat] = [];
    state.plannerStats.durations[cat].push(planDuration(ev));
    if (state.plannerStats.durations[cat].length > 60) state.plannerStats.durations[cat] = state.plannerStats.durations[cat].slice(-60);
  }

  function toggleEvent(id, opts) {
    const ev = allEvents().find((e) => e.id === id && eventBelongs(e, state.view));
    if (!ev) return;
    const options = opts || {};
    const snap = snapshotState();
    const was = eventDone(id);
    state.checks.events[id] = !was;
    if (!was) recordPlanDuration(ev);
    persist();
    renderTimeline(false);
    updateDerived();
    const undo = undoSnapshot(snap);
    if (!was) {
      const allDone = visibleEvents(ev.date).every((e) => eventDone(e.id));
      if (allDone) {
        const row = $(`.tl-row[data-event="${cssEscape(id)}"] .tick`);
        burst(options.originEl || row || $("#heroPrimary"), options.big !== false && !!options.originEl);
        toast("All plans done.", undo);
      } else if (options.originEl) {
        burst(options.originEl, false);
        toast("“" + eventTitle(ev) + "” checked off.", undo);
      } else {
        toast("“" + eventTitle(ev) + "” checked off.", undo);
      }
    } else {
      toast("“" + eventTitle(ev) + "” is back on the list.", undo);
    }
  }

  function markNextDone(originEl) {
    const next = nextEvent();
    if (!next) { toast("No plans left."); return; }
    const snap = snapshotState();
    state.checks.events[next.id] = true;
    recordPlanDuration(next);
    persist();
    renderTimeline(false);
    updateDerived();
    const allDone = visibleEvents().every((e) => eventDone(e.id));
    burst(originEl || $("#heroPrimary"), allDone);
    toast(allDone ? "All plans done." : "“" + eventTitle(next) + "” checked off.", undoSnapshot(snap));
  }

  function deleteCustomEvent(id) {
    const ev = effectiveEvents().find((e) => e.id === id && e.custom);
    if (!ev) return;
    const snap = snapshotState();
    state.customEvents = state.customEvents.filter((e) => e.id !== id);
    delete state.checks.events[id];
    delete state.edits[id];
    expanded.delete(id);
    if (editingId === id) editingId = null;
    closeRowMenu(false);
    persist();
    renderTimeline(false);
    updateDerived();
    toast("“" + ev.title + "” taken off the plan.", undoSnapshot(snap));
  }

  function swapTimes(fromId, toId) {
    const events = visibleEvents();
    const from = events.find((e) => e.id === fromId);
    const to = events.find((e) => e.id === toId);
    if (!from || !to) return;
    if (from.time === to.time) { toast("“" + from.title + "” is already at " + from.time + "."); return; }
    const snap = snapshotState();
    const fromTime = from.time;
    const toTime = to.time;
    setEventTime(fromId, toTime);
    setEventTime(toId, fromTime);
    persist();
    renderTimeline(false);
    updateDerived();
    toast("“" + from.title + "” moved to " + toTime + ".", undoSnapshot(snap));
  }

  function moveEventBy(id, delta) {
    const events = visibleEvents();
    const idx = events.findIndex((e) => e.id === id);
    if (idx < 0) return;
    const target = events[idx + delta];
    if (!target) { toast("That’s as far " + (delta < 0 ? "up" : "down") + " as the day goes."); return; }
    const fromTime = events[idx].time;
    const toTime = target.time;
    if (fromTime === toTime) { toast("No room to move — both plans sit at " + fromTime + "."); return; }
    const snap = snapshotState();
    setEventTime(id, toTime);
    setEventTime(target.id, fromTime);
    persist();
    renderTimeline(false);
    updateDerived();
    toast("“" + events[idx].title + "” moved to " + toTime + ".", undoSnapshot(snap));
    focusInRow(id, ".tl-grip");
  }

  function jumpToNext() {
    if (!visibleEvents().length) { openAdd(); return; }
    const next = nextEvent();
    if (!next) { toast("No plans left."); return; }
    setActiveNav("today");
    requestAnimationFrame(() => {
      const row = $(`.tl-row[data-event="${cssEscape(next.id)}"]`);
      if (!row) return;
      row.scrollIntoView({ behavior: prefersReduced() ? "auto" : "smooth", block: "center" });
      row.classList.remove("is-flash");
      void row.offsetWidth;
      row.classList.add("is-flash");
      setTimeout(() => row.classList.remove("is-flash"), 1300);
      const tick = $(".tick", row);
      if (tick) setTimeout(() => tick.focus({ preventScroll: true }), prefersReduced() ? 0 : 420);
    });
  }

  /* ---------- Row context menu ---------- */
  function renderRowMenu(e, idx, total) {
    const done = eventDone(e.id);
    const items = [
      { action: "toggle", label: done ? "Mark as not done" : "Mark done", icon: done ? "i-reset" : "i-check" },
      { action: "edit", label: "Edit details", icon: "i-pen" },
      { action: "earlier", label: "Move earlier", icon: "i-chevron-up", disabled: idx === 0 },
      { action: "later", label: "Move later", icon: "i-chevron-down", disabled: idx === total - 1 },
      { action: "expand", label: expanded.has(e.id) ? "Hide details" : "Show details", icon: expanded.has(e.id) ? "i-chevron-up" : "i-chevron-down" }
    ];
    if (e.custom) items.push({ action: "remove", label: "Remove from day", icon: "i-trash", danger: true });
    return items.map((it) => `<button class="context-item${it.danger ? " is-danger" : ""}" type="button" role="menuitem" data-menu-action="${it.action}"${it.disabled ? " disabled" : ""}>${icon(it.icon)}<span>${it.label}</span></button>`).join("");
  }

  function openRowMenu(id, x, y, triggerEl) {
    const events = visibleEvents();
    const idx = events.findIndex((e) => e.id === id);
    const menu = $("#rowMenu");
    if (!menu || idx < 0) return;
    menuEventId = id;
    menuTriggerEl = triggerEl || document.activeElement;
    menu.innerHTML = renderRowMenu(events[idx], idx, events.length);
    $$(".tl-more[aria-expanded]", document).forEach((b) => b.setAttribute("aria-expanded", "false"));
    if (triggerEl && triggerEl.classList && triggerEl.classList.contains("tl-more")) triggerEl.setAttribute("aria-expanded", "true");
    menu.hidden = false;
    menu.style.left = "0px";
    menu.style.top = "0px";
    const r = menu.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    let left = x;
    let top = y;
    if (left + r.width > vw - 10) left = Math.max(10, vw - r.width - 10);
    if (top + r.height > vh - 10) top = Math.max(10, vh - r.height - 10);
    menu.style.left = Math.round(left) + "px";
    menu.style.top = Math.round(top) + "px";
    const first = $(".context-item:not([disabled])", menu);
    if (first) requestAnimationFrame(() => first.focus({ preventScroll: true }));
  }

  function closeRowMenu(restoreFocus) {
    const menu = $("#rowMenu");
    if (!menu || menu.hidden) { menuEventId = null; return; }
    menu.hidden = true;
    const trigger = menuTriggerEl;
    menuEventId = null;
    menuTriggerEl = null;
    $$(".tl-more[aria-expanded]", document).forEach((b) => b.setAttribute("aria-expanded", "false"));
    if (restoreFocus && trigger && trigger.isConnected && trigger.focus) {
      try { trigger.focus({ preventScroll: true }); } catch (e) {}
    }
  }

  function runMenuAction(action, id) {
    if (!id) return;
    closeRowMenu(false);
    if (action === "toggle") toggleEvent(id);
    else if (action === "edit") startEdit(id);
    else if (action === "expand") toggleExpanded(id);
    else if (action === "earlier") moveEventBy(id, -1);
    else if (action === "later") moveEventBy(id, 1);
    else if (action === "remove") deleteCustomEvent(id);
  }

  /* ---------- Week strip ---------- */
  const PLANNER_WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const PLAN_TIME_WINDOWS = { all: [8, 21], morning: [8, 12], afternoon: [12, 17], evening: [17, 21] };
  const plannerFullDate = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long" });
  const plannerMonth = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric" });
  const plannerShortDate = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" });

  function planDateKey(date = new Date()) {
    return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
  }

  function validPlanDate(key) {
    if (typeof key !== "string" || !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(key)) return false;
    const date = new Date(key + "T12:00:00");
    return !Number.isNaN(date.getTime()) && planDateKey(date) === key;
  }

  function shiftPlanDate(key, days) {
    const date = new Date(key + "T12:00:00");
    date.setDate(date.getDate() + days);
    return planDateKey(date);
  }

  function planDateDistance(first, second) {
    return Math.round((Date.parse(second + "T00:00:00Z") - Date.parse(first + "T00:00:00Z")) / 86400000);
  }

  const selectedPlanDate = () => state.plannerDate || planDateKey();
  const planDuration = (plan) => Math.max(1, Number.parseInt(plan.dur, 10) || 30);

  let planner = null;
  let focusGarden = null;

  // The Planner page lives in planner.js (window.createPlanner). Anything that
  // changes plans calls updateDerived(), which lands here.
  function renderPlanner() {
    planner?.render();
  }

  /* ---------- Money ---------- */
  let moneyType = "expense";
  let moneyCategory = FIN_CATEGORIES.expense[0];
  let moneyWho = "us";
  let moneyEditing = null;

  const finCurrency = () => (FIN_CURRENCIES[state.finance.currency] ? state.finance.currency : "INR");
  const finMonthKey = (date) => planDateKey(date).slice(0, 7);
  const finViewedMonth = () => state.finance.month || finMonthKey(new Date());

  function finMoney(amount, code = finCurrency()) {
    try {
      return new Intl.NumberFormat("en-IN", { style: "currency", currency: code, minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(Number(amount) || 0);
    } catch (e) {
      return FIN_CURRENCIES[code] + fmtInt(amount);
    }
  }
  function finMonthLabel(key) {
    const parts = key.split("-").map(Number);
    return plannerMonth.format(new Date(parts[0], parts[1] - 1, 1, 12));
  }
  function shiftFinMonth(key, delta) {
    const parts = key.split("-").map(Number);
    return planDateKey(new Date(parts[0], parts[1] - 1 + delta, 1, 12)).slice(0, 7);
  }
  function finMonthTotals(key) {
    let spent = 0, income = 0, count = 0;
    state.finance.entries.forEach((entry) => {
      if (entry.date.slice(0, 7) !== key || entry.currency !== finCurrency()) return;
      count += 1;
      if (entry.type === "income") income += entry.amount; else spent += entry.amount;
    });
    return { spent: Math.round(spent * 100) / 100, income: Math.round(income * 100) / 100, count };
  }
  function finSetType(type) {
    moneyType = type === "income" ? "income" : "expense";
    moneyCategory = FIN_CATEGORIES[moneyType][0];
  }

  function finSortEntries(entries) {
    entries.sort((a, b) => (a.date === b.date ? (a.at < b.at ? 1 : a.at > b.at ? -1 : 0) : (a.date < b.date ? 1 : -1)));
    return entries;
  }

  function resetMoneyEntry() {
    moneyEditing = null;
    $("#moneyForm").reset();
    finSetType("expense");
    moneyWho = "us";
    $("#moneyEntryCurrency").value = finCurrency();
    const today = planDateKey();
    $("#moneyDate").value = today.startsWith(finViewedMonth()) ? today : "";
    clearMoneyError();
  }

  function editMoneyEntry(entry) {
    moneyEditing = entry.id;
    finSetType(entry.type);
    moneyCategory = entry.category;
    moneyWho = entry.who;
    $("#moneyAmount").value = entry.amount;
    $("#moneyTitleInput").value = entry.title;
    $("#moneyDate").value = entry.date;
    $("#moneyEntryCurrency").value = entry.currency;
    clearMoneyError();
    renderFinance();
    $("#moneyTitleInput").focus();
  }

  function renderFinance() {
    const root = $("#money");
    if (!root) return;
    const setText = (sel, text) => { const el = $(sel); if (el) el.textContent = text; };
    const currentKey = finMonthKey(new Date());
    const key = state.finance.month || currentKey;
    const totals = finMonthTotals(key);
    const budget = state.finance.budget;
    const budgetCode = budget ? state.finance.budgetCurrency : finCurrency();
    const otherBudget = budget > 0 && budgetCode !== finCurrency();
    const over = budget > 0 && totals.spent > budget;
    setText("#moneyMonth", finMonthLabel(key));
    setText("#moneySpent", finMoney(totals.spent));
    setText("#moneyIncome", finMoney(totals.income));
    setText("#moneyBudgetValue", budget > 0 ? finMoney(budget, budgetCode) + (otherBudget ? ` ${budgetCode}` : "") : "\u2014");
    const thisBtn = $("#moneyThisMonth");
    if (thisBtn) thisBtn.hidden = key === currentKey;
    const currency = $("#moneyCurrency");
    if (currency && currency.value !== finCurrency()) currency.value = finCurrency();
    setText("#moneyBudgetSign", FIN_CURRENCIES[budgetCode]);
    setText("#moneyEntrySign", FIN_CURRENCIES[$("#moneyEntryCurrency").value]);
    const pct = budget > 0 && !otherBudget ? Math.min(100, Math.round((totals.spent / budget) * 100)) : 0;
    const fill = $("#moneyBudgetFill");
    if (fill) { fill.style.width = pct + "%"; fill.classList.toggle("is-over", over); }
    const meter = $("#moneyBudgetMeter");
    if (meter) { meter.hidden = !budget || otherBudget; meter.setAttribute("aria-valuenow", String(pct)); }
    const note = $("#moneyBudgetNote");
    if (note) {
      note.textContent = otherBudget ? `Recurring budget in ${budgetCode}. Switch totals to ${budgetCode} to edit it.`
        : budget <= 0 ? "Set a recurring monthly budget." : over ? "Over the monthly budget by " + finMoney(totals.spent - budget) + "." : finMoney(budget - totals.spent) + " left in the monthly budget.";
      note.classList.toggle("is-over", over && !otherBudget);
    }
    $("#moneyBudgetForm").hidden = otherBudget;
    const input = $("#moneyBudgetInput");
    if (input && document.activeElement !== input) input.value = budget > 0 ? String(budget) : "";
    $$("[data-money-type]", root).forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.moneyType === moneyType)));
    setText("#moneyFormTitle", moneyEditing ? "Edit entry" : "New entry");
    setText("#moneySubmitLabel", moneyEditing ? "Save changes" : moneyType === "income" ? "Add income" : "Add expense");
    $("#moneyCancelEdit").hidden = !moneyEditing;
    setText("#moneyWhoLabel", moneyType === "income" ? "Received by" : "Paid by");
    const cats = $("#moneyCategories");
    if (cats) cats.innerHTML = FIN_CATEGORIES[moneyType].map((c) => `<button class="money-chip${c === moneyCategory ? " is-on" : ""}" type="button" data-money-category="${esc(c)}" aria-pressed="${c === moneyCategory}">${esc(c)}</button>`).join("");
    const who = $("#moneyWho");
    if (who) who.innerHTML = Object.keys(FIN_WHO).map((id) => `<button class="money-chip${id === moneyWho ? " is-on" : ""}" type="button" data-money-who="${id}" aria-pressed="${id === moneyWho}">${esc(FIN_WHO[id])}</button>`).join("");
    const rows = state.finance.entries.filter((entry) => entry.date.slice(0, 7) === key);
    setText("#moneyCount", rows.length ? rows.length + (rows.length === 1 ? " entry" : " entries") : "");
    const list = $("#moneyList");
    const empty = $("#moneyEmpty");
    if (empty) empty.hidden = rows.length > 0;
    if (list) {
      list.innerHTML = rows.map((entry) => {
        const day = plannerShortDate.format(new Date(entry.date + "T12:00:00"));
        return `<li class="money-row">
          <span class="money-row-date">${esc(day)}</span>
          <span class="money-row-info"><strong>${esc(entry.title)}</strong><small>${esc(entry.category)} \u00b7 ${esc(FIN_WHO[entry.who])}</small></span>
          <span class="money-row-amount${entry.type === "income" ? " is-income" : ""}">${entry.type === "income" ? "+" : "\u2212"}${esc(finMoney(entry.amount, entry.currency))} <small>${esc(entry.currency)}</small></span>
          <span class="money-row-actions"><button class="link-btn" type="button" data-money-edit="${esc(entry.id)}" aria-label="Edit ${esc(entry.title)}">Edit</button><button class="money-remove" type="button" data-money-remove="${esc(entry.id)}" aria-label="Remove ${esc(entry.title)}" title="Remove"><svg class="ico"><use href="#i-x"></use></svg></button></span>
        </li>`;
      }).join("");
    }
    renderTodayShared();
  }

  function clearMoneyError() {
    const err = $("#moneyError");
    if (err) err.hidden = true;
    $$("#moneyForm .is-invalid").forEach((el) => { el.classList.remove("is-invalid"); el.removeAttribute("aria-invalid"); });
  }
  function showMoneyError(message, field) {
    const err = $("#moneyError");
    if (err) { err.textContent = message; err.hidden = false; }
    if (field) { field.classList.add("is-invalid"); field.setAttribute("aria-invalid", "true"); field.focus(); }
  }
  function onMoneySubmit(e) {
    e.preventDefault();
    clearMoneyError();
    const amountEl = $("#moneyAmount");
    const titleEl = $("#moneyTitleInput");
    const dateEl = $("#moneyDate");
    const date = dateEl.value;
    const currency = $("#moneyEntryCurrency").value;
    const amount = Math.round(Number(String(amountEl.value).replace(/,/g, "")) * 100) / 100;
    const title = titleEl.value.trim().replace(/\s+/g, " ").slice(0, 60);
    if (!isFinite(amount) || amount <= 0) { showMoneyError("Enter an amount above 0.", amountEl); return; }
    if (amount > 1e12) { showMoneyError("That amount is too large.", amountEl); return; }
    if (!title) { showMoneyError("Give this entry a name.", titleEl); return; }
    if (!validPlanDate(date)) { showMoneyError("Choose a transaction date.", dateEl); return; }
    if (!Object.hasOwn(FIN_CURRENCIES, currency)) return;
    const previous = state.finance.entries.find((entry) => entry.id === moneyEditing);
    if (moneyEditing && !previous) { resetMoneyEntry(); renderFinance(); toast("That entry is no longer available."); return; }
    if (previous && previous.currency !== currency && !window.confirm(`Save this entry in ${currency}? The amount you entered will be used as-is.`)) return;
    const snap = snapshotState();
    const entry = { id: previous?.id || uid("fin-"), title, amount, currency, type: moneyType, category: moneyCategory, who: moneyWho, date, at: previous?.at || nowHM() };
    if (previous) Object.assign(previous, entry);
    else state.finance.entries.unshift(entry);
    finSortEntries(state.finance.entries);
    persist();
    resetMoneyEntry();
    renderFinance();
    toast(`${previous ? "Entry updated" : entry.type === "income" ? "Income added" : "Expense added"} for ${plannerShortDate.format(new Date(date + "T12:00:00"))} · ${finMoney(amount, currency)} ${currency}.`, undoSnapshot(snap));
    amountEl.focus();
  }
  function removeMoneyEntry(id) {
    const idx = state.finance.entries.findIndex((entry) => entry.id === id);
    if (idx < 0) return;
    const snap = snapshotState();
    state.finance.entries.splice(idx, 1);
    if (moneyEditing === id) resetMoneyEntry();
    persist();
    renderFinance();
    toast("Entry removed.", undoSnapshot(snap));
  }
  function onMoneyBudgetSubmit(e) {
    e.preventDefault();
    const input = $("#moneyBudgetInput");
    const err = $("#moneyBudgetError");
    if (err) err.hidden = true;
    const raw = String(input.value).trim();
    if (state.finance.budget && state.finance.budgetCurrency !== finCurrency()) return;
    const value = raw === "" ? 0 : Number(raw);
    if (!isFinite(value) || value < 0 || value > 1e12) {
      if (err) { err.textContent = "Enter a budget of 0 or more."; err.hidden = false; }
      input.focus();
      return;
    }
    const snap = snapshotState();
    state.finance.budget = Math.round(value * 100) / 100;
    state.finance.budgetCurrency = finCurrency();
    persist();
    input.value = state.finance.budget > 0 ? String(state.finance.budget) : "";
    renderFinance();
    toast(state.finance.budget > 0 ? "Monthly budget set to " + finMoney(state.finance.budget) + "." : "Monthly budget cleared.", undoSnapshot(snap));
  }
  function bindMoneyEvents() {
    const root = $("#money");
    if (!root) return;
    $("#moneyTypeToggle").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-money-type]");
      if (!btn || btn.dataset.moneyType === moneyType) return;
      finSetType(btn.dataset.moneyType);
      clearMoneyError();
      renderFinance();
    });
    $("#moneyCategories").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-money-category]");
      if (!btn) return;
      moneyCategory = btn.dataset.moneyCategory;
      renderFinance();
    });
    $("#moneyWho").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-money-who]");
      if (!btn) return;
      moneyWho = btn.dataset.moneyWho;
      renderFinance();
    });
    $("#moneyForm").addEventListener("submit", onMoneySubmit);
    ["#moneyAmount", "#moneyTitleInput", "#moneyDate"].forEach((sel) => $(sel).addEventListener("input", clearMoneyError));
    $("#moneyList").addEventListener("click", (e) => {
      const edit = e.target.closest("[data-money-edit]");
      const remove = e.target.closest("[data-money-remove]");
      const record = edit && state.finance.entries.find((entry) => entry.id === edit.dataset.moneyEdit);
      if (record) editMoneyEntry(record);
      if (remove) removeMoneyEntry(remove.dataset.moneyRemove);
    });
    $("#moneyCancelEdit").addEventListener("click", () => { resetMoneyEntry(); renderFinance(); $("#moneyAmount").focus(); });
    $("#moneyEntryCurrency").addEventListener("change", () => { $("#moneyEntrySign").textContent = FIN_CURRENCIES[$("#moneyEntryCurrency").value]; });
    $("#moneyBudgetForm").addEventListener("submit", onMoneyBudgetSubmit);
    $("#moneyBudgetInput").addEventListener("input", () => { const err = $("#moneyBudgetError"); if (err) err.hidden = true; });
    root.addEventListener("click", (e) => {
      const step = e.target.closest("[data-money-step]");
      if (step) {
        state.finance.month = shiftFinMonth(finViewedMonth(), Number(step.dataset.moneyStep) || 0);
        if (!moneyEditing) $("#moneyDate").value = planDateKey().startsWith(finViewedMonth()) ? planDateKey() : "";
        persist();
        renderFinance();
        return;
      }
      if (e.target.closest("#moneyThisMonth")) {
        state.finance.month = null;
        if (!moneyEditing) $("#moneyDate").value = planDateKey();
        persist();
        renderFinance();
      }
    });
    $("#moneyCurrency").addEventListener("change", (e) => {
      if (!Object.hasOwn(FIN_CURRENCIES, e.target.value)) return;
      state.finance.currency = e.target.value;
      if (!moneyEditing) $("#moneyEntryCurrency").value = e.target.value;
      persist();
      renderFinance();
      toast(`Showing totals in ${state.finance.currency}. Saved entries keep their currencies.`);
    });
    resetMoneyEntry();
  }

  /* ---------- Letter envelope ---------- */
  function syncNote() {
    const sec = $("#note");
    const toggle = $("#noteToggle");
    const label = $("#noteToggleLabel");
    const body = $("#noteBody");
    if (!sec || !toggle) return;
    sec.classList.toggle("is-sealed", noteSealed);
    toggle.setAttribute("aria-expanded", noteSealed ? "false" : "true");
    if (label) label.textContent = noteSealed ? "Open it" : "Seal it";
    if (body) body.setAttribute("aria-hidden", noteSealed ? "true" : "false");
    renderTodayShared();
  }

  function toggleNote() {
    noteSealed = !noteSealed;
    syncNote();
    if (!noteSealed) {
      const toggle = $("#noteToggle");
      if (toggle) toggle.focus({ preventScroll: true });
    } else {
      const toggle = $("#noteToggle");
      if (toggle) toggle.focus({ preventScroll: true });
    }
  }

  /* ---------- Backup and destructive actions ---------- */
  const BACKUP_FORMAT = "dear-me-backup";
  let backupBusy = false;

  function backupStatus(message) {
    const status = $("#backupStatus");
    if (status) status.textContent = message;
  }

  function photoData(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
  }

  async function exportBackup() {
    if (backupBusy) return;
    backupBusy = true;
    backupStatus("Preparing your local backup…");
    try {
      const saved = snapshotState();
      const photos = [];
      for (const { blob, ...metadata } of await bodyProgress.exportPhotos()) {
        photos.push({ ...metadata, data: await photoData(blob) });
      }
      let sidebar = null;
      try { sidebar = localStorage.getItem("dearme-2027-sidebar"); } catch { /* Optional preference. */ }
      const contents = JSON.stringify({ format: BACKUP_FORMAT, version: 1, state: saved, photos,
        sidebar, unreadableOriginal: unreadableSave ? storedState : undefined });
      const url = URL.createObjectURL(new Blob([contents], { type: "application/json" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = "dear-me-home-preview-backup-" + planDateKey() + ".json";
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      backupStatus("Backup downloaded. It includes private records and photos.");
    } catch {
      backupStatus("The backup could not be created. Your current data was left in place.");
    } finally { backupBusy = false; }
  }

  function validateBackup(file) {
    if (!file || file.format !== BACKUP_FORMAT || file.version !== 1 || file.state?.schema !== SCHEMA ||
        !Array.isArray(file.state.customEvents) || !Array.isArray(file.state.finance?.entries) ||
        !Array.isArray(file.state.period) || !file.state.checks || !file.state.rituals ||
        !file.state.wellness?.poppy?.logs || !file.state.wellness?.tany?.logs || !Array.isArray(file.photos)) {
      throw Error("Choose a valid Dear Me backup file.");
    }
    const seen = new Set();
    return file.photos.map((photo) => {
      if (!photo || typeof photo.id !== "string" || !photo.id || seen.has(photo.id) || !["poppy", "tany"].includes(photo.profile) ||
          !validPlanDate(photo.date) || typeof photo.data !== "string" || photo.data.length > 14000050 ||
          typeof photo.caption !== "string" || !Number.isFinite(photo.created)) throw Error("A photo in this backup is invalid.");
      const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+=*)$/.exec(photo.data);
      if (!match) throw Error("A photo in this backup is invalid.");
      const decoded = atob(match[2]);
      if (!decoded.length || decoded.length > 10 * 1024 * 1024) throw Error("A photo in this backup is invalid.");
      seen.add(photo.id);
      return { id: photo.id, profile: photo.profile, date: photo.date, caption: photo.caption.slice(0, 140), created: photo.created,
        blob: new Blob([Uint8Array.from(decoded, (character) => character.charCodeAt(0))], { type: match[1] }) };
    });
  }

  async function replaceSavedData(next, photos) {
    const original = state;
    const raw = storedState;
    const wasUnreadable = unreadableSave;
    if (localStorage.getItem(STORAGE_KEY) !== raw) throw Error("A newer save exists in another tab. Reload before replacing data.");
    const priorAlbum = original.photoAlbum || "";
    const pendingAlbum = uid("album");
    const before = JSON.stringify(state);
    await bodyProgress.stagePhotos(photos, pendingAlbum);
    const discardStaged = () => bodyProgress.discardAlbum(pendingAlbum).catch(() => {});
    if (JSON.stringify(state) !== before) {
      await discardStaged();
      throw Error("Records changed while the backup was opening. Try again when the app is idle.");
    }
    next.photoAlbum = pendingAlbum;
    if (original.profileSetup) {
      next.view = original.profileSetup.profile;
      if (next.profileSetup?.profile !== next.view) next.profileSetup = original.profileSetup;
    }
    // The previous album remains active until the main save points to the staged album.
    state = next;
    unreadableSave = false;
    if (!persist()) {
      state = original;
      unreadableSave = wasUnreadable;
      await discardStaged();
      throw Error(storageIssue);
    }
    bodyProgress.refreshAlbum();
    moodStudio?.clearDraft();
    movement?.enter();
    moodTags = [];
    checkinTags = [];
    for (const id of ["moodNote", "checkinNote", "waterInput", "proteinInput"]) if (document.getElementById(id)) document.getElementById(id).value = "";
    const cleanup = bodyProgress.discardAlbum(priorAlbum).then(() => true, () => false);
    expanded.clear();
    editingId = null;
    dragId = null;
    noteSealed = false;
    addKind = null;
    activeUndo = null;
    closeRowMenu(false);
    $("#periodDate").value = planDateKey();
    closePopover();
    renderAll(false);
    syncTitle();
    planner?.render();
    return cleanup;
  }

  async function importBackup(file) {
    if (!file || backupBusy) return;
    backupBusy = true;
    try {
      const backup = JSON.parse(await file.text());
      const photos = validateBackup(backup);
      const restored = sanitizeState(backup.state, false);
      if (!window.confirm("Replace both profiles, shared records and photos with this backup? Export your current data first if you want to keep it.")) {
        backupStatus("Restore cancelled.");
        return;
      }
      const cleaned = await replaceSavedData(restored, photos);
      try {
        if (["open","rail"].includes(backup.sidebar)) localStorage.setItem("dearme-2027-sidebar", backup.sidebar);
        else if (backup.sidebar == null) localStorage.removeItem("dearme-2027-sidebar");
      } catch { /* Sidebar preference is optional. */ }
      syncSidebarToggle();
      const message = cleaned ? "Backup restored." : "Backup restored. The browser could not remove the previous album copy.";
      backupStatus(message);
      toast(message);
      return true;
    } catch (error) {
      backupStatus(error instanceof SyntaxError ? "This file is not a valid Dear Me backup." : error.message || "The backup could not be restored.");
    } finally { backupBusy = false; }
  }

  function openResetConfirm() {
    const box = $("#settingsResetConfirm");
    if (!box) { resetDay(); return; }
    box.hidden = false;
    $("#resetStartBtn")?.setAttribute("aria-expanded", "true");
    $("#resetCancelBtn")?.focus({ preventScroll: true });
  }
  function closeResetConfirm(restoreFocus) {
    const box = $("#settingsResetConfirm");
    if (box) box.hidden = true;
    $("#resetStartBtn")?.setAttribute("aria-expanded", "false");
    if (restoreFocus) $("#resetStartBtn")?.focus({ preventScroll: true });
  }

  async function resetDay(skipConfirm) {
    if (backupBusy) return;
    if (!skipConfirm && !window.confirm("Clear both profiles, shared plans, money, care history and private photos from this browser? Export a backup first if you want to keep them.")) return;
    backupBusy = true;
    try {
      const fresh = makeDefaultState();
      fresh.view = state.view;
      fresh.reduceMotion = state.reduceMotion;
      if (state.profileSetup) {
        fresh.profileSetup = window.DearMeOnboarding.sanitize({ profile: state.view, name: state.profileSetup.name });
      }
      rollDaily(fresh);
      const cleaned = await replaceSavedData(fresh, []);
      poseIndex.poppy = 0;
      poseIndex.tany = 0;
      closeResetConfirm(false);
      hideOverlay(false);
      toast(cleaned ? "Everything cleared." : "Records cleared. The browser could not remove the previous album copy.");
    } catch (error) {
      toast(error.message || "The reset could not be completed.");
    } finally { backupBusy = false; }
  }

  /* ---------- Overlays, popover & navigation ---------- */
  const FOCUSABLE = 'button:not([disabled]), a[href], area[href], input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';

  function showOverlay(el, type, focusTarget, restoreEl) {
    if (!el) return;
    closeRowMenu(false);
    const restore = openOverlay ? openOverlay.restore : (restoreEl || document.activeElement);
    if (openOverlay) hideOverlay(false);
    openOverlay = { el, type, restore };
    el.hidden = false;
    document.body.style.overflow = "hidden";
    requestAnimationFrame(() => {
      const target = focusTarget || el.querySelector(FOCUSABLE) || el;
      if (target && target.focus) target.focus({ preventScroll: true });
    });
  }

  function hideOverlay(restore) {
    if (!openOverlay) return;
    const prev = openOverlay.restore;
    const type = openOverlay.type;
    openOverlay.el.hidden = true;
    openOverlay = null;
    document.body.style.overflow = "";
    if (type === "palette") { paletteItems = []; paletteIndex = 0; }
    if (restore !== false && prev && prev.isConnected && prev.focus) {
      try { prev.focus({ preventScroll: true }); } catch (e) {}
    }
  }

  function closePopover() {
    const pop = $("#notifPopover");
    const btn = $('[data-action="notifications"]');
    if (pop) pop.hidden = true;
    if (btn) btn.setAttribute("aria-expanded", "false");
  }

  function visibleNotifications() {
    return state.notifications.filter((entry) => entry.owner === state.view || entry.owner === "us");
  }

  function updateBell() {
    const entries = visibleNotifications();
    const unread = entries.some((entry) => !entry.readBy.includes(state.view));
    $("#bellDot")?.classList.toggle("is-hidden", !unread);
    $("#notifPopover")?.classList.toggle("is-read", !unread);
    const list = $("#notificationList");
    if (list) list.innerHTML = entries.length ? entries.slice().reverse().map((entry) =>
      '<li><span class="notif-icon">' + icon("i-clock") + '</span><div><strong>' + esc(entry.title) +
      '</strong><time datetime="' + new Date(entry.at).toISOString() + '">' +
      esc(new Date(entry.at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })) +
      '</time></div></li>').join("") : '<li>No notifications yet.</li>';
    const read = $('[data-action="read-all"]');
    if (read) read.disabled = !unread;
    renderTodayUpcoming();
  }

  function recordReminder(plan, key, message) {
    if (state.notifications.some((entry) => entry.id === key)) return false;
    state.notifications.push({ id: key, owner: plan.owner === "us" ? "us" : state.view, title: message, at: Date.now(), readBy: [] });
    state.notifications = state.notifications.slice(-100);
    persist();
    updateBell();
    return true;
  }

  function togglePopover() {
    const pop = $("#notifPopover");
    const btn = $('[data-action="notifications"]');
    if (!pop || !btn) return;
    closeRowMenu(false);
    pop.hidden = !pop.hidden;
    btn.setAttribute("aria-expanded", String(!pop.hidden));
    updateBell();
  }

  function markAllRead() {
    visibleNotifications().forEach((entry) => { if (!entry.readBy.includes(state.view)) entry.readBy.push(state.view); });
    persist();
    updateBell();
    toast("Notifications marked read.");
  }

  /* ---------- Pages: each area is its own hash-routed page ---------- */
  // Today keeps the greeting, Today’s rhythm and Little anchors; the other four
  // areas open full-width on their own address (#/planner, #/care, #/money, #/notes).
  const PAGE_TITLES = { today: "Today", planner: "Planner", care: "Everyday care", money: "Money", notes: "Little notes", movement: "Movement", mood: "Mood Studio", body: "Body Progress", focus: "Focus session", sleep: "Sleep" };
  const PAGE_ICONS = { today: "i-sun", planner: "i-calendar", care: "i-heart", money: "i-wallet", notes: "i-mail", movement: "i-activity", mood: "i-care-mood", body: "i-scale", focus: "i-clock", sleep: "i-moon" };
  const MORE_PAGES = ["focus", "money", "movement", "mood", "body", "sleep"];

  function openPageDirectory() {
    const links = $("#pageDirectoryLinks");
    const page = currentPage();
    links.innerHTML = MORE_PAGES.map((id) => `<a href="#/${id}" data-page="${id}"${id === page ? ' aria-current="page"' : ""}>${icon(PAGE_ICONS[id])}<span>${PAGE_TITLES[id]}</span></a>`).join("");
    showOverlay($("#pageDirectory"), "directory", links.querySelector("a"));
  }
  // Old scroll targets still work for the palette and map onto the routed pages.
  const SCROLL_PAGES = { top: "today", timeline: "today", rituals: "today", week: "planner", wellness: "care", money: "money", note: "notes" };
  let pendingScrollId = null;

  function pageFromHash(fallback) {
    const raw = location.hash || "";
    const match = /^#\/([A-Za-z-]+)\/?$/.exec(raw);
    if (match) return PAGE_TITLES[match[1]] ? match[1] : "today";
    if (!raw) return "today";
    // In-page anchors such as the skip link (#main) never change the page.
    return PAGE_TITLES[fallback] ? fallback : "today";
  }

  function currentPage() {
    const page = document.body.dataset.page;
    return PAGE_TITLES[page] ? page : "today";
  }

  function syncTitle() {
    const p = persona();
    document.title = "Dear Me — " + p.name + "’s " + PAGE_TITLES[currentPage()];
  }

  function positionNavIndicator() {
    const nav = $(".sidebar .nav");
    const ind = $(".nav-indicator");
    if (!nav || !ind) return;
    const active = $(".nav-item[data-page].is-active", nav);
    if (!active) return;
    const nr = nav.getBoundingClientRect();
    const ar = active.getBoundingClientRect();
    ind.style.setProperty("--indicator-y", Math.round(ar.top - nr.top + (ar.height - 18) / 2) + "px");
  }

  function setActiveNav(page) {
    const mark = (item) => {
      const on = item.dataset.page === page;
      item.classList.toggle("is-active", on);
      if (on) item.setAttribute("aria-current", "page");
      else item.removeAttribute("aria-current");
    };
    $$(".nav-item[data-page]").forEach(mark);
    $$(".mobile-nav [data-page]").forEach(mark);
    $('.mobile-nav [data-page="care"]').classList.toggle("is-section", ["movement", "mood", "body"].includes(page));
    $('.mobile-nav [data-action="directory"]').classList.toggle("is-section", ["money", "focus"].includes(page));
    positionNavIndicator();
  }

  function applyPage(page, opts) {
    const options = opts || {};
    if (!PAGE_TITLES[page]) page = "today";
    const changed = document.body.dataset.page !== page;
    const careWasOnToday = Boolean($("#todayCareMirror #wellnessGrid"));
    if (changed) {
      littleHome?.closeQuick();
      hideOverlay(false);
    }
    document.body.dataset.page = page;
    document.documentElement.dataset.page = page;
    littleHome?.mountCare(page);
    if (littleHome && careWasOnToday !== (page === "today")) {
      applyCareLayout(wellState(), false);
      // Re-render after the care cards move so Today can show the compact plate-only card and Everyday care the full tracker.
      renderWellness();
    }
    if (page === "today" || page === "notes") littleHome?.render();
    if (page === "movement") movement?.enter();
    bodyProgress?.render();
    if (page === "mood") moodStudio?.render();
    if (page === "sleep") renderSleepPage(wellState());
    if (page === "planner") planner?.enter();
    if (page === "focus") focusGarden?.render();
    setActiveNav(page);
    syncTitle();
    const scrollId = pendingScrollId || options.scrollTo || null;
    pendingScrollId = null;
    if (scrollId) {
      const target = document.getElementById(scrollId);
      const disclosure = target ? target.querySelector(":scope > .dashboard-disclosure") : null;
      if (disclosure) disclosure.open = true;
      requestAnimationFrame(() => {
        const el = document.getElementById(scrollId);
        if (el) el.scrollIntoView({ behavior: prefersReduced() ? "auto" : "smooth", block: "start" });
        requestAnimationFrame(positionNavIndicator);
      });
    } else if (changed) {
      window.scrollTo({ top: 0, behavior: "auto" });
      requestAnimationFrame(positionNavIndicator);
    }
  }

  // Opens a routed page; opts.scrollTo additionally scrolls to a section on it.
  function goToPage(page, opts) {
    const options = opts || {};
    if (!PAGE_TITLES[page]) page = "today";
    const route = "#/" + page;
    if (location.hash === route) {
      applyPage(page, { scrollTo: options.scrollTo || null });
      return;
    }
    pendingScrollId = options.scrollTo || null;
    location.hash = route; // hashchange applies the page (and adds a history entry)
  }

  // Legacy scroll ids (palette "Jump to" commands) resolve to their page.
  function scrollToSection(id) {
    const page = SCROLL_PAGES[id] || "today";
    const target = page === "today" && (id === "timeline" || id === "rituals") ? id : null;
    if (!target && location.hash === "#/" + page) {
      pendingScrollId = null;
      window.scrollTo({ top: 0, behavior: prefersReduced() ? "auto" : "smooth" });
      applyPage(page, {});
      return;
    }
    goToPage(page, target ? { scrollTo: target } : {});
  }

  function handleCheck(btn) {
    const kind = btn.dataset.check;
    const id = btn.dataset.id;
    if (kind !== "ritual") return;
    const list = state.rituals[state.view] || [];
    const item = list.find((r) => r.id === id);
    if (!item) return;
    if (wellState().config.movement?.anchor === id) {
      goToPage("movement");
      return;
    }
    const checks = state.checks.rituals[state.view] || (state.checks.rituals[state.view] = {});
    const was = !!checks[id];
    const snap = snapshotState();
    checks[id] = !was;
    persist();
    renderRituals();
    const undo = undoSnapshot(snap);
    if (!was) {
      const p = persona();
      if (list.length && list.every((r) => checks[r.id])) {
        burst(btn, true);
        toast(p.footAll, undo);
      } else {
        toast("“" + item.title + "” kept.", undo);
      }
    } else {
      toast("Anchor unticked.", undo);
    }
  }

  /* ---------- Sidebar rail ---------- */
  function syncSidebarToggle() {
    const btn = $("#sidebarToggle");
    if (!btn) return;
    const rail = document.documentElement.classList.contains("is-rail");
    btn.setAttribute("aria-expanded", rail ? "false" : "true");
    btn.setAttribute("aria-label", rail ? "Expand sidebar" : "Collapse sidebar");
    btn.title = rail ? "Expand sidebar" : "Collapse sidebar";
  }

  function toggleSidebar() {
    if (window.innerWidth <= 1180) return;
    const rail = document.documentElement.classList.toggle("is-rail");
    try { localStorage.setItem("dearme-2027-sidebar", rail ? "rail" : "open"); } catch (e) {}
    syncSidebarToggle();
    requestAnimationFrame(positionNavIndicator);
  }

  /* ---------- Add to our day ---------- */
  let addClockMode = "hour";
  let addClockAngle = 120;
  let plannerEditingPlan = null;
  let plannerAddOwner = null;

  function renderAddClock() {
    const input = $("#addExactTime");
    const selected = timeToMins(input.value);
    const minutes = selected ?? 16 * 60 + 30;
    const hour = Math.floor(minutes / 60) % 12 || 12;
    const minute = minutes % 60;
    const period = minutes < 720 ? "am" : "pm";
    const pickingHour = addClockMode === "hour";
    const hint = pickingHour ? "Choose an hour" : "Choose the minutes";
    $("#addDial").setAttribute("aria-label", hint);
    $("#addDialCaption").textContent = hint;
    const nextAngle = pickingHour ? (hour % 12) * 30 : minute * 6;
    addClockAngle += ((nextAngle - addClockAngle + 180) % 360 + 360) % 360 - 180;
    $("#addDial").style.setProperty("--add-angle", addClockAngle + "deg");
    $('[data-clock-mode="hour"]').textContent = hour;
    $('[data-clock-mode="minute"]').textContent = pad2(minute);
    $$("[data-clock-mode]").forEach((btn) => btn.setAttribute("aria-pressed", String(btn.dataset.clockMode === addClockMode)));
    $$("[data-clock-period]").forEach((btn) => btn.setAttribute("aria-pressed", String(btn.dataset.clockPeriod === period)));
    $$("[data-clock-time]").forEach((btn) => btn.setAttribute("aria-pressed", String(btn.dataset.clockTime === input.value)));
    $$("[data-clock-position]").forEach((btn) => {
      const position = Number(btn.dataset.clockPosition);
      const value = pickingHour ? position || 12 : position * 5;
      btn.textContent = pickingHour ? value : pad2(value);
      btn.setAttribute("aria-label", pickingHour ? "Hour " + value : value + " minutes");
      btn.setAttribute("aria-pressed", String(selected !== null && value === (pickingHour ? hour : minute)));
    });
    $("#addPreviewTime").textContent = selected === null ? "Set time" : fmtClock(minutes);
    $("#addPreviewTime").dateTime = input.value;
  }

  function setAddClockTime(minutes) {
    $("#addExactTime").value = minsToTime(minutes);
    clearAddError();
    renderAddClock();
    refreshPlanAvailability();
  }

  function handleAddClockClick(e) {
    const button = e.target.closest("button");
    if (!button) return;
    const { planIdea, clockMode, clockPeriod, clockTime, clockPosition } = button.dataset;
    const current = timeToMins($("#addExactTime").value) ?? 16 * 60 + 30;
    if (planIdea) {
      const name = $("#addName");
      name.value = planIdea;
      name.dispatchEvent(new Event("input"));
    } else if (clockMode) {
      addClockMode = clockMode;
      renderAddClock();
    } else if (clockPeriod) {
      setAddClockTime(current % 720 + (clockPeriod === "pm" ? 720 : 0));
    } else if (clockTime) {
      setAddClockTime(timeToMins(clockTime));
    } else if (clockPosition !== undefined) {
      const position = Number(clockPosition);
      if (addClockMode === "hour") {
        addClockMode = "minute";
        setAddClockTime((current >= 720 ? 720 : 0) + position * 60 + current % 60);
        $(`[data-clock-position="${Math.floor((current % 60) / 5)}"]`).focus();
      } else {
        setAddClockTime(Math.floor(current / 60) * 60 + position * 5);
      }
    }
  }

  function openAdd(options = {}) {
    closePopover();
    closeRowMenu(false);
    $("#addForm").reset();
    const poppy = state.view === "poppy";
    plannerEditingPlan = options.plan || null;
    plannerAddOwner = options.date && (options.owner === "us" || options.owner === state.view) ? options.owner : null;
    const plan = plannerEditingPlan;
    const editing = Boolean(plan);
    $("#poppyAddOptions").hidden = !poppy;
    $("#addSharedFields").hidden = poppy;
    $("#addSharedFields .field-who").hidden = editing || !!plannerAddOwner;
    $("#plannerAddFields").hidden = !options.date;
    $("#plannerAvailability").hidden = !options.date;
    const extraFields = $("#plannerExtraFields");
    if (extraFields) {
      extraFields.hidden = !options.date;
      $("#addPlanCategory").value = plan?.category || options.category || "personal";
      $("#addPlanPriority").value = plan?.priority || "normal";
      $("#addPlanEnergy").value = plan?.energy || "medium";
      $("#addPlanReminder").value = Number.isInteger(plan?.reminder) ? String(plan.reminder) : "";
      $("#addPlanNotes").value = plan?.notes || "";
    }
    $("#addPlanDate").value = options.date || planDateKey();
    $("#addPlanDuration").innerHTML = durationOptions(plan?.dur || (options.duration ? options.duration + " min" : "30 min"));
    $("#plannerRepeatField").hidden = editing;
    $("#plannerRepeatEdit").hidden = !plan?.seriesId;
    const startTime = plan?.time || options.time || "16:30";
    $("#addName").value = plan?.title || options.title || "";
    $("#addTime").value = $("#addExactTime").value = startTime;
    $("#addTitle").textContent = editing ? "Edit plan" : plannerAddOwner === "us" ? "Plan time together" : "Add a plan";
    $("#addSubmitLabel").textContent = editing ? "Save plan" : plannerAddOwner === "us" ? "Add shared plan" : "Add plan";
    $("#plannerDelete").hidden = !editing;
    $("#addNameLabel").textContent = poppy ? "What are you doing?" : "What is it?";
    $("#addExactDetails").open = false;
    if (poppy) {
      addClockMode = "hour";
      $("#addPreviewName").textContent = plan?.title || "Your plan";
      renderAddClock();
      // Planner shortcuts can open the modal with a time already chosen.
      if (!plan && options.time && timeToMins(options.time) !== null) setAddClockTime(timeToMins(options.time));
    }
    clearAddError();
    refreshPlanAvailability();
    showOverlay($("#addModal"), "add", $("#addName"));
  }

  function addPlanOwner() {
    return plannerEditingPlan?.owner || plannerAddOwner ||
      (state.view === "tany" && $('#addForm input[name="owner"][value="us"]').checked ? "us" : state.view);
  }

  function plannerBusyTimes(date, owner, excludingIds) {
    const offsets = new Map([[shiftPlanDate(date, -1), -1440], [date, 0], [shiftPlanDate(date, 1), 1440]]);
    return allEvents()
      .filter((plan) => !excludingIds.has(plan.id) && offsets.has(plan.date)
        && (owner === "us" ? true : eventBelongs(plan, owner)))
      .map((plan) => {
        const start = offsets.get(plan.date) + toMinutes(plan.time);
        return [start, start + planDuration(plan)];
      });
  }

  const overlapsPlan = (slots, start, duration) => slots.some(([from, to]) => start < to && start + duration > from);

  function plannerOccurrences(date) {
    const plan = plannerEditingPlan;
    if (plan) {
      const editSeries = plan.seriesId && $("#addEditFollowing").checked;
      const shift = planDateDistance(plan.date, date);
      const following = editSeries ? state.customEvents.filter((item) => item.seriesId === plan.seriesId
        && item.seriesIndex > plan.seriesIndex && !eventDone(item.id)) : [];
      return [{ plan, date }, ...following.map((item) => ({ plan: item, date: shiftPlanDate(item.date, shift) }))];
    }
    return plannerRepeatDates(date, $("#addPlanRepeat").value).map((day) => ({ date: day }));
  }

  // Repeat rules for the planner: numeric values are weekly counts (once, 4, 8,
  // 12 occurrences); daily, weekdays and monthly materialise a useful horizon
  // as individual plans that share one seriesId.
  function plannerRepeatDates(date, rule) {
    const value = String(rule == null ? "1" : rule);
    if (/^\d+$/.test(value)) {
      const weeks = Math.max(1, Math.min(60, Number(value) || 1));
      return Array.from({ length: weeks }, (_, i) => shiftPlanDate(date, i * 7));
    }
    if (value === "daily") return Array.from({ length: 21 }, (_, i) => shiftPlanDate(date, i));
    if (value === "weekdays") {
      const out = [];
      let day = date;
      while (out.length < 30) {
        const wd = new Date(day + "T12:00:00").getDay();
        if (wd !== 0 && wd !== 6) out.push(day);
        day = shiftPlanDate(day, 1);
      }
      return out;
    }
    if (value === "monthly") {
      const base = new Date(date + "T12:00:00");
      const out = [];
      for (let i = 0; i < 12; i++) {
        const last = new Date(base.getFullYear(), base.getMonth() + i + 1, 0).getDate();
        out.push(planDateKey(new Date(base.getFullYear(), base.getMonth() + i, Math.min(base.getDate(), last), 12)));
      }
      return out;
    }
    return [date];
  }

  function refreshPlanAvailability(find = false) {
    const date = $("#addPlanDate").value;
    const time = $(state.view === "poppy" ? "#addExactTime" : "#addTime").value;
    const start = timeToMins(time);
    const duration = planDuration({ dur: $("#addPlanDuration").value });
    const occurrences = validPlanDate(date) ? plannerOccurrences(date) : [];
    const excluding = new Set(occurrences.map((item) => item.plan?.id));
    const slots = occurrences.flatMap((item) => plannerBusyTimes(item.date, addPlanOwner(), excluding));
    const conflict = $("#addPlanConflict");
    conflict.hidden = start === null || !overlapsPlan(slots, start, duration);
    conflict.textContent = conflict.hidden ? "" : occurrences.length > 1 ? "At least one occurrence overlaps another plan." : "This time overlaps another plan. You can still keep it.";
    $("#addPlanSuggestions").replaceChildren();
    $("#addSuggestionStatus").textContent = "";
    if (!find) return;
    if (!validPlanDate(date)) {
      $("#addSuggestionStatus").textContent = "Pick a date first.";
      return;
    }
    const [from, until] = PLAN_TIME_WINDOWS[$("#addTimeWindow").value] || PLAN_TIME_WINDOWS.all;
    const earliest = date === planDateKey() ? Math.max(from * 60, Math.ceil(toMinutes(nowHM()) / 15) * 15) : from * 60;
    const options = [];
    for (let minute = earliest; minute + duration <= until * 60; minute += 15) {
      if (!overlapsPlan(slots, minute, duration)) options.push(minute);
    }
    const preferred = start ?? 12 * 60;
    options.sort((a, b) => Math.abs(a - preferred) - Math.abs(b - preferred) || a - b);
    const suggestions = [];
    for (const minute of options) {
      if (suggestions.every((picked) => Math.abs(picked - minute) >= duration)) suggestions.push(minute);
      if (suggestions.length === 3) break;
    }
    $("#addSuggestionStatus").textContent = suggestions.length ? occurrences.length > 1 ? "Open times for all selected dates" : "Open times in your planner" : "No open time of this length in that window.";
    suggestions.forEach((minute) => {
      const button = document.createElement("button");
      button.className = "chip-btn";
      button.type = "button";
      button.textContent = fmtClock(minute);
      button.addEventListener("click", () => {
        if (state.view === "poppy") setAddClockTime(minute);
        else {
          $("#addTime").value = minsToTime(minute);
          refreshPlanAvailability();
        }
        $("#addFindTime").focus();
        $("#addSuggestionStatus").textContent = "Time set to " + fmtClock(minute) + ".";
      });
      $("#addPlanSuggestions").append(button);
    });
  }

  function clearAddError() {
    const err = $("#addError");
    if (err) err.hidden = true;
    $$("#addForm .is-invalid").forEach((field) => {
      field.classList.remove("is-invalid");
      field.removeAttribute("aria-invalid");
    });
  }

  function showAddError(message, field) {
    const err = $("#addError");
    if (err) { err.textContent = message; err.hidden = false; }
    if (field) {
      if (field.classList.contains("is-invalid")) field.classList.remove("is-invalid");
      void field.offsetWidth;
      field.classList.add("is-invalid");
      field.setAttribute("aria-invalid", "true");
      field.focus();
    }
  }

  // Planner metadata saved from the add/edit modal (category, priority, energy,
  // reminder minutes and notes). Leaving extras blank removes them again.
  function applyPlanExtra(plan, extra) {
    if (!plan || !extra) return;
    plan.category = extra.category;
    plan.priority = extra.priority;
    plan.energy = extra.energy;
    plan.icon = PLAN_CATEGORY_ICONS[extra.category] || plan.icon || "i-sparkles";
    if (extra.notes) plan.notes = extra.notes; else delete plan.notes;
    if (extra.reminder === undefined) delete plan.reminder; else plan.reminder = extra.reminder;
  }

  function onAddSubmit(e) {
    e.preventDefault();
    const nameEl = $("#addName");
    const poppy = state.view === "poppy";
    const timeEl = $(poppy ? "#addExactTime" : "#addTime");
    const name = nameEl.value.trim().replace(/\s+/g, " ");
    const time = timeEl.value;
    const dateEl = $("#addPlanDate");
    const date = dateEl.value;
    const dur = $("#addPlanDuration").value || "30 min";
    const owner = addPlanOwner();
    if (!name) { showAddError("Enter a plan name.", nameEl); return; }
    if (!time) {
      if (poppy) $("#addExactDetails").open = true;
      showAddError("Enter a time.", timeEl);
      return;
    }
    if (!validPlanDate(date)) { showAddError("Choose a date for the plan.", dateEl); return; }

    const snap = snapshotState();
    const plan = plannerEditingPlan;
    const occurrences = plannerOccurrences(date);
    if (occurrences.some((item) => !validPlanDate(item.date))) { showAddError("Choose an earlier date for these plans.", dateEl); return; }
    const id = plan?.id || uid("custom-");
    const fromPlanner = !$("#plannerAddFields").hidden;
    let extra = null;
    if (fromPlanner && $("#plannerExtraFields") && !$("#plannerExtraFields").hidden) {
      const category = $("#addPlanCategory").value;
      const priority = $("#addPlanPriority").value;
      const energy = $("#addPlanEnergy").value;
      const reminderRaw = $("#addPlanReminder").value;
      extra = {
        category: PLAN_CATEGORIES.indexOf(category) >= 0 ? category : "personal",
        priority: PLAN_PRIORITIES.indexOf(priority) >= 0 ? priority : "normal",
        energy: PLAN_ENERGIES.indexOf(energy) >= 0 ? energy : "medium",
        notes: $("#addPlanNotes").value.trim().slice(0, 600),
        reminder: reminderRaw === "" ? undefined : (Number.isInteger(Number(reminderRaw)) ? Number(reminderRaw) : undefined)
      };
    }
    if (plan) {
      occurrences.forEach((item) => {
        const saved = state.customEvents.find((entry) => entry.id === item.plan.id);
        if (!saved) return;
        saved.date = item.date;
        const previous = state.edits[saved.id] || {};
        const patch = saved.owner === "split"
          ? { parts: { ...previous.parts, [state.view]: { ...previous.parts?.[state.view], title: name } } }
          : { title: name };
        state.edits[saved.id] = { ...previous, ...patch, time, dur };
        applyPlanExtra(saved, extra);
      });
    } else {
      const seriesId = occurrences.length > 1 ? uid("series-") : null;
      occurrences.forEach((item, i) => state.customEvents.push({
        id: i ? uid("custom-") : id, date: item.date, time, dur, title: name, meta: "", owner,
        icon: "i-sparkles", custom: true, ...(seriesId ? { seriesId, seriesIndex: i } : {}),
        ...(extra ? {
          category: extra.category, priority: extra.priority, energy: extra.energy,
          icon: PLAN_CATEGORY_ICONS[extra.category] || "i-sparkles", createdAt: Date.now(),
          ...(extra.notes ? { notes: extra.notes } : {}),
          ...(extra.reminder !== undefined ? { reminder: extra.reminder } : {})
        } : {})
      }));
    }
    if (fromPlanner) state.plannerDate = date;
    persist();
    hideOverlay();
    renderTimeline(true);
    updateDerived();
    if (fromPlanner) {
      $("#weekDays").querySelector(".is-active")?.focus({ preventScroll: true });
    } else setTimeout(() => {
      const row = $(`.tl-row[data-event="${cssEscape(id)}"]`);
      if (!row) return;
      row.scrollIntoView({ behavior: prefersReduced() ? "auto" : "smooth", block: "center" });
      row.classList.add("is-flash");
      setTimeout(() => row.classList.remove("is-flash"), 1300);
    }, 80);
    const message = occurrences.length > 1
      ? occurrences.length + (plan ? " plans updated." : " weekly plans added.")
      : plan ? "Plan updated." : "Plan added at " + time + ".";
    toast(message, undoSnapshot(snap));
  }

  /* ---------- Settings ---------- */
  function openSettings() {
    closePopover();
    closeRowMenu(false);
    closeResetConfirm(false);
    syncSettingsCards();
    showOverlay($("#settingsModal"), "settings", $("#editPersonalSetup"));
  }

  function savePersonalSetup(setup, chosenAnchors, weight, weightUnit) {
    if (state.profileSetup && state.profileSetup.profile !== setup.profile) return "This browser already has a Dear Me profile.";
    const previous = state;
    state = snapshotState();
    state.profileSetup = setup;
    state.view = setup.profile;
    const care = wellState();
    try {
      if (weight) {
        care.logs.weight.push(bodyProgress.initialWeight(weight, weightUnit));
        care.config.bodyProgress ||= { measurements: [], victories: [] };
        care.config.bodyProgress.unit = weightUnit;
      }
      const today = planDateKey();
      const priorSleepDefaults = sleepDefaults(today, previous, state.view);
      if (!care.logs.sleep.some((entry) => entry.date === today) &&
          !sleepDirty && sameSaveValue(care.sleepSheet, priorSleepDefaults)) care.sleepSheet = sleepDefaults(today);
    } catch (error) {
      state = previous;
      return error.message;
    }
    const list = state.rituals[state.view];
    const titles = new Set(list.map((item) => item.title.toLowerCase()));
    const additions = chosenAnchors.filter(({ id, title }) => {
      const name = title.toLowerCase();
      if (titles.has(name) || (id && list.some((item) => item.id === "setup-" + id))) return false;
      titles.add(name);
      return true;
    });
    if (list.length + additions.length > MAX_RITUALS) {
      state = previous;
      const available = MAX_RITUALS - list.length;
      return "You can add " + available + " more " + (available === 1 ? "anchor" : "anchors") + ". Uncheck a suggestion or remove a custom anchor.";
    }
    for (const { id, title, icon } of additions) {
      list.push({ id: id ? "setup-" + id : uid("r"), title, icon, meta: "", week: null });
    }
    if (!persist()) { state = previous; return storageIssue; }
    if (previous.view !== state.view) {
      resetSleepDraft(true);
      moodTags = [];
      checkinTags = [];
      expanded.clear();
      editingId = null;
    }
    dismissToast();
    renderAll(false);
    planner?.render();
    if (currentPage() === "movement") movement?.enter();
    syncTitle();
    return "";
  }

  function toggleRoutineItem(id) {
    const setup = state.profileSetup;
    if (!setup?.routine[id]) return;
    const date = planDateKey();
    const before = snapshotState();
    const selected = new Set(setup.completed[date]);
    if (selected.has(id)) selected.delete(id);
    else selected.add(id);
    if (selected.size) setup.completed[date] = [...selected];
    else delete setup.completed[date];
    if (!persist()) state = before;
    renderTimeline(false);
  }

  function adjustRoutineToday(wake) {
    const setup = state.profileSetup;
    if (!setup?.routine.wake) return;
    const previous = setup.override;
    setup.override = wake ? { date: planDateKey(), wake } : null;
    if (!persist()) setup.override = previous;
    renderTimeline(false);
  }

  /* ---------- Today dashboard overview, quick logging & customisation ---------- */
  function dashCfg(view) {
    const key = view || state.view;
    if (!state.dashboard || typeof state.dashboard !== "object") state.dashboard = { poppy: makeDashboard(), tany: makeDashboard() };
    state.dashboard[key] = sanitizeDashboard(state.dashboard[key]);
    return state.dashboard[key];
  }

  function applyDashboardLayout() {
    const host = $("#todayWidgets");
    if (!host) return;
    const cfg = dashCfg();
    const map = {};
    $$("[data-dash-widget]", host).forEach((el) => { map[el.dataset.dashWidget] = el; });
    cfg.order.forEach((id) => {
      const el = map[id];
      if (!el) return;
      el.hidden = cfg.hidden.indexOf(id) >= 0;
      host.appendChild(el);
    });
  }

  function fmtFocusClock(ms) {
    const sec = Math.floor(Math.max(0, ms) / 1000);
    const h = Math.floor(sec / 3600), m = Math.floor(sec / 60) % 60, s = sec % 60;
    const p2 = (n) => String(n).padStart(2, "0");
    return h > 0 ? h + ":" + p2(m) + ":" + p2(s) : p2(m) + ":" + p2(s);
  }

  function renderTodayStats() {
    if (!$("#todayStats")) return;
    const events = visibleEvents();
    const pDone = events.filter((e) => eventDone(e.id)).length;
    const pTotal = events.length;
    const pPct = pTotal ? Math.round((pDone / pTotal) * 100) : 0;
    const setText = (sel, text) => { const el = $(sel); if (el) el.textContent = text; };
    setText("#statPlansVal", pDone + "/" + pTotal);
    setText("#statPlansSub", pTotal ? pPct + "% kept" : "No plans");

    const rituals = state.rituals[state.view] || [];
    const rChecks = state.checks.rituals[state.view] || {};
    const w = wellState();
    const linked = w.config.movement?.anchor;
    const rDone = rituals.filter((r) => r.id === linked ? runDistance(w) >= w.config.targets.runKm : !!rChecks[r.id]).length;
    setText("#statAnchorsVal", rDone + "/" + rituals.length);
    setText("#statAnchorsSub", !rituals.length ? "None yet" : rDone === rituals.length ? "All kept" : (rituals.length - rDone) + " left");

    const basics = todayBasics(w);
    const basicsDone = basics.filter((b) => basicDone(w, b)).length;
    const careScore =
      (w.water > 0 ? 1 : 0) +
      (w.protein > 0 ? 1 : 0) +
      (w.sleep > 0 ? 1 : 0) +
      (runDistance(w) > 0 ? 1 : 0) +
      (w.mood > 0 ? 1 : 0) +
      (basicsDone > 0 ? 1 : 0);
    setText("#statCareVal", careScore + "/6");
    setText("#statCareSub", careScore === 6 ? "All logged" : "logged");

    const session = state.plannerFocus;
    const f = session && (!session.who || session.who === state.view) && events.some((event) => event.id === session.planId) ? session : null;
    const focusVal = $("#statFocusVal");
    const focusSub = $("#statFocusSub");
    if (f) {
      const elapsed = (Number(f.accumulated) || 0) + (f.running && f.startedAt ? Math.max(0, Date.now() - f.startedAt) : 0);
      if (focusVal) {
        focusVal.setAttribute("data-pt-focus-clock", "");
        focusVal.textContent = fmtFocusClock(elapsed);
      }
      if (focusSub) focusSub.textContent = f.running ? "Focusing now" : "Paused";
    } else {
      if (focusVal) {
        focusVal.removeAttribute("data-pt-focus-clock");
        focusVal.textContent = "—";
      }
      if (focusSub) focusSub.textContent = "Open planner";
    }
  }

  function renderTodayCare() {
    const host = $("#todayCareGrid");
    if (!host) return;
    const w = wellState();
    const cfg = careCfg(w);
    const p = persona();
    const eb = $("#todayCareEyebrow");
    if (eb) eb.textContent = p.name + "’s care · quick log";

    const ids = cfg.order.filter((id) => DASH_CARE_KEYS.indexOf(id) >= 0 && cfg.hidden.indexOf(id) < 0);
    const cards = ids;
    if (!cards.length) { host.innerHTML = '<p class="tml-empty">No quick-log cards are visible. Open Care to manage your cards.</p>'; return; }

    host.innerHTML = cards.map((id) => {
      if (id === "water") {
        const pct = cfg.targets.water > 0 ? Math.min(100, Math.round((w.water / cfg.targets.water) * 100)) : 0;
        return `<div class="tcc-card" data-dash-care-card="care" tabindex="0" role="link" aria-label="Water: ${fmtInt(w.water)} of ${fmtInt(cfg.targets.water)} ml. Open Everyday care.">
          <div class="tcc-head"><span class="tcc-title">${icon("i-care-water")}<span>Water</span></span><span class="tcc-pct">${pct}%</span></div>
          <div class="tcc-val"><strong>${fmtInt(w.water)}</strong> <small>/ ${fmtInt(cfg.targets.water)} ml</small></div>
          <div class="tcc-bar"><span style="width:${pct}%"></span></div>
          <button class="tcc-quick" type="button" data-dash-care-quick="water">+${fmtInt(cfg.glass)} ml</button>
        </div>`;
      }
      if (id === "protein") {
        const metric = proteinMetric(w);
        const st = nutrientStats(w, metric);
        const pct = st.target > 0 ? Math.min(100, Math.round((st.value / st.target) * 100)) : 0;
        const step = metric === "protein" ? WELL_MEAL : NUTRIENTS[metric].step;
        return `<div class="tcc-card" data-dash-care-card="care" tabindex="0" role="link" aria-label="Nutrition (${esc(st.label)}): ${fmtInt(st.value)} of ${fmtInt(st.target)} ${esc(st.unit)}. Open Everyday care.">
          <div class="tcc-head"><span class="tcc-title">${icon("i-care-protein")}<span>Nutrition</span></span><span class="tcc-pct">${pct}%</span></div>
          <div class="tcc-val"><strong>${fmtInt(st.value)}</strong> <small>/ ${fmtInt(st.target)} ${esc(st.unit)}</small></div>
          <div class="tcc-bar"><span style="width:${pct}%"></span></div>
          <button class="tcc-quick" type="button" data-dash-care-quick="protein">+${fmtInt(step)} ${esc(st.unit)}</button>
        </div>`;
      }
      if (id === "sleep") {
        const logged = w.sleep > 0;
        const sheet = w.sleepSheet || { bed: 1380, wake: 420 };
        const valText = logged ? fmtSleep(w.sleep) : "Not logged";
        return `<div class="tcc-card" data-dash-care-card="care" tabindex="0" role="link" aria-label="Sleep: ${esc(valText)}. Open Everyday care.">
          <div class="tcc-head"><span class="tcc-title">${icon("i-care-sleep")}<span>Sleep</span></span><span class="tcc-pct">${logged ? Math.round((w.sleep / cfg.targets.sleep) * 100) + "%" : "—"}</span></div>
          <div class="tcc-val"><strong>${esc(valText)}</strong></div>
          <div class="tcc-sub">${esc(fmtClock(sheet.bed))} → ${esc(fmtClock(sheet.wake))}</div>
          <button class="tcc-quick" type="button" data-dash-care-quick="sleep">${logged ? "Open sleep" : "Log sleep"}</button>
        </div>`;
      }
      if (id === "move") {
        const dist = runDistance(w);
        const pct = cfg.targets.runKm > 0 ? Math.min(100, Math.round((dist / cfg.targets.runKm) * 100)) : 0;
        return `<div class="tcc-card" data-dash-care-card="movement" tabindex="0" role="link" aria-label="Movement: ${dist} of ${cfg.targets.runKm} km. Open Movement.">
          <div class="tcc-head"><span class="tcc-title">${icon("i-activity")}<span>Movement</span></span><span class="tcc-pct">${pct}%</span></div>
          <div class="tcc-val"><strong>${dist}</strong> <small>/ ${cfg.targets.runKm} km</small></div>
          <div class="tcc-bar"><span style="width:${pct}%"></span></div>
          <button class="tcc-quick" type="button" data-dash-care-quick="move">+0.5 km walk</button>
        </div>`;
      }
      if (id === "mood") {
        const cur = w.mood || 0;
        const moodText = cur ? MOOD_LABELS[cur] : "Not set";
        return `<div class="tcc-card" data-dash-care-card="care" tabindex="0" role="link" aria-label="Mood: ${esc(moodText)}. Open Everyday care.">
          <div class="tcc-head"><span class="tcc-title">${icon("i-care-mood")}<span>Mood</span></span><span class="tcc-pct">${cur ? cur + "/5" : "—"}</span></div>
          <div class="tcc-mood-row">
            <img class="tcc-mood-img" src="public/art/${state.view}-mood-${cur || 3}.webp" alt="" />
            <strong>${esc(moodText)}</strong>
          </div>
          <div class="tcc-mood-picks" role="group" aria-label="Quick mood">
            ${[1, 2, 3, 4, 5].map((n) => `<button class="tcc-mood-btn${cur === n ? " is-on" : ""}" type="button" data-dash-mood-pick="${n}" title="${esc(MOOD_LABELS[n])}" aria-label="Log mood ${esc(MOOD_LABELS[n])}" aria-pressed="${cur === n ? "true" : "false"}">${n}</button>`).join("")}
          </div>
        </div>`;
      }
      // basics
      const list = todayBasics(w);
      const done = list.filter((b) => basicDone(w, b)).length;
      const nextBasic = list.find((b) => !basicDone(w, b) && !b.link);
      const pct = list.length ? Math.round((done / list.length) * 100) : 0;
      return `<div class="tcc-card" data-dash-care-card="care" tabindex="0" role="link" aria-label="Daily basics: ${done} of ${list.length} done. Open Everyday care.">
        <div class="tcc-head"><span class="tcc-title">${icon("i-sparkles")}<span>Daily basics</span></span><span class="tcc-pct">${done}/${list.length}</span></div>
        <div class="tcc-val"><strong>${done}</strong> <small>/ ${list.length} done</small></div>
        <div class="tcc-bar"><span style="width:${pct}%"></span></div>
        <button class="tcc-quick" type="button" data-dash-care-quick="basics"${!nextBasic ? ' disabled' : ""}>${nextBasic ? "Tick " + esc(nextBasic.label) : (list.length ? "All ticked" : "None set")}</button>
      </div>`;
    }).join("");
  }

  function dashQuickMove(originEl) {
    const w = wellState();
    const snap = snapshotState();
    const today = planDateKey();
    w.logs.move.push({ id: uid("mv"), kind: "move", type: "Walk", km: 0.5, min: 0, seconds: 0, date: today, note: "Quick log", at: nowHM() });
    persist();
    renderWellness();
    renderRituals();
    const dist = runDistance(w);
    const goal = careCfg(w).targets.runKm;
    if (dist >= goal && dist - 0.5 < goal) burst(originEl, true);
    toast("Logged +0.5 km walk.", undoSnapshot(snap));
  }

  function dashQuickMood(level, originEl) {
    const w = wellState();
    const v = Math.min(5, Math.max(1, Number(level) || 3));
    const snap = snapshotState();
    w.mood = v;
    w.logs.mood.push({ id: uid("m"), kind: "mood", mood: v, tags: [], note: "", at: nowHM(), date: planDateKey() });
    persist();
    renderWellness();
    if (v >= 4) burst(originEl, false);
    toast("Mood logged: " + MOOD_LABELS[v] + ".", undoSnapshot(snap));
  }

  function dashQuickBasics() {
    const w = wellState();
    const list = todayBasics(w);
    const next = list.find((b) => !basicDone(w, b) && !b.link);
    if (!next) { goToPage("care"); return; }
    toggleBasic(next.id);
  }

  function renderTodayUpcoming() {
    const upList = $("#todayUpcomingList");
    const remList = $("#todayRemindersList");
    if (!upList || !remList) return;
    const today = planDateKey();
    const horizon = shiftPlanDate(today, 14);
    const upcoming = allEvents()
      .filter((e) => eventBelongs(e, state.view) && !eventDone(e.id) && e.date > today && e.date <= horizon)
      .sort((a, b) => (a.date === b.date ? (a.time < b.time ? -1 : a.time > b.time ? 1 : 0) : (a.date < b.date ? -1 : 1)));

    const upCount = $("#todayUpcomingCount");
    if (upCount) upCount.textContent = upcoming.length ? upcoming.length + " ahead" : "";
    upList.innerHTML = upcoming.length
      ? upcoming.slice(0, 4).map((e) => {
          const day = niceDate(e.date);
          return `<button class="tml-row" type="button" data-dash-upcoming="${esc(e.date)}">
            <span class="tml-when">${esc(day)}</span>
            <span class="tml-title">${esc(eventTitle(e))}${e.owner === "us" ? ' <em class="tml-tag">Together</em>' : ""}</span>
            <span class="tml-time">${esc(e.time)}</span>
          </button>`;
        }).join("")
      : '<p class="tml-empty">No upcoming plans in the next 2 weeks.</p>';

    const now = Date.now();
    const tomorrow = shiftPlanDate(today, 1);
    const todayReminders = allEvents()
      .filter((event) => eventBelongs(event, state.view) && !eventDone(event.id) &&
        event.date >= today && event.date <= tomorrow && event.reminder !== -1)
      .map((event) => {
        const lead = Number.isInteger(event.reminder) && event.reminder >= 0 ? event.reminder : 10;
        const when = new Date(new Date(event.date + "T" + event.time).getTime() - lead * 60000);
        return { title: eventTitle(event), when, lead };
      })
      .filter(({ when }) => Number.isFinite(when.getTime()) && planDateKey(when) === today && when.getTime() >= now)
      .sort((a, b) => a.when - b.when);
    const unreadNotifs = visibleNotifications().filter((n) => !n.readBy.includes(state.view)).length;
    const remCount = $("#todayReminderCount");
    if (remCount) remCount.textContent = unreadNotifs ? unreadNotifs + " unread" : (todayReminders.length ? todayReminders.length + " active" : "");

    remList.innerHTML = todayReminders.length
      ? todayReminders.slice(0, 4).map((r) => `<a class="tml-row" href="#/planner">
          <span class="tml-bell">${icon("i-bell")}</span>
          <span class="tml-title">${esc(r.title)} <em class="tml-tag">${r.lead === 0 ? "At start" : r.lead + "m before"}</em></span>
          <span class="tml-time">${esc(minsToTime(r.when.getHours() * 60 + r.when.getMinutes()))}</span>
        </a>`).join("")
      : '<p class="tml-empty">No reminders queued for today.</p>';
  }

  function renderTodayShared() {
    const togetherBody = $("#todayTogetherBody");
    const moneyBody = $("#todayMoneyBody");
    const noteBody = $("#todayNoteBody");
    if (!togetherBody || !moneyBody || !noteBody) return;

    const today = planDateKey();
    const togetherPlans = allEvents()
      .filter((e) => e.owner === "us" && e.date >= today && !eventDone(e.id))
      .sort((a, b) => (a.date === b.date ? (a.time < b.time ? -1 : a.time > b.time ? 1 : 0) : (a.date < b.date ? -1 : 1)));
    const tCount = $("#todayTogetherCount");
    if (tCount) tCount.textContent = togetherPlans.length ? String(togetherPlans.length) : "0";
    togetherBody.innerHTML = togetherPlans.length
      ? togetherPlans.slice(0, 2).map((e) => `<div class="tsc-line"><strong>${esc(e.date === today ? "Today" : niceDate(e.date))} ${esc(e.time)}</strong> · ${esc(eventTitle(e))}</div>`).join("")
      : '<div class="tsc-muted">No shared plans queued yet.</div>';

    const curMonth = finMonthKey(new Date());
    const totals = finMonthTotals(curMonth);
    const budget = state.finance.budgetCurrency === finCurrency() ? state.finance.budget : 0;
    const pct = budget > 0 ? Math.min(100, Math.round((totals.spent / budget) * 100)) : 0;
    const over = budget > 0 && totals.spent > budget;
    const latest = state.finance.entries.find((e) => e.date.slice(0, 7) === curMonth);
    const mEl = $("#todayMoneyMonth");
    if (mEl) mEl.textContent = finMonthLabel(curMonth).split(" ")[0];
    moneyBody.innerHTML = `
      <div class="tsc-money-fig"><strong>${esc(finMoney(totals.spent))}</strong>${budget > 0 ? ` <small>of ${esc(finMoney(budget))}</small>` : ""}</div>
      <div class="tsc-bar"><span class="${over ? "is-over" : ""}" style="width:${pct}%"></span></div>
      <div class="tsc-muted">${latest ? "Latest: " + esc(latest.title) + " · " + esc(finMoney(latest.amount, latest.currency)) : "No entries this month."}</div>
    `;

    const partnerName = state.view === "poppy" ? "Tany" : "Poppy";
    const p = persona();
    const fromEl = $("#todayNoteFrom");
    if (fromEl) fromEl.textContent = "From " + partnerName;
    const snippet = p.noteText.length > 88 ? p.noteText.slice(0, 88).trimEnd() + "…" : p.noteText;
    noteBody.innerHTML = `<p class="tsc-quote">“${esc(snippet)}”</p>`;
  }

  function renderTodayDashboard() {
    applyDashboardLayout();
    renderTodayStats();
    renderTodayCare();
    renderTodayUpcoming();
    renderTodayShared();
    littleHome?.render();
  }

  function renderDashModal() {
    const list = $("#dashWidgetList");
    if (!list) return;
    const cfg = dashCfg();
    const p = persona();
    const eb = $("#dashModalEyebrow");
    if (eb) eb.textContent = p.name + "’s Today view";
    list.innerHTML = cfg.order.map((id, i) => {
      const hidden = cfg.hidden.indexOf(id) >= 0;
      const label = DASH_WIDGET_LABELS[id] || id;
      return `<li class="care-row${hidden ? " is-off" : ""}" data-dash-row="${esc(id)}">
        <label class="care-vis"><input type="checkbox" data-dash-vis="${esc(id)}"${hidden ? "" : " checked"} /><span class="care-row-name">${esc(label)}</span></label>
        <span class="care-row-actions">
          <button class="care-arrow" type="button" data-dash-up="${esc(id)}" aria-label="Move ${esc(label)} up"${i === 0 ? " disabled" : ""}>${icon("i-chevron-up")}</button>
          <button class="care-arrow" type="button" data-dash-down="${esc(id)}" aria-label="Move ${esc(label)} down"${i === cfg.order.length - 1 ? " disabled" : ""}>${icon("i-chevron-down")}</button>
        </span>
      </li>`;
    }).join("");
  }

  function openDashModal() {
    closePopover();
    closeRowMenu(false);
    renderDashModal();
    showOverlay($("#dashModal"), "dash", $("#dashWidgetList input") || $("#dashModal .modal-close"));
  }

  function dashMove(id, dir) {
    const cfg = dashCfg();
    const i = cfg.order.indexOf(id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= cfg.order.length) return;
    cfg.order.splice(i, 1);
    cfg.order.splice(j, 0, id);
    persist();
    applyDashboardLayout();
    renderDashModal();
    const btn = $(`[data-dash-row="${cssEscape(id)}"] ${dir < 0 ? "[data-dash-up]" : "[data-dash-down]"}`);
    if (btn) btn.focus({ preventScroll: true });
  }

  function dashToggle(id, show) {
    const cfg = dashCfg();
    const idx = cfg.hidden.indexOf(id);
    if (show && idx >= 0) cfg.hidden.splice(idx, 1);
    if (!show && idx < 0) cfg.hidden.push(id);
    if (cfg.hidden.length >= cfg.order.length) {
      cfg.hidden.splice(cfg.hidden.indexOf(id), 1);
      renderDashModal();
      toast("Keep at least one section on Today.");
      return;
    }
    persist();
    applyDashboardLayout();
    renderDashModal();
  }

  function dashResetDefaults() {
    state.dashboard[state.view] = makeDashboard();
    persist();
    applyDashboardLayout();
    renderDashModal();
    toast("Today dashboard restored to defaults.");
  }

  /* ---------- Command palette ---------- */
  function getCommands() {
    const next = nextEvent();
    const svgIcon = (id) => `<span class="pi-icon">${icon(id)}</span>`;
    const me = persona().name;
    return [
      ...Object.keys(PAGE_TITLES).map((page) => ({ group: "Pages", label: PAGE_TITLES[page], sub: page === "notes" ? "Letters, shared goals and memories" : "", icon: svgIcon(PAGE_ICONS[page]), key: "Page", run: () => goToPage(page) })),
      { group: "Do something", label: "Add a plan", sub: "", icon: svgIcon("i-plus"), key: "Action", run: openAdd },
      { group: "Do something", label: "Log a glass of water", sub: "Add 250 ml to " + me + "’s water", icon: svgIcon("i-droplet"), key: "Care", run: () => logWellness("water", WELL_GLASS) },
      { group: "Do something", label: "Log a protein meal", sub: "Add 30 g to " + me + "’s protein", icon: svgIcon("i-utensils"), key: "Care", run: () => logWellness("protein", WELL_MEAL) },
      { group: "Do something", label: "Mark next plan done", sub: next ? next.time + " · " + eventTitle(next) : "Nothing left — all done", icon: svgIcon("i-check"), key: "Action", disabled: !next, run: () => markNextDone($("#heroPrimary")) },
      { group: "Do something", label: "Make it feel like yours", sub: "", icon: svgIcon("i-sliders"), key: "Settings", run: openSettings },
      { group: "Jump to", label: "Today’s rhythm", sub: "", icon: svgIcon("i-clock"), key: "Jump", run: () => scrollToSection("timeline") },
      { group: "Jump to", label: "Little anchors", sub: "", icon: svgIcon("i-sparkles"), key: "Jump", run: () => scrollToSection("rituals") },
      { group: "Start over", label: "Start fresh", sub: "Clears saved data", icon: svgIcon("i-reset"), key: "Reset", run: resetDay }
    ];
  }

  function paintPaletteSelection() {
    const nodes = $$(".palette-item", $("#paletteResults"));
    nodes.forEach((node, i) => {
      const on = i === paletteIndex;
      node.classList.toggle("is-selected", on);
      node.setAttribute("aria-selected", on ? "true" : "false");
      if (on && node.scrollIntoView) node.scrollIntoView({ block: "nearest" });
    });
  }

  function renderCommands(query) {
    const host = $("#paletteResults");
    if (!host) return;
    const q = String(query || "").trim().toLowerCase();
    paletteItems = getCommands().filter((c) => !q || (c.label + " " + c.sub + " " + c.group).toLowerCase().indexOf(q) >= 0);
    paletteIndex = 0;
    if (!paletteItems.length) {
      host.innerHTML = '<div class="palette-empty">No matching actions.</div>';
      return;
    }
    let html = "";
    let lastGroup = "";
    paletteItems.forEach((c, i) => {
      if (c.group !== lastGroup) {
        lastGroup = c.group;
        html += `<div class="palette-group">${esc(c.group)}</div>`;
      }
      html += `<button class="palette-item${i === 0 ? " is-selected" : ""}" type="button" role="option" aria-selected="${i === 0 ? "true" : "false"}" data-cmd="${i}"${c.disabled ? " disabled" : ""}>
        ${c.icon}<span class="pi-label"><strong>${esc(c.label)}</strong><small>${esc(c.sub)}</small></span>${c.key ? `<span class="pi-key">${esc(c.key)}</span>` : ""}
      </button>`;
    });
    host.innerHTML = html;
  }

  function openPalette() {
    closePopover();
    closeRowMenu(false);
    const input = $("#paletteInput");
    if (input) input.value = "";
    renderCommands("");
    // Opened from the keyboard? Return focus to the search button on close.
    const active = document.activeElement;
    const fallback = active && active !== document.body && active !== document.documentElement ? active : $(".search-btn");
    showOverlay($("#paletteModal"), "palette", input, fallback);
  }

  function movePalette(delta) {
    if (!paletteItems.length) return;
    paletteIndex = (paletteIndex + delta + paletteItems.length) % paletteItems.length;
    paintPaletteSelection();
  }

  function runCommand(cmd) {
    if (!cmd || cmd.disabled) return;
    hideOverlay();
    setTimeout(() => { if (typeof cmd.run === "function") cmd.run(); }, 24);
  }

  /* ---------- Events ---------- */
  function onDocumentClick(e) {
    const t = e.target;
    if (!(t instanceof Element)) return;

    // Row context menu items first, then outside-click closing.
    const menuAct = t.closest("[data-menu-action]");
    if (menuAct) { runMenuAction(menuAct.dataset.menuAction, menuEventId); return; }
    if (!$("#rowMenu") || !$("#rowMenu").hidden) {
      const moreBtn = t.closest("[data-menu-event]");
      if (!t.closest("#rowMenu") && !moreBtn) closeRowMenu(false);
    }

    const bell = t.closest('[data-action="notifications"]');
    if (bell) { togglePopover(); return; }
    if (!t.closest(".bell-wrap")) closePopover();
    const napPop = $("#napPopover");
    if (napPop && !napPop.hidden && !t.closest("#napPopover") && !t.closest("#napToggle")) {
      napPop.hidden = true;
      $("#napToggle")?.setAttribute("aria-expanded", "false");
    }

    if (t.classList.contains("modal-backdrop") || t.classList.contains("palette-backdrop")) { hideOverlay(); return; }
    if (t.closest("[data-close]")) { hideOverlay(); return; }

    const cmdEl = t.closest(".palette-item");
    if (cmdEl) { runCommand(paletteItems[Number(cmdEl.dataset.cmd)]); return; }

    if (t.closest("#heroPose")) { cyclePose(); return; }

    if (t.closest("#sidebarToggle")) { toggleSidebar(); return; }
    if (t.closest("#noteToggle") || (noteSealed && t.closest(".note-letter"))) { toggleNote(); return; }

    // Everyday care (all delegated care widgets + customisation panel)
    if (onWellnessClick(e, t)) return;

    // Today dashboard quick actions & customisation
    const dashQuick = t.closest("[data-dash-care-quick]");
    if (dashQuick) {
      const kind = dashQuick.dataset.dashCareQuick;
      if (kind === "water") logWater(careCfg(wellState()).glass, dashQuick, { src: "dash" });
      else if (kind === "protein") {
        const metric = proteinMetric(wellState());
        logProteinActive(metric === "protein" ? WELL_MEAL : NUTRIENTS[metric].step, dashQuick);
      } else if (kind === "sleep") { if (wellState().sleep > 0) goToPage("sleep"); else quickLogSleep(dashQuick); }
      else if (kind === "move") dashQuickMove(dashQuick);
      else if (kind === "basics") dashQuickBasics();
      return;
    }
    const dashMoodPick = t.closest("[data-dash-mood-pick]");
    if (dashMoodPick) { dashQuickMood(Number(dashMoodPick.dataset.dashMoodPick), dashMoodPick); return; }
    const dashCareCard = t.closest("[data-dash-care-card]");
    if (dashCareCard) { goToPage(dashCareCard.dataset.dashCareCard); return; }
    const dashUpcomingBtn = t.closest("[data-dash-upcoming]");
    if (dashUpcomingBtn) {
      const date = dashUpcomingBtn.dataset.dashUpcoming;
      if (validPlanDate(date)) { state.plannerDate = date; persist(); }
      goToPage("planner");
      return;
    }
    const dashStat = t.closest("[data-dash-stat]");
    if (dashStat && dashStat.dataset.dashStat === "anchors") {
      if ($("#rituals")?.closest("[data-dash-widget]")?.hidden) { openDashModal(); return; }
      $("#rituals")?.scrollIntoView({ behavior: prefersReduced() ? "auto" : "smooth", block: "start" });
      return;
    }
    const dashUp = t.closest("[data-dash-up]");
    if (dashUp) { dashMove(dashUp.dataset.dashUp, -1); return; }
    const dashDown = t.closest("[data-dash-down]");
    if (dashDown) { dashMove(dashDown.dataset.dashDown, 1); return; }
    if (t.closest("#dashResetBtn")) { dashResetDefaults(); return; }
    if (t.closest("#dashOpenCareCust")) { hideOverlay(false); setTimeout(openCareModal, 20); return; }

    if (t.closest("#resetCancelBtn")) { closeResetConfirm(true); return; }
    if (t.closest("#resetConfirmBtn")) { resetDay(true); return; }

    const actionEl = t.closest("[data-action]");
    if (actionEl) {
      const action = actionEl.dataset.action;
      if (action === "search") openPalette();
      else if (action === "directory") openPageDirectory();
      else if (action === "add") openAdd();
      else if (action === "settings") openSettings();
      else if (action === "customize-today") openDashModal();
      else if (action === "read-all") markAllRead();
      else if (action === "reset") {
        if (actionEl.closest("#settingsModal")) openResetConfirm();
        else resetDay(false);
      }
      return;
    }

    // Sidebar, mobile and brand links are real hash links. Re-clicking the page
    // you are already on simply glides back to the top.
    const directoryLink = t.closest("#pageDirectoryLinks [data-page]");
    if (directoryLink) hideOverlay(false);
    const navLink = directoryLink || t.closest(".nav-item[data-page], .mobile-nav [data-page], .brand[data-page]");
    if (navLink) {
      const page = navLink.dataset.page;
      if (PAGE_TITLES[page] && currentPage() === page) {
        e.preventDefault();
        pendingScrollId = null;
        window.scrollTo({ top: 0, behavior: prefersReduced() ? "auto" : "smooth" });
      }
      return;
    }

    // Anchors: add form and remove button
    if (t.closest("[data-add-ritual]")) { openAddRitual(); return; }
    if (t.closest("[data-add-cancel]")) { closeAddRitual(true); return; }
    const delRitualBtn = t.closest("[data-del-ritual]");
    if (delRitualBtn) { deleteRitual(delRitualBtn.dataset.delRitual); return; }

    const checkBtn = t.closest("[data-check]");
    if (checkBtn) { handleCheck(checkBtn); return; }

    // Timeline row controls
    const expandBtn = t.closest("[data-expand]");
    if (expandBtn) { toggleExpanded(expandBtn.dataset.expand); return; }
    const editStart = t.closest("[data-edit-start]");
    if (editStart) { startEdit(editStart.dataset.editStart); return; }
    const editCancel = t.closest("[data-edit-cancel]");
    if (editCancel) { cancelEdit(); return; }
    const menuBtn = t.closest("[data-menu-event]");
    if (menuBtn) {
      const id = menuBtn.dataset.menuEvent;
      if (!$("#rowMenu").hidden && menuEventId === id) { closeRowMenu(false); return; }
      const r = menuBtn.getBoundingClientRect();
      openRowMenu(id, r.right - 196, r.bottom + 6, menuBtn);
      return;
    }
    const tickBtn = t.closest("[data-toggle-event]");
    if (tickBtn) { toggleEvent(tickBtn.dataset.toggleEvent); return; }
    const delBtn = t.closest("[data-delete]");
    if (delBtn) { deleteCustomEvent(delBtn.dataset.delete); return; }
  }

  function onDocumentKeydown(e) {
    if (onboarding?.open) return;
    const key = e.key;
    const menu = $("#rowMenu");
    if (key === "Escape" && menu && !menu.hidden) {
      e.preventDefault();
      closeRowMenu(true);
      return;
    }
    if (menu && !menu.hidden && e.target instanceof Element && e.target.closest("#rowMenu") && ["ArrowDown", "ArrowUp", "Home", "End"].indexOf(key) >= 0) {
      const items = $$(".context-item:not([disabled])", menu);
      if (!items.length) return;
      e.preventDefault();
      const idx = items.indexOf(document.activeElement);
      let nextIdx = idx;
      if (key === "ArrowDown") nextIdx = (idx + 1 + items.length) % items.length;
      else if (key === "ArrowUp") nextIdx = (idx - 1 + items.length) % items.length;
      else if (key === "Home") nextIdx = 0;
      else if (key === "End") nextIdx = items.length - 1;
      items[nextIdx].focus();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && key.toLowerCase() === "k") {
      e.preventDefault();
      if (openOverlay && openOverlay.type === "palette") hideOverlay();
      else openPalette();
      return;
    }
    if (key === "Escape") {
      if (openOverlay) { e.preventDefault(); hideOverlay(); }
      else if (addKind) { e.preventDefault(); closeAddRitual(true); }
      else if ($("#napPopover") && !$("#napPopover").hidden) { e.preventDefault(); toggleNapPopover(false); }
      else closePopover();
      return;
    }
    if (openOverlay && key === "Tab") {
      const list = $$(FOCUSABLE, openOverlay.el).filter((el) => el.getClientRects().length > 0);
      if (!list.length) { e.preventDefault(); return; }
      const first = list[0];
      const last = list[list.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && (active === first || !openOverlay.el.contains(active))) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (active === last || !openOverlay.el.contains(active))) { e.preventDefault(); first.focus(); }
    }
  }

  function bindTimeline() {
    const list = $("#timelineList");
    if (!list) return;
    list.addEventListener("submit", onTimelineSubmit);
    list.addEventListener("keydown", onTimelineKeydown);
    list.addEventListener("click", (event) => {
      const button = event.target.closest("[data-routine-tick]");
      if (button) toggleRoutineItem(button.dataset.routineTick);
    });

    // Drag a row by its handle; drop on another row to swap their times.
    list.addEventListener("dragstart", (e) => {
      const grip = e.target instanceof Element ? e.target.closest(".tl-grip") : null;
      if (!grip) { e.preventDefault(); return; }
      const row = grip.closest(".tl-row[data-event]");
      if (!row) return;
      dragId = row.dataset.event;
      closeRowMenu(false);
      try {
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", dragId);
      } catch (err) {}
      requestAnimationFrame(() => row.classList.add("is-dragging"));
    });
    list.addEventListener("dragover", (e) => {
      if (!dragId) return;
      const row = e.target instanceof Element ? e.target.closest(".tl-row[data-event]") : null;
      if (!row || row.dataset.event === dragId) return;
      e.preventDefault();
      try { e.dataTransfer.dropEffect = "move"; } catch (err) {}
      if (!row.classList.contains("is-drop-target")) {
        $$(".tl-row.is-drop-target", list).forEach((r) => r.classList.remove("is-drop-target"));
        row.classList.add("is-drop-target");
      }
    });
    list.addEventListener("dragleave", (e) => {
      const row = e.target instanceof Element ? e.target.closest(".tl-row[data-event]") : null;
      if (row && !(e.relatedTarget instanceof Node && row.contains(e.relatedTarget))) row.classList.remove("is-drop-target");
    });
    list.addEventListener("drop", (e) => {
      const row = e.target instanceof Element ? e.target.closest(".tl-row[data-event]") : null;
      if (!dragId) return;
      e.preventDefault();
      const from = dragId;
      dragId = null;
      $$(".tl-row.is-dragging, .tl-row.is-drop-target", list).forEach((r) => r.classList.remove("is-dragging", "is-drop-target"));
      if (row && row.dataset.event !== from) swapTimes(from, row.dataset.event);
    });
    list.addEventListener("dragend", () => {
      dragId = null;
      $$(".tl-row.is-dragging, .tl-row.is-drop-target", list).forEach((r) => r.classList.remove("is-dragging", "is-drop-target"));
    });
    list.addEventListener("contextmenu", (e) => {
      const row = e.target instanceof Element ? e.target.closest(".tl-row[data-event]") : null;
      if (!row || (e.target instanceof Element && e.target.closest(".tl-edit-form"))) return;
      e.preventDefault();
      openRowMenu(row.dataset.event, e.clientX, e.clientY, $(".tl-more", row));
    });
  }

  function bindEvents() {
    $("#heroPose").addEventListener("pointerenter", preloadPoses);
    $("#heroPose").addEventListener("focus", preloadPoses);
    const selectPeriodButton = (event) => {
      const day = event.target.closest("[data-period-date]");
      if (day) {
        selectPeriodDate(day.dataset.periodDate);
        if (day.closest("#periodHistory")) $("#periodDate").focus();
      }
    };
    $("#periodWeek").addEventListener("click", selectPeriodButton);
    $("#periodHistory").addEventListener("click", selectPeriodButton);
    $("#periodDate").addEventListener("change", (event) => selectPeriodDate(event.target.value));
    $("#periodForm").addEventListener("submit", (event) => {
      event.preventDefault();
      if (state.view !== "poppy") return;
      const date = $("#periodDate").value;
      const flow = $("#periodFlow").value;
      if (!validPlanDate(date) || date > planDateKey() || !PERIOD_FLOWS.includes(flow)) return;
      const snap = snapshotState();
      state.period = state.period.filter((item) => item.date !== date);
      state.period.push({ date, flow, note: cleanText($("#periodNote").value, 160) });
      persist();
      renderPeriodTracker();
      toast("Period entry saved.", undoSnapshot(snap));
    });
    $("#periodRemove").addEventListener("click", () => {
      if (state.view !== "poppy") return;
      const snap = snapshotState();
      state.period = state.period.filter((item) => item.date !== $("#periodDate").value);
      persist();
      renderPeriodTracker();
      $("#periodDate").focus();
      toast("Period entry removed.", undoSnapshot(snap));
    });
    document.addEventListener("click", onDocumentClick);
    bindWellness();
    document.addEventListener("keydown", onDocumentKeydown);
    bindTimeline();

    const undo = $("#toastUndo");
    if (undo) undo.addEventListener("click", undoLast);

    // Clicking the ground of a menu (not on a button) keeps it open.
    const rowMenu = $("#rowMenu");
    if (rowMenu) rowMenu.addEventListener("click", (e) => { if (e.target === rowMenu) e.stopPropagation(); });

    // The anchor inline add form is re-rendered, so delegate its events.
    document.addEventListener("submit", (e) => {
      if (!(e.target instanceof Element)) return;
      if (e.target.closest("[data-add-form]")) { onAddRitualSubmit(e); return; }
      if (e.target.closest("[data-well-form]")) onWellnessSubmit(e);
    });
    document.addEventListener("input", (e) => {
      if (!(e.target instanceof Element)) return;
      const input = e.target.closest("[data-add-form] input");
      if (input) {
        input.classList.remove("is-invalid");
        const err = $("[data-add-error]", input.closest("[data-add-form]"));
        if (err) err.hidden = true;
        return;
      }
      const wellInput = e.target.closest("[data-well-form] input");
      const wellForm = wellInput ? wellInput.closest("[data-well-form]") : null;
      if (wellForm) clearWellnessError(wellForm.dataset.wellForm);
    });

    $("#addForm").addEventListener("submit", onAddSubmit);
    $("#addFindTime").addEventListener("click", () => refreshPlanAvailability(true));
    $("#plannerDelete").addEventListener("click", () => {
      if (!plannerEditingPlan) return;
      hideOverlay();
      deleteCustomEvent(plannerEditingPlan.id);
      $("#weekDays .is-active")?.focus({ preventScroll: true });
    });
    $("#poppyAddOptions").addEventListener("click", handleAddClockClick);
    $("#addName").addEventListener("input", (e) => {
      clearAddError();
      $("#addPreviewName").textContent = e.target.value.trim() || "Your plan";
    });
    $("#addForm").addEventListener("change", (e) => {
      if (e.target.matches('#addPlanDate, #addPlanDuration, #addPlanRepeat, #addEditFollowing, #addTimeWindow, [name="owner"]')) refreshPlanAvailability();
    });
    $("#addTime").addEventListener("input", () => { clearAddError(); refreshPlanAvailability(); });
    $("#addExactTime").addEventListener("input", () => {
      clearAddError();
      renderAddClock();
      refreshPlanAvailability();
    });
    for (let position = 0; position < 12; position++) {
      const radians = position * Math.PI / 6;
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.clockPosition = String(position);
      button.style.setProperty("--add-x", (50 + 39 * Math.sin(radians)) + "%");
      button.style.setProperty("--add-y", (50 - 39 * Math.cos(radians)) + "%");
      $("#addDialButtons").append(button);
    }
    renderAddClock();

    const paletteInput = $("#paletteInput");
    if (paletteInput) {
      paletteInput.addEventListener("input", () => renderCommands(paletteInput.value));
      paletteInput.addEventListener("keydown", (e) => {
        if (e.key === "ArrowDown") { e.preventDefault(); movePalette(1); }
        else if (e.key === "ArrowUp") { e.preventDefault(); movePalette(-1); }
        else if (e.key === "Enter") { e.preventDefault(); runCommand(paletteItems[paletteIndex]); }
      });
    }
    const paletteResults = $("#paletteResults");
    if (paletteResults) {
      paletteResults.addEventListener("mouseover", (e) => {
        const item = e.target instanceof Element ? e.target.closest(".palette-item") : null;
        if (!item || item.disabled) return;
        const idx = Number(item.dataset.cmd);
        if (Number.isFinite(idx) && idx !== paletteIndex) { paletteIndex = idx; paintPaletteSelection(); }
      });
    }

    const gentle = $("#gentleToggle");
    if (gentle) {
      gentle.addEventListener("change", () => {
        state.reduceMotion = gentle.checked;
        document.documentElement.classList.toggle("gentle-motion", state.reduceMotion);
        persist();
        toast(state.reduceMotion ? "Gentle motion on." : "Gentle motion off.");
      });
    }

    const heroPrimary = $("#heroPrimary");
    if (heroPrimary) heroPrimary.addEventListener("click", () => openAdd());
    const nextCard = $("#nextCard");
    if (nextCard) nextCard.addEventListener("click", jumpToNext);

    // Show the right shortcut label on macOS.
    if (/Mac|iPhone|iPad/.test(navigator.platform || "")) {
      const kbd = $(".search-btn kbd");
      if (kbd) kbd.textContent = "⌘ K";
    }

    window.addEventListener("resize", () => {
      positionNavIndicator();
      closeRowMenu(false);
    });
    window.addEventListener("load", positionNavIndicator);
  }

  /* ---------- Planner bridge (the Planner page lives in planner.js) ---------- */
  function plannerAnchorState() {
    const list = state.rituals[state.view] || [];
    const checks = state.checks.rituals[state.view] || {};
    return {
      items: list.map((r) => ({ id: r.id, title: r.title, done: !!checks[r.id] })),
      allDone: list.length > 0 && list.every((r) => checks[r.id]),
      foot: persona().footAll
    };
  }

  // Ticking a Little Anchor from the Planner is the same action as on Today.
  function plannerToggleAnchor(id) {
    const list = state.rituals[state.view] || [];
    const item = list.find((r) => r.id === id);
    if (!item) return;
    if (wellState().config.movement?.anchor === id) { goToPage("movement"); return; }
    const checks = state.checks.rituals[state.view] || (state.checks.rituals[state.view] = {});
    const was = !!checks[id];
    const snap = snapshotState();
    checks[id] = !was;
    persist();
    renderRituals();
    updateDerived();
    const undo = undoSnapshot(snap);
    if (!was) {
      if (list.length && list.every((r) => checks[r.id])) {
        burst($(".pt-habits [data-pt-anchor=\"" + cssEscape(id) + "\"]"), true);
        toast(persona().footAll, undo);
      } else toast("“" + item.title + "” kept.", undo);
    } else toast("Anchor unticked.", undo);
  }

  function plannerBasicsState() {
    const w = wellState();
    return { items: todayBasics(w).map((b) => ({ id: b.id, label: b.label, done: basicDone(w, b), linked: !!b.link })) };
  }

  // Ticking a Daily basic from the Planner updates the Everyday care card too.
  function plannerToggleBasic(id) {
    const w = wellState();
    const cfg = careCfg(w);
    const def = cfg.basics.find((b) => b.id === id);
    if (!def) return;
    if (def.link) { toast("“" + def.label + "” follows your " + LINK_LABELS[def.link] + " tracker — log there and it ticks itself."); return; }
    const next = !w.checkedBasics.ids[id];
    const snap = snapshotState();
    w.checkedBasics.ids[id] = next;
    persist();
    renderWellness();
    updateDerived();
    const undo = undoSnapshot(snap);
    const active = todayBasics(w);
    const allDone = active.length && active.every((b) => basicDone(w, b));
    if (next && allDone) { burst($(".pt-habits [data-pt-basic=\"" + cssEscape(id) + "\"]"), true); toast("All basics ticked.", undo); }
    else toast("“" + def.label + "” " + (next ? "ticked off." : "unticked."), undo);
  }

  /* ---------- Boot ---------- */
  function init() {
    state = loadState();
    const savedProfileHint = (storedState !== null && !unreadableSave) || window.DearMeOnboarding.isProfile(new URLSearchParams(location.search).get("view"));
    bodyProgress = window.createBodyProgress({
      wellState, persist, nowHM, uid, reduced: prefersReduced, esc, toast,
      today: planDateKey, shift: shiftPlanDate, validDate: validPlanDate,
      name: () => persona().name, profile: () => state.view,
      photoAlbum: () => state.photoAlbum || "",
      photoWritable: () => {
        try { return !unreadableSave && localStorage.getItem(STORAGE_KEY) === storedState; }
        catch { return false; }
      },
      period: () => state.view === "poppy" ? state.period : null, navigate: goToPage
    });
    moodStudio = window.createMoodStudio({
      wellState, persist, nowHM, uid, reduced: prefersReduced, esc,
      today: planDateKey, shift: shiftPlanDate, name: () => persona().name, profile: () => state.view,
      partner: () => state.wellness[state.view === "poppy" ? "tany" : "poppy"],
      period: () => state.view === "poppy" ? state.period : null,
      plans: () => allEvents().filter((e) => eventBelongs(e, state.view)).map((e) => ({ date: e.date, completed: eventDone(e.id) ? 1 : 0 })),
      navigate: goToPage, refresh: renderWellness, deleteCheckin: deleteMoodLog,
      planBreak: (name, duration) => {
        openAdd({ date: planDateKey() });
        $("#addName").value = name;
        $("#addPlanDuration").value = duration;
        $("#addName").dispatchEvent(new Event("input", { bubbles: true }));
        $("#addPlanDuration").dispatchEvent(new Event("change", { bubbles: true }));
      }
    });
    movement = window.createMovement({ wellState, persist, refresh: () => { renderWellness(); renderRituals(); }, profile: () => state.view, anchors: () => state.rituals[state.view], navigate: goToPage, today: planDateKey, shiftDate: shiftPlanDate, validDate: validPlanDate, nowHM, uid, reduced: prefersReduced });
    const openWithInput = (route, selector, value, submit) => {
      const fill = () => {
        const field = $(selector);
        if (currentPage() !== route || !field) return;
        field.value = value;
        field.dispatchEvent(new Event("input", { bubbles: true }));
        if (submit) field.form?.requestSubmit();
        field.focus();
      };
      const switching = location.hash !== "#/" + route;
      if (switching) window.addEventListener("hashchange",fill,{once:true});
      goToPage(route);
      if (!switching) fill();
    };
    littleHome = window.createLittleHome({
      state: () => state, well: wellState, persist, esc, uid, reduced: prefersReduced, saveIssue: () => storageIssue,
      today: planDateKey, dateKey: planDateKey, shift: shiftPlanDate, validDate: validPlanDate,
      time: nowHM, mins: toMinutes, clock: fmtClock, duration: planDuration,
      plans: allEvents, done: eventDone, distance: runDistance, basics: plannerBasicsState, anchors: plannerAnchorState,
      navigate: goToPage, water: logWater,
      undoWater: deleteWaterLog, mood: dashQuickMood, sleep: saveQuickSleep,
      movementPanel: () => movement.enter(), focus: (action,id) => planner.focus(action,id),
      openFocus: () => focusGarden?.openFullscreen?.(),
      moneyToday: () => finMoney(finMonthTotals(planDateKey().slice(0,7)).spent) + " spent this month",
      openDay: (date) => { if (validPlanDate(date)) { state.plannerDate = date; state.plannerMode = "day"; persist(); goToPage("planner"); } },
      protein: (amount, meal) => logProteinActive(amount, null, "protein", meal),
      openPlan: (title, minutes) => {
        openAdd({ date: planDateKey() });
        $("#addName").value = title;
        $("#addPlanDuration").value = minutes;
        $("#addName").dispatchEvent(new Event("input",{bubbles:true}));
        $("#addPlanDuration").dispatchEvent(new Event("change",{bubbles:true}));
      },
      usePlanner: (value) => openWithInput("planner","#plannerQuickInput",value,false),
      useMovement: (value) => openWithInput("movement","#movementPhrase",value,true)
    });
    planner = window.createPlanner({
      state: () => state,
      persist,
      view: () => state.view,
      personaName: () => persona().name,
      today: planDateKey,
      onReminder: recordReminder,
      onFocusStop: (milliseconds, who, target) => littleHome?.recordFocus(milliseconds, who, target),
      shiftDate: shiftPlanDate,
      validDate: validPlanDate,
      dateDistance: planDateDistance,
      allEvents,
      belongs: eventBelongs,
      isDone: eventDone,
      openAdd,
      togglePlan: (id, opts) => toggleEvent(id, opts || {}),
      removePlan: deleteCustomEvent,
      snapshot: snapshotState,
      undo: undoSnapshot,
      toast,
      sync: () => { renderTimeline(false); updateNavBadge(); updateHeroProgress(); updateNextCard(); renderTodayStats(); renderTodayUpcoming(); renderTodayShared(); },
      syncAll: () => { renderTimeline(false); updateNavBadge(); updateHeroProgress(); updateNextCard(); renderRituals(); renderTodayStats(); renderTodayUpcoming(); renderTodayShared(); },
      burst,
      reduced: prefersReduced,
      uid, esc, icon,
      minToClock: fmtClock,
      timeToMins, minsToTime, planDuration,
      navigate: goToPage,
      currentPage,
      toggleAnchor: plannerToggleAnchor,
      toggleBasic: plannerToggleBasic,
      anchorState: plannerAnchorState,
      basicsState: plannerBasicsState
    });
    focusGarden = window.createFocusGarden({
      timer: planner.focusStatus, action: planner.focus, today: planDateKey, profile: () => state.view,
      duration: planDuration,
      history: () => state.littleHome?.focus || [],
      plans: () => allEvents().filter((plan) => plan.date === planDateKey() && eventBelongs(plan,state.view) && !eventDone(plan.id))
    });
    applyTheme();
    syncNote();
    renderPersona(false);
    renderTimeline(true);
    updateDerived();
    updateBell();
    syncSettingsCards();
    syncSidebarToggle();
    renderFinance();
    renderTodayDashboard();
    bindEvents();
    bindMoneyEvents();
    $("#dashWidgetList")?.addEventListener("change", (e) => {
      const vis = e.target.closest("[data-dash-vis]");
      if (vis) dashToggle(vis.dataset.dashVis, vis.checked);
    });
    $("#todayCareGrid")?.addEventListener("keydown", (e) => {
      if ((e.key === "Enter" || e.key === " ") && e.target.matches("[data-dash-care-card]")) {
        e.preventDefault();
        goToPage(e.target.dataset.dashCareCard);
      }
    });
    $("#backupExport")?.addEventListener("click", exportBackup);
    $("#backupImport")?.addEventListener("click", () => $("#backupFile").click());
    $("#backupFile")?.addEventListener("change", (event) => {
      const file = event.target.files[0];
      event.target.value = "";
      importBackup(file);
    });
    updateClock();
    setInterval(updateClock, 1000);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) { updateClock(); planner?.checkReminders(); } });
    window.addEventListener("focus", updateClock);
    window.addEventListener("storage", (event) => {
      if ((event.key === STORAGE_KEY || event.key === null) && event.newValue !== storedState) {
        setStorageIssue("A newer save exists in another tab. Reload before making changes.");
      }
    });

    // Open the routed page named in the hash. An empty or unknown route lands on
    // Today and is rewritten to #/today so every area has its own address.
    const initialPage = pageFromHash("today");
    const rawHash = location.hash || "";
    if ((!rawHash || /^#\/[A-Za-z-]+\/?$/.test(rawHash)) && rawHash !== "#/" + initialPage) {
      try { history.replaceState(null, "", "#/" + initialPage); } catch (e) {}
    }
    applyPage(initialPage, {});
    window.addEventListener("hashchange", () => applyPage(pageFromHash(currentPage()), { fromHash: true }));

    onboarding = window.DearMeOnboarding.create({
      setup: () => state.profileSetup,
      profile: () => state.view,
      hasSavedProfile: () => savedProfileHint,
      maxAnchors: MAX_RITUALS,
      today: planDateKey,
      clock: (time) => fmtClock(timeToMins(time)),
      save: savePersonalSetup,
      adjust: adjustRoutineToday,
      restore: importBackup
    });
    onboarding.init();

    requestAnimationFrame(positionNavIndicator);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(positionNavIndicator);
  }

  init();
})();
