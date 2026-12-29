// Thermal Puzzle — Bimetallic Mechanics

const MATERIALS = {
  invar:    { name: "Invar (36% Ni-Fe)", alpha: 1.2e-6,  E: 141e9, maxTemp: 300, color: "#94a3b8" },
  steel:    { name: "Carbon Steel",      alpha: 12.0e-6, E: 200e9, maxTemp: 350, color: "#64748b" },
  nickel:   { name: "Nickel",            alpha: 13.4e-6, E: 200e9, maxTemp: 350, color: "#cbd5e1" },
  copper:   { name: "Copper",            alpha: 16.5e-6, E: 117e9, maxTemp: 280, color: "#d97706" },
  brass:    { name: "Brass",             alpha: 19.0e-6, E: 100e9, maxTemp: 250, color: "#eab308" },
  aluminum: { name: "Aluminum",          alpha: 23.1e-6, E: 69e9,  maxTemp: 220, color: "#e2e8f0" },
};

const T0 = 20;
const PX_PER_METER = 3200;
const ORIGIN_X = 120;
const ORIGIN_Y = 230;

const LEVELS = [
  {
    id: 1,
    name: "Level 1: First Contact",
    targetTemp: 150,
    targetXmm: 118,
    targetYmm: 14,
    radiusPx: 18,
    hint: "Heat to 150 °C and bend upward to hit the contact.",
    obstacles: [],
  },
  {
    id: 2,
    name: "Level 2: Cryo Switch",
    targetTemp: -40,
    targetXmm: 135,
    targetYmm: -12,
    radiusPx: 18,
    hint: "Cool to -40 °C! Choose materials that bend downward when cooled.",
    obstacles: [],
  },
  {
    id: 3,
    name: "Level 3: High-Temp Breaker",
    targetTemp: 260,
    targetXmm: 105,
    targetYmm: 32,
    radiusPx: 16,
    hint: "At 260 °C, reach the high contact without hitting the barrier.",
    obstacles: [{ xMm: 75, yMm: 38, wMm: 14, hMm: 30 }],
  },
  {
    id: 4,
    name: "Level 4: Precision Thermostat",
    targetTemp: 95,
    targetXmm: 155,
    targetYmm: 10,
    radiusPx: 14,
    hint: "A gentle bend at 95 °C—tune thickness and material pair carefully.",
    obstacles: [{ xMm: 120, yMm: -15, wMm: 12, hMm: 22 }],
  },
  {
    id: 5,
    name: "Level 5: Mechanical Lock",
    targetTemp: 185,
    targetXmm: 115,
    targetYmm: 22,
    radiusPx: 11,
    lockAngleDeg: 22,
    lockTolDeg: 8,
    hint: "Engage the mechanical lock at 185 °C: tip must enter the slot within ±8° of 22°.",
    obstacles: [],
  },
  {
    id: 6,
    name: "Level 6: Moving Gate",
    targetTemp: 190,
    targetXmm: 130,
    targetYmm: 20,
    radiusPx: 16,
    hint: "Time your thermal test to slip past the oscillating barrier!",
    obstacles: [{ xMm: 85, yMm: 10, wMm: 12, hMm: 26, ampMm: 24, speed: 2.2 }],
  },
  {
    id: 7,
    name: "Level 7: Cryo Keyhole",
    targetTemp: -45,
    targetXmm: 125,
    targetYmm: -18,
    radiusPx: 10,
    lockAngleDeg: -18,
    lockTolDeg: 6,
    hint: "Cool to -45 °C and align within ±6° of -18° while clearing the cryo baffle.",
    obstacles: [{ xMm: 75, yMm: -2, wMm: 12, hMm: 20 }],
  },
  {
    id: 8,
    name: "Level 8: Master Gauntlet",
    targetTemp: 235,
    targetXmm: 108,
    targetYmm: 30,
    radiusPx: 9,
    lockAngleDeg: 30,
    lockTolDeg: 5,
    hint: "235 °C, ±5° lock alignment, moving gate, and heat-threshold danger!",
    obstacles: [
      { xMm: 65, yMm: 18, wMm: 10, hMm: 22, ampMm: 20, speed: 2.6 },
      { xMm: 95, yMm: 42, wMm: 12, hMm: 24 },
    ],
  },
];

const state = {
  levelIdx: 0,
  solved: new Set(),
  T: T0,
  topMat: "invar",
  bottomMat: "steel",
  lengthMm: 120,
  thickMm: 1.0,
  testing: false,
  crashed: false,
  time: 0,
  actions: 0,
  winAnim: 0,
  winParticles: [],
};

const canvas = document.getElementById("puzzle-canvas");
const ctx = canvas.getContext("2d");

const levelBar = document.getElementById("level-bar");
const objectiveBox = document.getElementById("objective-box");
const statusBanner = document.getElementById("status-banner");

const matTopSelect = document.getElementById("mat-top");
const matBottomSelect = document.getElementById("mat-bottom");
const infoTop = document.getElementById("info-top");
const infoBottom = document.getElementById("info-bottom");
const lengthSlider = document.getElementById("length-slider");
const lengthDisplay = document.getElementById("length-display");
const thickSlider = document.getElementById("thick-slider");
const thickDisplay = document.getElementById("thick-display");

const valTemp = document.getElementById("val-temp");
const valTargetTemp = document.getElementById("val-target-temp");
const valDeflection = document.getElementById("val-deflection");
const valDist = document.getElementById("val-dist");
const valAlign = document.getElementById("val-align");

const btnTest = document.getElementById("btn-test");
const btnReset = document.getElementById("btn-reset");
const hudActions = document.getElementById("hud-actions");

function recordAction() {
  state.actions += 1;
  hudActions.textContent = `Actions: ${state.actions}`;
}

function playMechanicalWinSound() {
  try {
    const ac = new (window.AudioContext || window.webkitAudioContext)();
    const now = ac.currentTime;
    // Mechanical latch click
    const click = ac.createOscillator();
    const clickGain = ac.createGain();
    click.type = "triangle";
    click.frequency.setValueAtTime(240, now);
    click.frequency.exponentialRampToValueAtTime(80, now + 0.06);
    clickGain.gain.setValueAtTime(0.25, now);
    clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    click.connect(clickGain).connect(ac.destination);
    click.start(now);
    click.stop(now + 0.07);

    // Resonant metallic chime
    [523.25, 659.25].forEach((freq, idx) => {
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + 0.08 + idx * 0.07);
      g.gain.setValueAtTime(0.18, now + 0.08 + idx * 0.07);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.55 + idx * 0.07);
      osc.connect(g).connect(ac.destination);
      osc.start(now + 0.08 + idx * 0.07);
      osc.stop(now + 0.6 + idx * 0.07);
    });
  } catch (_) {}
}

function populateSelects() {
  for (const [key, mat] of Object.entries(MATERIALS)) {
    matTopSelect.add(new Option(mat.name, key));
    matBottomSelect.add(new Option(mat.name, key));
  }
  matTopSelect.value = state.topMat;
  matBottomSelect.value = state.bottomMat;
  updateMaterialInfo();
}

function updateMaterialInfo() {
  const top = MATERIALS[state.topMat];
  const bot = MATERIALS[state.bottomMat];
  infoTop.textContent = `α₁ = ${(top.alpha * 1e6).toFixed(1)}×10⁻⁶/K | E₁ = ${(top.E / 1e9).toFixed(0)} GPa | Max: ${top.maxTemp} °C`;
  infoBottom.textContent = `α₂ = ${(bot.alpha * 1e6).toFixed(1)}×10⁻⁶/K | E₂ = ${(bot.E / 1e9).toFixed(0)} GPa | Max: ${bot.maxTemp} °C`;
}

function renderLevelBar() {
  levelBar.innerHTML = "";
  LEVELS.forEach((lvl, idx) => {
    const btn = document.createElement("button");
    btn.className = "level-btn";
    if (idx === state.levelIdx) btn.classList.add("active");
    if (state.solved.has(lvl.id)) btn.classList.add("solved");
    btn.textContent = state.solved.has(lvl.id) ? `✓ ${lvl.name}` : lvl.name;
    btn.onclick = () => selectLevel(idx);
    levelBar.appendChild(btn);
  });
}

function selectLevel(idx) {
  state.levelIdx = idx;
  state.testing = false;
  state.crashed = false;
  state.T = T0;
  state.actions = 0;
  hudActions.textContent = "Actions: 0";
  statusBanner.className = "status-banner";
  statusBanner.textContent = "";
  const lvl = LEVELS[idx];
  objectiveBox.innerHTML = `<strong>Objective:</strong> ${lvl.hint}`;
  valTargetTemp.textContent = `${lvl.targetTemp} °C`;
  renderLevelBar();
  render();
}

function computePhysics(T) {
  const top = MATERIALS[state.topMat];
  const bot = MATERIALS[state.bottomMat];
  const dT = T - T0;
  const t1 = state.thickMm * 1e-3;
  const t2 = state.thickMm * 1e-3;
  const h = t1 + t2;
  const m = t1 / t2;
  const n = top.E / bot.E;
  const L = state.lengthMm * 1e-3;

  const num = 6 * (bot.alpha - top.alpha) * dT * Math.pow(1 + m, 2);
  const den = h * (3 * Math.pow(1 + m, 2) + (1 + m * n) * (m * m + 1 / (m * n)));
  const kappa = num / den;

  return { kappa, L };
}

function getPoint(s, offsetY, kappa) {
  if (Math.abs(kappa) < 1e-6) {
    return { x: ORIGIN_X + s * PX_PER_METER, y: ORIGIN_Y - offsetY };
  }
  const R = 1 / kappa;
  const theta = s * kappa;
  const cx = R * Math.sin(theta);
  const cy = R * (1 - Math.cos(theta));
  const nx = -Math.sin(theta);
  const ny = Math.cos(theta);
  return {
    x: ORIGIN_X + cx * PX_PER_METER + nx * offsetY,
    y: ORIGIN_Y - (cy * PX_PER_METER + ny * offsetY),
  };
}

function drawGrid() {
  ctx.strokeStyle = "#181d27";
  ctx.lineWidth = 1;
  for (let x = 0; x < canvas.width; x += 30) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, canvas.height); ctx.stroke();
  }
  for (let y = 0; y < canvas.height; y += 30) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(canvas.width, y); ctx.stroke();
  }
}

function render() {
  const lvl = LEVELS[state.levelIdx];
  const phys = computePhysics(state.T);
  const halfThickPx = Math.max(4, state.thickMm * 5);

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (typeof drawSunkenGalleonBg === "function") {
    drawSunkenGalleonBg(ctx, canvas.width, canvas.height, state.time);
  }
  drawGrid();

  // Clamp wall
  ctx.fillStyle = "#334155";
  ctx.fillRect(ORIGIN_X - 28, ORIGIN_Y - 55, 28, 110);
  ctx.strokeStyle = "#475569";
  ctx.lineWidth = 2;
  ctx.strokeRect(ORIGIN_X - 28, ORIGIN_Y - 55, 28, 110);

  // Obstacles (static or oscillating)
  for (const obs of lvl.obstacles) {
    const offsetMm = obs.ampMm ? Math.sin(state.time * (obs.speed || 2)) * obs.ampMm : 0;
    const ox = ORIGIN_X + obs.xMm * 1e-3 * PX_PER_METER;
    const oy = ORIGIN_Y - (obs.yMm + offsetMm) * 1e-3 * PX_PER_METER;
    const ow = obs.wMm * 1e-3 * PX_PER_METER;
    const oh = obs.hMm * 1e-3 * PX_PER_METER;
    ctx.fillStyle = "rgba(239, 68, 68, 0.25)";
    ctx.fillRect(ox, oy, ow, oh);
    ctx.strokeStyle = "#ef4444";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(ox, oy, ow, oh);
  }

  // Target zone
  const tx = ORIGIN_X + lvl.targetXmm * 1e-3 * PX_PER_METER;
  const ty = ORIGIN_Y - lvl.targetYmm * 1e-3 * PX_PER_METER;

  const tip = getPoint(phys.L, 0, phys.kappa);
  const distPx = Math.hypot(tip.x - tx, tip.y - ty);
  const tipAngleDeg = ((phys.L * phys.kappa) * 180) / Math.PI;
  const hasLock = typeof lvl.lockAngleDeg === "number";
  const angleDiff = hasLock ? Math.abs(tipAngleDeg - lvl.lockAngleDeg) : 0;
  const aligned = !hasLock || angleDiff <= lvl.lockTolDeg;
  const inTarget = distPx <= lvl.radiusPx && aligned;

  ctx.beginPath();
  ctx.arc(tx, ty, lvl.radiusPx, 0, Math.PI * 2);
  ctx.fillStyle = inTarget ? "rgba(34, 197, 94, 0.25)" : "rgba(56, 189, 248, 0.15)";
  ctx.fill();
  ctx.strokeStyle = inTarget ? "#22c55e" : "#38bdf8";
  ctx.lineWidth = 2;
  ctx.stroke();

  if (hasLock) {
    ctx.save();
    ctx.translate(tx, ty);
    ctx.rotate((-lvl.lockAngleDeg * Math.PI) / 180);
    ctx.strokeStyle = aligned ? "#22c55e" : "#f59e0b";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-14, -7);
    ctx.lineTo(14, -7);
    ctx.moveTo(-14, 7);
    ctx.lineTo(14, 7);
    ctx.stroke();
    ctx.restore();
  }

  ctx.fillStyle = "#94a3b8";
  ctx.font = "12px sans-serif";
  ctx.fillText("TARGET", tx - 22, ty - lvl.radiusPx - 6);

  // Draw Strip
  const segments = 60;
  const topMat = MATERIALS[state.topMat];
  const botMat = MATERIALS[state.bottomMat];
  const topOver = state.T > topMat.maxTemp;
  const botOver = state.T > botMat.maxTemp;

  ctx.beginPath();
  for (let i = 0; i <= segments; i++) {
    const p = getPoint((i / segments) * phys.L, halfThickPx, phys.kappa);
    i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y);
  }
  for (let i = segments; i >= 0; i--) {
    const p = getPoint((i / segments) * phys.L, 0, phys.kappa);
    ctx.lineTo(p.x, p.y);
  }
  ctx.closePath();
  ctx.save();
  if (topOver) {
    ctx.shadowColor = "#ff4500";
    ctx.shadowBlur = 18;
  }
  ctx.fillStyle = topOver ? "#ef4444" : topMat.color;
  ctx.fill();
  ctx.restore();

  ctx.beginPath();
  for (let i = 0; i <= segments; i++) {
    const p = getPoint((i / segments) * phys.L, 0, phys.kappa);
    i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y);
  }
  for (let i = segments; i >= 0; i--) {
    const p = getPoint((i / segments) * phys.L, -halfThickPx, phys.kappa);
    ctx.lineTo(p.x, p.y);
  }
  ctx.closePath();
  ctx.save();
  if (botOver) {
    ctx.shadowColor = "#ff4500";
    ctx.shadowBlur = 18;
  }
  ctx.fillStyle = botOver ? "#ef4444" : botMat.color;
  ctx.fill();
  ctx.restore();

  // Check heat threshold
  if (state.testing && !state.crashed && (topOver || botOver)) {
    state.crashed = true;
    state.testing = false;
    const failedMat = topOver ? topMat : botMat;
    statusBanner.className = "status-banner fail";
    statusBanner.textContent = `🔥 Overheated! ${failedMat.name} exceeded its ${failedMat.maxTemp} °C heat threshold.`;
  }

  // Check obstacle collision
  if (state.testing && !state.crashed) {
    for (const obs of lvl.obstacles) {
      const offsetMm = obs.ampMm ? Math.sin(state.time * (obs.speed || 2)) * obs.ampMm : 0;
      const ox = ORIGIN_X + obs.xMm * 1e-3 * PX_PER_METER;
      const oy = ORIGIN_Y - (obs.yMm + offsetMm) * 1e-3 * PX_PER_METER;
      const ow = obs.wMm * 1e-3 * PX_PER_METER;
      const oh = obs.hMm * 1e-3 * PX_PER_METER;
      if (tip.x >= ox && tip.x <= ox + ow && tip.y >= oy && tip.y <= oy + oh) {
        state.crashed = true;
        state.testing = false;
        statusBanner.className = "status-banner fail";
        statusBanner.textContent = "💥 Strip hit an obstacle! Adjust materials or geometry.";
      }
    }
  }

  // Update readouts
  valTemp.textContent = `${Math.round(state.T)} °C`;
  const deflMm = ((ORIGIN_Y - tip.y) / PX_PER_METER) * 1000;
  valDeflection.textContent = `${deflMm >= 0 ? "+" : ""}${deflMm.toFixed(2)} mm`;
  valDist.textContent = `${((distPx / PX_PER_METER) * 1000).toFixed(1)} mm`;
  valAlign.textContent = hasLock ? `${tipAngleDeg.toFixed(1)}° / ${lvl.lockAngleDeg}°` : "N/A";

  // Level completion shockwave & particles
  if (state.winAnim > 0) {
    const r = lvl.radiusPx + (1 - state.winAnim) * 65;
    ctx.beginPath();
    ctx.arc(tx, ty, r, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(34, 197, 94, ${state.winAnim})`;
    ctx.lineWidth = 3;
    ctx.stroke();

    for (const p of state.winParticles) {
      ctx.fillStyle = `rgba(74, 222, 128, ${p.life})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  return { inTarget, tx, ty };
}

function animate() {
  state.time += 0.016;
  const lvl = LEVELS[state.levelIdx];
  const hasMoving = lvl.obstacles.some((o) => o.ampMm);

  if (state.testing) {
    const dir = lvl.targetTemp >= T0 ? 1 : -1;
    state.T += dir * 2.0;

    const done = dir > 0 ? state.T >= lvl.targetTemp : state.T <= lvl.targetTemp;
    if (done) {
      state.T = lvl.targetTemp;
      state.testing = false;
      const { inTarget, tx, ty } = render();
      if (!state.crashed) {
        if (inTarget) {
          state.solved.add(lvl.id);
          state.winAnim = 1.0;
          state.winParticles = Array.from({ length: 16 }, () => ({
            x: tx,
            y: ty,
            vx: (Math.random() - 0.5) * 5,
            vy: (Math.random() - 0.5) * 5,
            life: 1.0,
          }));
          playMechanicalWinSound();
          renderLevelBar();
          statusBanner.className = "status-banner win";
          statusBanner.textContent = `✅ Level ${lvl.id} Solved! Circuit closed at ${lvl.targetTemp} °C.`;
        } else {
          statusBanner.className = "status-banner fail";
          statusBanner.textContent = `❌ Missed target at ${lvl.targetTemp} °C. Try adjusting materials, length, or thickness.`;
        }
      }
    } else {
      render();
    }
  } else if (hasMoving || state.winAnim > 0) {
    if (state.winAnim > 0) {
      state.winAnim = Math.max(0, state.winAnim - 0.02);
      for (const p of state.winParticles) {
        p.x += p.vx;
        p.y += p.vy;
        p.life = Math.max(0, p.life - 0.025);
      }
    }
    render();
  }
  requestAnimationFrame(animate);
}

matTopSelect.addEventListener("change", (e) => {
  state.topMat = e.target.value;
  updateMaterialInfo();
  recordAction();
  if (!state.testing) render();
});

matBottomSelect.addEventListener("change", (e) => {
  state.bottomMat = e.target.value;
  updateMaterialInfo();
  recordAction();
  if (!state.testing) render();
});

lengthSlider.addEventListener("input", (e) => {
  state.lengthMm = Number(e.target.value);
  lengthDisplay.textContent = `${state.lengthMm} mm`;
  recordAction();
  if (!state.testing) render();
});

thickSlider.addEventListener("input", (e) => {
  state.thickMm = Number(e.target.value);
  thickDisplay.textContent = `${state.thickMm.toFixed(1)} mm`;
  recordAction();
  if (!state.testing) render();
});

btnTest.addEventListener("click", () => {
  state.T = T0;
  state.crashed = false;
  state.testing = true;
  recordAction();
  statusBanner.className = "status-banner";
  statusBanner.textContent = "";
});

btnReset.addEventListener("click", () => {
  selectLevel(state.levelIdx);
});

populateSelects();
selectLevel(0);
animate();
