// Split-Lane Puzzles — Independent Thermal Mechanisms

const MATERIALS = {
  invar:    { name: "Invar",    alpha: 1.2e-6,  E: 141e9, maxTemp: 300, color: "#94a3b8" },
  steel:    { name: "Steel",    alpha: 12.0e-6, E: 200e9, maxTemp: 350, color: "#64748b" },
  copper:   { name: "Copper",   alpha: 16.5e-6, E: 117e9, maxTemp: 280, color: "#d97706" },
  brass:    { name: "Brass",    alpha: 19.0e-6, E: 100e9, maxTemp: 250, color: "#eab308" },
  aluminum: { name: "Aluminum", alpha: 23.1e-6, E: 69e9,  maxTemp: 220, color: "#e2e8f0" },
};

const T0 = 20;
const PX_PER_METER = 3000;
const ORIGIN_X = 110;
const LANE_A_Y = 135;
const LANE_B_Y = 335;

const LEVELS = [
  {
    id: 1,
    name: "Split 1: Dual Thermal Gate",
    hint: "Lane A heats to 160 °C (bend up). Lane B cools to -30 °C (bend down).",
    laneA: { targetT: 160, targetXmm: 118, targetYmm: 14, radiusPx: 18 },
    laneB: { targetT: -30, targetXmm: 128, targetYmm: -10, radiusPx: 18 },
  },
  {
    id: 2,
    name: "Split 2: Asymmetric Relay",
    hint: "Lane A heats to 240 °C (watch heat thresholds!). Lane B heats to 110 °C.",
    laneA: { targetT: 240, targetXmm: 112, targetYmm: 24, radiusPx: 16 },
    laneB: { targetT: 110, targetXmm: 145, targetYmm: -12, radiusPx: 16 },
  },
];

const state = {
  levelIdx: 0,
  solved: new Set(),
  testing: false,
  masterLatched: false,
  laneA: { T: T0, top: "invar", bot: "brass", lenMm: 120, hit: false, over: false },
  laneB: { T: T0, top: "brass", bot: "invar", lenMm: 120, hit: false, over: false },
};

const canvas = document.getElementById("split-canvas");
const ctx = canvas.getContext("2d");
const levelBar = document.getElementById("level-bar");
const objectiveBox = document.getElementById("objective-box");
const statusBanner = document.getElementById("status-banner");

const aTop = document.getElementById("a-top");
const aBot = document.getElementById("a-bot");
const aLen = document.getElementById("a-len");
const aLenVal = document.getElementById("a-len-val");

const bTop = document.getElementById("b-top");
const bBot = document.getElementById("b-bot");
const bLen = document.getElementById("b-len");
const bLenVal = document.getElementById("b-len-val");

const valTa = document.getElementById("val-ta");
const valSa = document.getElementById("val-sa");
const valTb = document.getElementById("val-tb");
const valSb = document.getElementById("val-sb");
const valMaster = document.getElementById("val-master");

function populate() {
  for (const [k, m] of Object.entries(MATERIALS)) {
    [aTop, aBot, bTop, bBot].forEach((sel) => sel.add(new Option(`${m.name} (Max ${m.maxTemp}°C)`, k)));
  }
  aTop.value = state.laneA.top;
  aBot.value = state.laneA.bot;
  bTop.value = state.laneB.top;
  bBot.value = state.laneB.bot;
}

function renderLevelBar() {
  levelBar.innerHTML = "";
  LEVELS.forEach((lvl, idx) => {
    const btn = document.createElement("button");
    btn.className = "btn";
    if (idx === state.levelIdx) btn.classList.add("btn-primary");
    btn.textContent = state.solved.has(lvl.id) ? `✓ ${lvl.name}` : lvl.name;
    btn.onclick = () => selectLevel(idx);
    levelBar.appendChild(btn);
  });
}

function selectLevel(idx) {
  state.levelIdx = idx;
  state.testing = false;
  state.masterLatched = false;
  state.laneA.T = T0;
  state.laneB.T = T0;
  state.laneA.hit = false;
  state.laneB.hit = false;
  state.laneA.over = false;
  state.laneB.over = false;
  statusBanner.className = "status-banner";
  statusBanner.textContent = "";
  objectiveBox.textContent = LEVELS[idx].hint;
  renderLevelBar();
  render();
}

function computeKappa(lane) {
  const top = MATERIALS[lane.top];
  const bot = MATERIALS[lane.bot];
  const dT = lane.T - T0;
  const h = 0.002;
  const n = top.E / bot.E;
  const num = 6 * (bot.alpha - top.alpha) * dT * 4;
  const den = h * (12 + (1 + n) * (1 + 1 / n));
  return num / den;
}

function getTip(L, kappa, originY) {
  if (Math.abs(kappa) < 1e-6) return { x: ORIGIN_X + L * PX_PER_METER, y: originY };
  const R = 1 / kappa;
  const th = L * kappa;
  return {
    x: ORIGIN_X + R * Math.sin(th) * PX_PER_METER,
    y: originY - R * (1 - Math.cos(th)) * PX_PER_METER,
  };
}

function drawLane(lane, target, originY, label) {
  const kappa = computeKappa(lane);
  const L = lane.lenMm * 1e-3;
  const topMat = MATERIALS[lane.top];
  const botMat = MATERIALS[lane.bot];
  const over = lane.T > topMat.maxTemp || lane.T > botMat.maxTemp;
  if (over) lane.over = true;

  // Lane divider & label
  ctx.fillStyle = "#64748b";
  ctx.font = "600 12px sans-serif";
  ctx.fillText(`${label} (Target: ${target.targetT} °C)`, 20, originY - 65);

  // Clamp
  ctx.fillStyle = "#334155";
  ctx.fillRect(ORIGIN_X - 20, originY - 30, 20, 60);

  // Target
  const tx = ORIGIN_X + target.targetXmm * 1e-3 * PX_PER_METER;
  const ty = originY - target.targetYmm * 1e-3 * PX_PER_METER;
  const tip = getTip(L, kappa, originY);
  const hit = Math.hypot(tip.x - tx, tip.y - ty) <= target.radiusPx;
  lane.hit = hit;

  ctx.beginPath();
  ctx.arc(tx, ty, target.radiusPx, 0, Math.PI * 2);
  ctx.fillStyle = hit ? "rgba(34,197,94,0.25)" : "rgba(56,189,248,0.15)";
  ctx.fill();
  ctx.strokeStyle = hit ? "#22c55e" : "#38bdf8";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Strip
  ctx.save();
  if (over) {
    ctx.shadowColor = "#ff4500";
    ctx.shadowBlur = 18;
  }
  ctx.beginPath();
  for (let i = 0; i <= 40; i++) {
    const p = getTip((i / 40) * L, kappa, originY);
    i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y);
  }
  ctx.strokeStyle = over ? "#ef4444" : topMat.color;
  ctx.lineWidth = 7;
  ctx.lineCap = "round";
  ctx.stroke();
  ctx.restore();
}

function render() {
  const lvl = LEVELS[state.levelIdx];
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (typeof drawSunkenGalleonBg === "function") {
    drawSunkenGalleonBg(ctx, canvas.width, canvas.height, performance.now() * 0.001);
  }

  // Split-lane divider
  ctx.strokeStyle = "#2e3646";
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.moveTo(0, canvas.height / 2);
  ctx.lineTo(canvas.width, canvas.height / 2);
  ctx.stroke();
  ctx.setLineDash([]);

  drawLane(state.laneA, lvl.laneA, LANE_A_Y, "LANE A");
  drawLane(state.laneB, lvl.laneB, LANE_B_Y, "LANE B");

  if (state.laneA.hit && state.laneB.hit && !state.laneA.over && !state.laneB.over) {
    state.masterLatched = true;
  }

  valTa.textContent = `${Math.round(state.laneA.T)} °C`;
  valTb.textContent = `${Math.round(state.laneB.T)} °C`;
  valSa.textContent = state.laneA.over ? "OVERHEAT" : state.laneA.hit ? "ACTIVE" : "OPEN";
  valSb.textContent = state.laneB.over ? "OVERHEAT" : state.laneB.hit ? "ACTIVE" : "OPEN";
  valMaster.textContent = state.masterLatched ? "ENGAGED" : (state.laneA.hit || state.laneB.hit) ? "PARTIAL" : "UNLOCKED";
  valMaster.style.color = state.masterLatched ? "#22c55e" : (state.laneA.hit || state.laneB.hit) ? "#f59e0b" : "#94a3b8";
}

function animate() {
  if (state.testing) {
    const lvl = LEVELS[state.levelIdx];
    const stepLane = (lane, targetT) => {
      const dir = targetT >= T0 ? 1 : -1;
      lane.T += dir * 2.0;
      const done = dir > 0 ? lane.T >= targetT : lane.T <= targetT;
      if (done) lane.T = targetT;
      return done;
    };

    const doneA = stepLane(state.laneA, lvl.laneA.targetT);
    const doneB = stepLane(state.laneB, lvl.laneB.targetT);
    render();

    if (doneA && doneB) {
      state.testing = false;
      if (state.laneA.over || state.laneB.over) {
        statusBanner.className = "status-banner fail";
        statusBanner.textContent = "🔥 Overheated! One of the lanes exceeded its material heat threshold.";
      } else if (state.laneA.hit && state.laneB.hit) {
        state.solved.add(lvl.id);
        renderLevelBar();
        statusBanner.className = "status-banner win";
        statusBanner.textContent = `✅ ${lvl.name} Solved! Both thermal mechanisms locked.`;
      } else {
        statusBanner.className = "status-banner fail";
        statusBanner.textContent = "❌ Missed one or both targets. Adjust lane materials or lengths.";
      }
    }
  }
  requestAnimationFrame(animate);
}

aTop.addEventListener("change", (e) => { state.laneA.top = e.target.value; render(); });
aBot.addEventListener("change", (e) => { state.laneA.bot = e.target.value; render(); });
aLen.addEventListener("input", (e) => { state.laneA.lenMm = Number(e.target.value); aLenVal.textContent = `${state.laneA.lenMm} mm`; render(); });

bTop.addEventListener("change", (e) => { state.laneB.top = e.target.value; render(); });
bBot.addEventListener("change", (e) => { state.laneB.bot = e.target.value; render(); });
bLen.addEventListener("input", (e) => { state.laneB.lenMm = Number(e.target.value); bLenVal.textContent = `${state.laneB.lenMm} mm`; render(); });

document.getElementById("btn-test").addEventListener("click", () => {
  state.laneA.T = T0; state.laneB.T = T0;
  state.laneA.over = false; state.laneB.over = false;
  state.masterLatched = false;
  state.testing = true;
  statusBanner.className = "status-banner";
});

document.getElementById("btn-reset").addEventListener("click", () => selectLevel(state.levelIdx));

populate();
selectLevel(0);
animate();
