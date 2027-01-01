window.createFocusAtmosphere = function createFocusAtmosphere(isVisible, isPaused) {
  const weatherNames = { clear: "Clear sky", wind: "Breezy", rain: "Rain", snow: "Snow" };
  const soundNames = { off: "Off", pink: "Pink noise", brown: "Brown noise" };
  const key = "dearme-focus-atmosphere";
  const worlds = Array.from(document.querySelectorAll("[data-focus-world]"));
  const panels = Array.from(document.querySelectorAll("[data-focus-atmosphere]"));
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  const buffers = new Map();
  let weather = "clear", sound = "off", volume = 40;
  let context, playing;
  let failed = false;

  try {
    const stored = JSON.parse(localStorage.getItem(key) || "{}");
    if (Object.hasOwn(weatherNames, stored.weather)) weather = stored.weather;
    if (Number.isFinite(stored.volume)) volume = Math.max(0, Math.min(100, stored.volume));
  } catch { /* Weather and volume can still be changed for this visit. */ }

  const options = (labels) => Object.entries(labels).map(([value, label]) => `<option value="${value}">${label}</option>`).join("");
  for (const panel of panels) {
    panel.innerHTML = `
      <label>Weather <select data-focus-weather>${options(weatherNames)}</select></label>
      <label>Sound <select data-focus-sound>${options(soundNames)}</select></label>
      <label class="focus-volume" hidden>Volume <input type="range" min="0" max="100" value="40" data-focus-volume></label>
      <p class="focus-audio-status" role="status" hidden></p>`;
  }

  function syncControls() {
    for (const world of worlds) world.dataset.weather = weather;
    for (const panel of panels) {
      panel.querySelector("[data-focus-weather]").value = weather;
      panel.querySelector("[data-focus-sound]").value = sound;
      panel.querySelector("[data-focus-volume]").value = volume;
      panel.querySelector(".focus-volume").hidden = sound === "off";
      const status = panel.querySelector(".focus-audio-status");
      status.hidden = !failed;
      status.textContent = failed ? "Focus sound couldn’t start in this browser." : "";
    }
  }

  function volumeRamp(output, next) {
    const at = context.currentTime;
    output.gain.cancelScheduledValues(at);
    output.gain.setTargetAtTime(next, at, .04);
  }

  function buildNoise(type) {
    const length = context.sampleRate * 12;
    const seam = Math.round(context.sampleRate * .22);
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const samples = buffer.getChannelData(0);
    let slow = 0, mid = 0, fast = 0, sum = 0;
    const warmup = new Float32Array(seam);
    for (let index = 0; index < length + seam; index++) {
      const white = Math.random() * 2 - 1;
      slow = .997 * slow + .003 * white;
      mid = .975 * mid + .025 * white;
      fast = .73 * fast + .27 * white;
      const value = type === "brown" ? slow : slow * 2 + mid + fast * .29 + white * .08;
      if (index < seam) warmup[index] = value;
      else { samples[index - seam] = value; sum += value * value; }
    }
    // The tail leads into the first sample's filter state through a short crossfade.
    for (let offset = 0; offset < seam; offset++) {
      const position = length - seam + offset;
      const blend = offset / (seam - 1);
      samples[position] += (warmup[offset] - samples[position]) * blend;
    }
    const scale = .105 / (Math.sqrt(sum / length) || 1);
    for (let index = 0; index < length; index++) samples[index] = Math.max(-.85, Math.min(.85, samples[index] * scale));
    buffers.set(type, buffer);
    return buffer;
  }

  function syncPlayback() {
    if (!context || context.state !== "running") return;
    const wanted = sound !== "off" && isVisible() && !isPaused() ? sound : null;
    if (playing?.type === wanted) return;
    if (playing) {
      volumeRamp(playing.output, 0);
      playing.node.stop(context.currentTime + .19);
      playing = null;
    }
    if (!wanted) return;
    const node = context.createBufferSource();
    const output = context.createGain();
    output.gain.value = 0;
    node.buffer = buffers.get(wanted) || buildNoise(wanted);
    node.loop = true;
    node.connect(output).connect(context.destination);
    node.onended = () => { node.disconnect(); output.disconnect(); };
    node.start();
    playing = { type: wanted, node, output };
    volumeRamp(output, volume / 100);
  }

  async function chooseSound(value) {
    sound = value;
    failed = false;
    try {
      if (value !== "off") {
        context ||= new AudioContext();
        await context.resume();
      }
      syncPlayback();
    } catch { failed = true; }
    syncControls();
  }

  for (const panel of panels) {
    panel.addEventListener("change", (event) => {
      const field = event.target;
      if (field.matches("[data-focus-weather]")) weather = field.value;
      else if (field.matches("[data-focus-sound]")) { chooseSound(field.value); return; }
      else return;
      failed = false;
      savePreferences();
      syncControls();
      syncPlayback();
    });
    panel.addEventListener("input", (event) => {
      if (!event.target.matches("[data-focus-volume]")) return;
      volume = Number(event.target.value);
      if (playing) volumeRamp(playing.output, volume / 100);
      savePreferences();
      syncControls();
    });
  }

  function savePreferences() {
    try { localStorage.setItem(key, JSON.stringify({ weather, volume })); }
    catch { /* A read-only browser can still play the selected ambience. */ }
  }

  document.addEventListener("visibilitychange", syncPlayback);
  syncControls();
  return { syncPlayback, weatherLabel: () => weatherNames[weather] };
};
