// Bimetallic Mechanics — Timoshenko Thermal Bending Simulator

const MATERIALS = {
  invar:    { name: "Invar (36% Ni-Fe)", alpha: 1.2e-6,  E: 141e9, maxTemp: 300, color: "#94a3b8" },
  steel:    { name: "Carbon Steel",      alpha: 12.0e-6, E: 200e9, maxTemp: 350, color: "#64748b" },
  nickel:   { name: "Nickel",            alpha: 13.4e-6, E: 200e9, maxTemp: 350, color: "#cbd5e1" },
  copper:   { name: "Copper",            alpha: 16.5e-6, E: 117e9, maxTemp: 280, color: "#d97706" },
  brass:    { name: "Brass",             alpha: 19.0e-6, E: 100e9, maxTemp: 250, color: "#eab308" },
  aluminum: { name: "Aluminum",          alpha: 23.1e-6, E: 69e9,  maxTemp: 220, color: "#e2e8f0" },
};

const T0 = 20; // Reference temperature (°C)

const state = {
  T: 20,
  topMat: "invar",
  bottomMat: "brass",
  lengthMm: 120,
  thickMm: 1.0,
  thermostat: false,
  latchEnabled: false,
  latched: false,
  cycling: false,
  cycleDir: 1,
};

// DOM Elements
const canvas = document.getElementById("sim-canvas");
const ctx = canvas.getContext("2d");

const tempSlider = document.getElementById("temp-slider");
const tempDisplay = document.getElementById("temp-display");
const matTopSelect = document.getElementById("mat-top");
const matBottomSelect = document.getElementById("mat-bottom");
const infoTop = document.getElementById("info-top");
const infoBottom = document.getElementById("info-bottom");
const lengthSlider = document.getElementById("length-slider");
const lengthDisplay = document.getElementById("length-display");
const thickSlider = document.getElementById("thick-slider");
const thickDisplay = document.getElementById("thick-display");
const thermostatToggle = document.getElementById("thermostat-toggle");
const thermostatReadout = document.getElementById("thermostat-readout");
const latchGroup = document.getElementById("latch-group");
const latchToggle = document.getElementById("latch-toggle");
const btnUnlatch = document.getElementById("btn-unlatch");

const valDt = document.getElementById("val-dt");
const valKappa = document.getElementById("val-kappa");
const valRadius = document.getElementById("val-radius");
const valDeflection = document.getElementById("val-deflection");
const valAngle = document.getElementById("val-angle");
const valCircuit = document.getElementById("val-circuit");

const btnCycle = document.getElementById("btn-cycle");
const btnReset = document.getElementById("btn-reset");

function populateSelects() {
  for (const [key, mat] of Object.entries(MATERIALS)) {
    const opt1 = new Option(mat.name, key);
    const opt2 = new Option(mat.name, key);
    matTopSelect.add(opt1);
    matBottomSelect.add(opt2);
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

/**
 * Computes Timoshenko curvature κ (1/m) for a two-layer bimetallic strip.
 * Positive κ bends upward (when bottom layer expands more than top layer).
 */
function computePhysics() {
  const top = MATERIALS[state.topMat];
  const bot = MATERIALS[state.bottomMat];
  const dT = state.T - T0;

  const t1 = state.thickMm * 1e-3;
  const t2 = state.thickMm * 1e-3;
  const h = t1 + t2;
  const m = t1 / t2;
  const n = top.E / bot.E;
  const L = state.lengthMm * 1e-3;

  const num = 6 * (bot.alpha - top.alpha) * dT * Math.pow(1 + m, 2);
  const den = h * (3 * Math.pow(1 + m, 2) + (1 + m * n) * (m * m + 1 / (m * n)));
  const kappa = num / den; // m^-1

  let tipX = L;
  let tipY = 0;
  if (Math.abs(kappa) > 1e-6) {
    const R = 1 / kappa;
    const theta = L * kappa;
    tipX = R * Math.sin(theta);
    tipY = R * (1 - Math.cos(theta));
  }

  return { dT, kappa, L, tipX, tipY };
}

function updateReadouts(phys) {
  valDt.textContent = `${phys.dT >= 0 ? "+" : ""}${phys.dT.toFixed(1)} °C`;
  valKappa.textContent = `${phys.kappa.toFixed(3)} m⁻¹`;

  if (Math.abs(phys.kappa) < 1e-4) {
    valRadius.textContent = "∞";
  } else {
    const Rmm = (1 / Math.abs(phys.kappa)) * 1000;
    valRadius.textContent = `${Rmm.toFixed(1)} mm`;
  }

  const deflMm = phys.tipY * 1000;
  valDeflection.textContent = `${deflMm >= 0 ? "+" : ""}${deflMm.toFixed(2)} mm`;

  const angleDeg = ((phys.L * phys.kappa) * 180) / Math.PI;
  valAngle.textContent = `${angleDeg >= 0 ? "+" : ""}${angleDeg.toFixed(1)}°`;
}

function drawGrid() {
  ctx.strokeStyle = "#181d27";
  ctx.lineWidth = 1;
  const step = 30;
  for (let x = 0; x < canvas.width; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, canvas.height);
    ctx.stroke();
  }
  for (let y = 0; y < canvas.height; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(canvas.width, y);
    ctx.stroke();
  }
}

function render() {
  const phys = computePhysics();
  updateReadouts(phys);

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (typeof drawSunkenGalleonBg === "function") {
    drawSunkenGalleonBg(ctx, canvas.width, canvas.height, performance.now() * 0.001);
  }
  drawGrid();

  const originX = 120;
  const originY = canvas.height / 2;
  const pxPerMeter = 3200; // Scale: 120mm -> 384px
  const Lpx = phys.L * pxPerMeter;
  const halfThickPx = Math.max(4, state.thickMm * 5);

  // Reference horizontal dashed line
  ctx.save();
  ctx.setLineDash([5, 5]);
  ctx.strokeStyle = "#334155";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(originX, originY);
  ctx.lineTo(originX + Lpx + 40, originY);
  ctx.stroke();
  ctx.restore();

  // Draw clamped wall mount
  ctx.fillStyle = "#334155";
  ctx.fillRect(originX - 28, originY - 55, 28, 110);
  ctx.strokeStyle = "#475569";
  ctx.lineWidth = 2;
  ctx.strokeRect(originX - 28, originY - 55, 28, 110);

  // Sample points along the strip
  const segments = 60;
  const topMat = MATERIALS[state.topMat];
  const botMat = MATERIALS[state.bottomMat];
  const topOver = state.T > topMat.maxTemp;
  const botOver = state.T > botMat.maxTemp;

  function getPoint(s, offsetY) {
    // s in [0, L], offsetY perpendicular to centerline (+ is up in canvas? no, -Y is up)
    if (Math.abs(phys.kappa) < 1e-6) {
      return {
        x: originX + s * pxPerMeter,
        y: originY - offsetY,
      };
    }
    const R = 1 / phys.kappa;
    const theta = s * phys.kappa;
    const cx = R * Math.sin(theta);
    const cy = R * (1 - Math.cos(theta));
    // Normal vector pointing "up" (towards center of curvature when kappa > 0)
    const nx = -Math.sin(theta);
    const ny = Math.cos(theta);
    return {
      x: originX + cx * pxPerMeter + nx * offsetY,
      y: originY - (cy * pxPerMeter + ny * offsetY),
    };
  }

  // Draw Top Layer (offsetY from 0 to +halfThickPx)
  ctx.beginPath();
  for (let i = 0; i <= segments; i++) {
    const p = getPoint((i / segments) * phys.L, halfThickPx);
    i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y);
  }
  for (let i = segments; i >= 0; i--) {
    const p = getPoint((i / segments) * phys.L, 0);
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
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 1;
  ctx.stroke();

  // Draw Bottom Layer (offsetY from -halfThickPx to 0)
  ctx.beginPath();
  for (let i = 0; i <= segments; i++) {
    const p = getPoint((i / segments) * phys.L, 0);
    i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y);
  }
  for (let i = segments; i >= 0; i--) {
    const p = getPoint((i / segments) * phys.L, -halfThickPx);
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
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 1;
  ctx.stroke();

  // Tip position
  const tip = getPoint(phys.L, 0);

  // Deflection dimension line
  if (Math.abs(tip.y - originY) > 4) {
    ctx.save();
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(tip.x, originY);
    ctx.lineTo(tip.x, tip.y);
    ctx.stroke();
    ctx.restore();
  }

  // Thermostat contact & circuit latch
  if (state.thermostat) {
    const contactX = originX + Lpx;
    const contactY = originY - 45;
    const dist = Math.hypot(tip.x - contactX, tip.y - contactY);
    const touching = dist < 14 || tip.y <= contactY;

    if (touching && state.latchEnabled) {
      state.latched = true;
    }
    const closed = touching || (state.latchEnabled && state.latched);

    ctx.fillStyle = closed ? "#22c55e" : "#ef4444";
    ctx.beginPath();
    ctx.arc(contactX, contactY, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = "#94a3b8";
    ctx.font = "12px sans-serif";
    ctx.fillText(state.latched ? "Contact (LATCHED)" : "Contact", contactX + 12, contactY + 4);

    if (state.latched && !touching) {
      valCircuit.textContent = "LATCHED (ON)";
      valCircuit.style.color = "#f59e0b";
    } else {
      valCircuit.textContent = closed ? "CLOSED (ON)" : "OPEN (OFF)";
      valCircuit.style.color = closed ? "#22c55e" : "#ef4444";
    }
    btnUnlatch.style.display = state.latched ? "block" : "none";
  }

  // Temperature badge on canvas
  ctx.fillStyle = "#e2e8f0";
  ctx.font = "600 14px ui-monospace, monospace";
  ctx.fillText(`T = ${state.T} °C`, 20, 30);
}

// Event Listeners
tempSlider.addEventListener("input", (e) => {
  state.T = Number(e.target.value);
  tempDisplay.textContent = `${state.T} °C`;
  render();
});

matTopSelect.addEventListener("change", (e) => {
  state.topMat = e.target.value;
  updateMaterialInfo();
  render();
});

matBottomSelect.addEventListener("change", (e) => {
  state.bottomMat = e.target.value;
  updateMaterialInfo();
  render();
});

lengthSlider.addEventListener("input", (e) => {
  state.lengthMm = Number(e.target.value);
  lengthDisplay.textContent = `${state.lengthMm} mm`;
  render();
});

thickSlider.addEventListener("input", (e) => {
  state.thickMm = Number(e.target.value);
  thickDisplay.textContent = `${state.thickMm.toFixed(1)} mm`;
  render();
});

thermostatToggle.addEventListener("change", (e) => {
  state.thermostat = e.target.checked;
  thermostatReadout.style.display = state.thermostat ? "flex" : "none";
  latchGroup.style.display = state.thermostat ? "block" : "none";
  if (!state.thermostat) state.latched = false;
  render();
});

latchToggle.addEventListener("change", (e) => {
  state.latchEnabled = e.target.checked;
  if (!state.latchEnabled) state.latched = false;
  render();
});

btnUnlatch.addEventListener("click", () => {
  state.latched = false;
  render();
});

btnReset.addEventListener("click", () => {
  state.cycling = false;
  btnCycle.textContent = "▶ Cycle Temp";
  state.T = 20;
  state.topMat = "invar";
  state.bottomMat = "brass";
  state.lengthMm = 120;
  state.thickMm = 1.0;

  tempSlider.value = state.T;
  tempDisplay.textContent = `${state.T} °C`;
  matTopSelect.value = state.topMat;
  matBottomSelect.value = state.bottomMat;
  lengthSlider.value = state.lengthMm;
  lengthDisplay.textContent = `${state.lengthMm} mm`;
  thickSlider.value = state.thickMm;
  thickDisplay.textContent = `${state.thickMm.toFixed(1)} mm`;
  updateMaterialInfo();
  render();
});

btnCycle.addEventListener("click", () => {
  state.cycling = !state.cycling;
  btnCycle.textContent = state.cycling ? "⏸ Pause" : "▶ Cycle Temp";
});

function animate() {
  if (state.cycling) {
    state.T += state.cycleDir * 1.5;
    if (state.T >= 300) {
      state.T = 300;
      state.cycleDir = -1;
    } else if (state.T <= -50) {
      state.T = -50;
      state.cycleDir = 1;
    }
    tempSlider.value = Math.round(state.T);
    tempDisplay.textContent = `${Math.round(state.T)} °C`;
    render();
  }
  requestAnimationFrame(animate);
}

populateSelects();
render();
animate();
