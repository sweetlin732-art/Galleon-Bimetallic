// Interactive 2-Level Game — Galleon Bimetallic

const MATERIALS = {
  invar:    { name: "Invar (Max 300°C)",    alpha: 1.2e-6,  E: 141e9, maxTemp: 300, color: "#94a3b8" },
  steel:    { name: "Steel (Max 350°C)",    alpha: 12.0e-6, E: 200e9, maxTemp: 350, color: "#64748b" },
  copper:   { name: "Copper (Max 280°C)",   alpha: 16.5e-6, E: 117e9, maxTemp: 280, color: "#d97706" },
  brass:    { name: "Brass (Max 250°C)",    alpha: 19.0e-6, E: 100e9, maxTemp: 250, color: "#eab308" },
  aluminum: { name: "Aluminum (Max 220°C)", alpha: 23.1e-6, E: 69e9,  maxTemp: 220, color: "#e2e8f0" },
};

const T0 = 20;
const PX_PER_METER = 3200;
const ORIGIN_X = 120;
const ORIGIN_Y = 230;

const LEVELS = [
  {
    id: 1,
    title: "Level 1: Boiler Contact",
    hint: "Goal: Heat to 150 °C and bend UPWARD into the circle. Beginner Tip: Try Invar (Top) + Brass (Bottom) at 120 mm.",
    targetTemp: 150,
    targetXmm: 116,
    targetYmm: 16,
    radiusPx: 24,
  },
  {
    id: 2,
    title: "Level 2: Cryo Valve",
    hint: "Goal: Cool to -40 °C and bend DOWNWARD into the circle. Beginner Tip: Try Brass (Top) + Invar (Bottom) at 120 mm.",
    targetTemp: -40,
    targetXmm: 120,
    targetYmm: -10,
    radiusPx: 24,
  },
];

const state = {
  levelIdx: 0,
  T: T0,
  top: "invar",
  bot: "steel",
  lenMm: 120,
  testing: false,
};

const menuView = document.getElementById("menu-view");
const gameView = document.getElementById("game-view");
const gameHud = document.getElementById("game-hud");
const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");

const gTop = document.getElementById("g-top");
const gBot = document.getElementById("g-bot");
const gLen = document.getElementById("g-len");
const gLenVal = document.getElementById("g-len-val");
const statusBanner = document.getElementById("status-banner");

const valTemp = document.getElementById("val-temp");
const valTarget = document.getElementById("val-target");
const valDist = document.getElementById("val-dist");
const levelTitle = document.getElementById("level-title");
const levelHint = document.getElementById("level-hint");

function populate() {
  for (const [k, m] of Object.entries(MATERIALS)) {
    gTop.add(new Option(m.name, k));
    gBot.add(new Option(m.name, k));
  }
  gTop.value = state.top;
  gBot.value = state.bot;
}

function showMenu() {
  state.testing = false;
  menuView.style.display = "block";
  gameView.style.display = "none";
  gameHud.style.display = "none";
}

function startLevel(idx) {
  state.levelIdx = idx;
  state.T = T0;
  state.testing = false;
  menuView.style.display = "none";
  gameView.style.display = "grid";
  gameHud.style.display = "flex";
  statusBanner.className = "status-banner";
  statusBanner.textContent = "";

  const lvl = LEVELS[idx];
  levelTitle.textContent = lvl.title;
  levelHint.textContent = lvl.hint;
  valTarget.textContent = `${lvl.targetTemp} °C`;
  render();
}

function computeKappa() {
  const top = MATERIALS[state.top];
  const bot = MATERIALS[state.bot];
  const dT = state.T - T0;
  const h = 0.002;
  const n = top.E / bot.E;
  return (6 * (bot.alpha - top.alpha) * dT * 4) / (h * (12 + (1 + n) * (1 + 1 / n)));
}

function getTip(L, kappa) {
  if (Math.abs(kappa) < 1e-6) return { x: ORIGIN_X + L * PX_PER_METER, y: ORIGIN_Y };
  const R = 1 / kappa;
  const th = L * kappa;
  return {
    x: ORIGIN_X + R * Math.sin(th) * PX_PER_METER,
    y: ORIGIN_Y - R * (1 - Math.cos(th)) * PX_PER_METER,
  };
}

function render() {
  const lvl = LEVELS[state.levelIdx];
  const kappa = computeKappa();
  const L = state.lenMm * 1e-3;

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (typeof drawSunkenGalleonBg === "function") {
    drawSunkenGalleonBg(ctx, canvas.width, canvas.height, performance.now() * 0.001);
  }

  // Clamp
  ctx.fillStyle = "#334155";
  ctx.fillRect(ORIGIN_X - 24, ORIGIN_Y - 45, 24, 90);

  // Target
  const tx = ORIGIN_X + lvl.targetXmm * 1e-3 * PX_PER_METER;
  const ty = ORIGIN_Y - lvl.targetYmm * 1e-3 * PX_PER_METER;
  const tip = getTip(L, kappa);
  const distPx = Math.hypot(tip.x - tx, tip.y - ty);
  const inTarget = distPx <= lvl.radiusPx;

  ctx.beginPath();
  ctx.arc(tx, ty, lvl.radiusPx, 0, Math.PI * 2);
  ctx.fillStyle = inTarget ? "rgba(34,197,94,0.25)" : "rgba(56,189,248,0.15)";
  ctx.fill();
  ctx.strokeStyle = inTarget ? "#22c55e" : "#38bdf8";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Strip
  ctx.beginPath();
  for (let i = 0; i <= 50; i++) {
    const p = getTip((i / 50) * L, kappa);
    i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y);
  }
  ctx.strokeStyle = MATERIALS[state.top].color;
  ctx.lineWidth = 8;
  ctx.lineCap = "round";
  ctx.stroke();

  valTemp.textContent = `${Math.round(state.T)} °C`;
  valDist.textContent = `${((distPx / PX_PER_METER) * 1000).toFixed(1)} mm`;
  return inTarget;
}

function animate() {
  if (state.testing) {
    const lvl = LEVELS[state.levelIdx];
    const dir = lvl.targetTemp >= T0 ? 1 : -1;
    state.T += dir * 2.0;
    const done = dir > 0 ? state.T >= lvl.targetTemp : state.T <= lvl.targetTemp;
    if (done) {
      state.T = lvl.targetTemp;
      state.testing = false;
      const win = render();
      statusBanner.className = win ? "status-banner win" : "status-banner fail";
      statusBanner.textContent = win
        ? `✅ ${lvl.title} Complete!`
        : `❌ Missed target at ${lvl.targetTemp} °C. Adjust materials or length and try again.`;
    } else {
      render();
    }
  }
  requestAnimationFrame(animate);
}

document.getElementById("menu-lvl1").addEventListener("click", () => startLevel(0));
document.getElementById("menu-lvl2").addEventListener("click", () => startLevel(1));
document.getElementById("btn-lvl1").addEventListener("click", () => startLevel(0));
document.getElementById("btn-lvl2").addEventListener("click", () => startLevel(1));
document.getElementById("btn-menu").addEventListener("click", showMenu);
document.getElementById("btn-restart").addEventListener("click", () => startLevel(state.levelIdx));
document.getElementById("btn-run").addEventListener("click", () => {
  state.T = T0;
  state.testing = true;
  statusBanner.className = "status-banner";
});

gTop.addEventListener("change", (e) => { state.top = e.target.value; if (!state.testing) render(); });
gBot.addEventListener("change", (e) => { state.bot = e.target.value; if (!state.testing) render(); });
gLen.addEventListener("input", (e) => { state.lenMm = Number(e.target.value); gLenVal.textContent = `${state.lenMm} mm`; if (!state.testing) render(); });

populate();
animate();
