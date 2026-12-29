// Rigging System — Bimetallic Actuator + Pushrod + Pivoted Lever Kinematics

const T0 = 20;
const PX_PER_METER = 3200;
const ORIGIN_X = 100;
const ORIGIN_Y = 300;

// Fixed Invar/Brass actuator for rigging demo
const ACTUATOR = {
  alpha1: 1.2e-6,
  alpha2: 19.0e-6,
  E1: 141e9,
  E2: 100e9,
  L: 0.12,
  t: 0.001,
};

const state = {
  T: 20,
  pivotRatio: 0.35,
  rodMm: 90,
  leverMm: 140,
  ballastKg: 5,
  gravityDeg: 0,
  cycling: false,
  cycleDir: 1,
  shiftWarnTimer: 0,
  shiftTargetDeg: 0,
  failTimer: 0,
  sparks: [],
};

const canvas = document.getElementById("rig-canvas");
const ctx = canvas.getContext("2d");

const tempSlider = document.getElementById("temp-slider");
const tempDisplay = document.getElementById("temp-display");
const pivotSlider = document.getElementById("pivot-slider");
const pivotDisplay = document.getElementById("pivot-display");
const rodSlider = document.getElementById("rod-slider");
const rodDisplay = document.getElementById("rod-display");
const leverSlider = document.getElementById("lever-slider");
const leverDisplay = document.getElementById("lever-display");
const ballastSlider = document.getElementById("ballast-slider");
const ballastDisplay = document.getElementById("ballast-display");
const gravitySlider = document.getElementById("gravity-slider");
const gravityDisplay = document.getElementById("gravity-display");

const valTemp = document.getElementById("val-temp");
const valAngle = document.getElementById("val-angle");
const valMa = document.getElementById("val-ma");
const valStroke = document.getElementById("val-stroke");
const valLoad = document.getElementById("val-load");
const valPlate = document.getElementById("val-plate");
const btnCycle = document.getElementById("btn-cycle");

function computeCurvature(T) {
  const dT = T - T0;
  const h = ACTUATOR.t * 2;
  const m = 1;
  const n = ACTUATOR.E1 / ACTUATOR.E2;
  const num = 6 * (ACTUATOR.alpha2 - ACTUATOR.alpha1) * dT * Math.pow(1 + m, 2);
  const den = h * (3 * Math.pow(1 + m, 2) + (1 + m * n) * (m * m + 1 / (m * n)));
  return num / den;
}

function getStripTip(kappa) {
  if (Math.abs(kappa) < 1e-6) {
    return { x: ORIGIN_X + ACTUATOR.L * PX_PER_METER, y: ORIGIN_Y };
  }
  const R = 1 / kappa;
  const theta = ACTUATOR.L * kappa;
  const cx = R * Math.sin(theta);
  const cy = R * (1 - Math.cos(theta));
  return {
    x: ORIGIN_X + cx * PX_PER_METER,
    y: ORIGIN_Y - cy * PX_PER_METER,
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

function drawJoint(x, y, color = "#e2e8f0") {
  ctx.beginPath();
  ctx.arc(x, y, 6, 0, Math.PI * 2);
  ctx.fillStyle = "#1e293b";
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.5;
  ctx.stroke();
}

function render() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  if (state.failTimer > 0) {
    const mag = state.failTimer * 8;
    ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
  }
  if (typeof drawSunkenGalleonBg === "function") {
    drawSunkenGalleonBg(ctx, canvas.width, canvas.height, performance.now() * 0.001);
  }
  drawGrid();

  const kappa = computeCurvature(state.T);
  const tip = getStripTip(kappa);

  // Draw clamped mount
  ctx.fillStyle = "#334155";
  ctx.fillRect(ORIGIN_X - 24, ORIGIN_Y - 40, 24, 80);

  // Draw bimetallic strip
  const segments = 50;
  ctx.beginPath();
  for (let i = 0; i <= segments; i++) {
    const s = (i / segments) * ACTUATOR.L;
    let px, py;
    if (Math.abs(kappa) < 1e-6) {
      px = ORIGIN_X + s * PX_PER_METER;
      py = ORIGIN_Y;
    } else {
      const R = 1 / kappa;
      const th = s * kappa;
      px = ORIGIN_X + R * Math.sin(th) * PX_PER_METER;
      py = ORIGIN_Y - R * (1 - Math.cos(th)) * PX_PER_METER;
    }
    i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
  }
  ctx.strokeStyle = "#eab308";
  ctx.lineWidth = 8;
  ctx.lineCap = "round";
  ctx.stroke();

  // Rigging geometry:
  // Pivot is fixed above the strip tip
  const leverPx = state.leverMm * 1e-3 * PX_PER_METER;
  const inputArmPx = leverPx * state.pivotRatio;
  const outputArmPx = leverPx * (1 - state.pivotRatio);

  const pivotX = ORIGIN_X + ACTUATOR.L * PX_PER_METER + inputArmPx * 0.6;
  const pivotY = ORIGIN_Y - 120;

  // Approximate lever angle from tip vertical displacement, counteracted by gravity-rotated cannon ballast
  const gRad = (state.gravityDeg * Math.PI) / 180;
  const gx = Math.sin(gRad);
  const gy = Math.cos(gRad);

  const tipDispPx = ORIGIN_Y - tip.y;
  const sagPx = state.ballastKg * (1 - state.pivotRatio) * 1.4 * gy;
  const angleRad = Math.atan2(tipDispPx - sagPx, inputArmPx);
  const clampedAngle = Math.max(-0.7, Math.min(0.7, angleRad));

  // Input joint on lever (left of pivot)
  const inX = pivotX - Math.cos(clampedAngle) * inputArmPx;
  const inY = pivotY - Math.sin(clampedAngle) * inputArmPx;

  // Output joint on lever (right of pivot)
  const outX = pivotX + Math.cos(clampedAngle) * outputArmPx;
  const outY = pivotY + Math.sin(clampedAngle) * outputArmPx;

  // Draw Pushrod connecting strip tip to lever input joint
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  ctx.lineTo(inX, inY);
  ctx.strokeStyle = "#38bdf8";
  ctx.lineWidth = 3;
  ctx.stroke();

  // Draw Lever Arm
  ctx.beginPath();
  ctx.moveTo(inX, inY);
  ctx.lineTo(outX, outY);
  ctx.strokeStyle = "#94a3b8";
  ctx.lineWidth = 7;
  ctx.lineCap = "round";
  ctx.stroke();

  // Draw fixed pivot bracket
  ctx.fillStyle = "#475569";
  ctx.beginPath();
  ctx.moveTo(pivotX - 12, pivotY - 24);
  ctx.lineTo(pivotX + 12, pivotY - 24);
  ctx.lineTo(pivotX, pivotY);
  ctx.closePath();
  ctx.fill();

  // Joints
  drawJoint(tip.x, tip.y, "#eab308");
  drawJoint(inX, inY, "#38bdf8");
  drawJoint(pivotX, pivotY, "#f8fafc");
  drawJoint(outX, outY, "#22c55e");

  // Draw Circuit Mechanism box to the right of the pressure plate
  const mechX = 690;
  const mechY = 365;
  const mechW = 46;
  const mechH = 34;

  // Draw Pressure Plate below the output joint & check ballast contact
  const plateY = 395;
  const plateX = outX;
  const plateW = 70;
  let platePressed = false;

  // Draw Cannon Ballast hanging from output joint along gravity vector
  if (state.ballastKg > 0) {
    const ropeLen = 55;
    const ballR = 8 + state.ballastKg * 0.55;
    const ballX = outX + gx * ropeLen;
    let ballY = outY + gy * ropeLen;

    if (ballY + ballR >= plateY) {
      ballY = plateY - ballR;
      platePressed = true;
    }

    // Check collision with Circuit Mechanism
    const hitMech =
      ballX + ballR > mechX &&
      ballX - ballR < mechX + mechW &&
      ballY + ballR > mechY &&
      ballY - ballR < mechY + mechH;

    if (hitMech && state.failTimer <= 0) {
      state.failTimer = 1.2;
      state.sparks = Array.from({ length: 18 }, () => ({
        x: mechX + mechW / 2,
        y: mechY + mechH / 2,
        vx: (Math.random() - 0.5) * 6,
        vy: (Math.random() - 0.7) * 6,
        life: 1.0,
      }));
    }

    ctx.beginPath();
    ctx.moveTo(outX, outY);
    ctx.lineTo(ballX - gx * ballR, ballY - gy * ballR);
    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 3]);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.beginPath();
    ctx.arc(ballX, ballY, ballR, 0, Math.PI * 2);
    ctx.fillStyle = "#334155";
    ctx.fill();
    ctx.strokeStyle = "#64748b";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = "#e2e8f0";
    ctx.font = "11px ui-monospace, monospace";
    ctx.textAlign = "center";
    ctx.fillText(`${state.ballastKg}kg`, ballX, ballY + 4);
    ctx.textAlign = "left";
  }

  // Render Pressure Plate & Ballast Mechanism linkage
  ctx.fillStyle = platePressed ? "#22c55e" : "#475569";
  ctx.fillRect(plateX - plateW / 2, platePressed ? plateY + 3 : plateY, plateW, 8);
  ctx.strokeStyle = platePressed ? "#4ade80" : "#64748b";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(plateX - plateW / 2, platePressed ? plateY + 3 : plateY, plateW, 8);

  ctx.fillStyle = "#94a3b8";
  ctx.font = "11px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(platePressed ? "PLATE PRESSED (MECH ON)" : "PRESSURE PLATE", plateX, plateY + 24);
  ctx.textAlign = "left";

  valPlate.textContent = platePressed ? "PRESSED (ON)" : "IDLE";
  valPlate.style.color = platePressed ? "#22c55e" : "#94a3b8";

  // Render Circuit Mechanism & Failure Sparks
  ctx.fillStyle = state.failTimer > 0 ? "rgba(239, 68, 68, 0.35)" : "#1e293b";
  ctx.fillRect(mechX, mechY, mechW, mechH);
  ctx.strokeStyle = state.failTimer > 0 ? "#ef4444" : "#38bdf8";
  ctx.lineWidth = 2;
  ctx.strokeRect(mechX, mechY, mechW, mechH);
  ctx.fillStyle = "#e2e8f0";
  ctx.font = "10px ui-monospace, monospace";
  ctx.fillText("CIRCUIT", mechX + 3, mechY + 21);

  for (const s of state.sparks) {
    ctx.fillStyle = `rgba(251, 191, 36, ${s.life})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  if (state.failTimer > 0) {
    ctx.fillStyle = "rgba(239, 68, 68, 0.2)";
    ctx.fillRect(16, 56, 320, 30);
    ctx.strokeStyle = "#ef4444";
    ctx.strokeRect(16, 56, 320, 30);
    ctx.fillStyle = "#f87171";
    ctx.font = "600 12px ui-monospace, monospace";
    ctx.fillText("💥 CIRCUIT SMASHED BY BALLAST!", 26, 75);
  }
  ctx.restore();

  // Draw Gravity Vector indicator in top-right corner
  const gCenterX = canvas.width - 55;
  const gCenterY = 55;
  const gLen = 24;
  ctx.beginPath();
  ctx.arc(gCenterX, gCenterY, 32, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(30, 41, 59, 0.7)";
  ctx.fill();
  ctx.strokeStyle = "#334155";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(gCenterX, gCenterY);
  ctx.lineTo(gCenterX + gx * gLen, gCenterY + gy * gLen);
  ctx.strokeStyle = "#f97316";
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = "#f97316";
  ctx.font = "11px ui-monospace, monospace";
  ctx.textAlign = "center";
  ctx.fillText(`g (${state.gravityDeg}°)`, gCenterX, gCenterY + 46);
  ctx.textAlign = "left";

  // Gravity rotation warning indicator
  if (state.shiftWarnTimer > 0) {
    ctx.save();
    ctx.strokeStyle = "#f59e0b";
    ctx.lineWidth = 3;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.arc(gCenterX, gCenterY, 38, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = "rgba(245, 158, 11, 0.18)";
    ctx.fillRect(16, 16, 320, 32);
    ctx.strokeStyle = "#f59e0b";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(16, 16, 320, 32);
    ctx.fillStyle = "#fbbf24";
    ctx.font = "600 12px ui-monospace, monospace";
    ctx.fillText(`⚠️ GRAVITY SHIFT IN ${state.shiftWarnTimer.toFixed(1)}s → ${state.shiftTargetDeg}°`, 26, 36);
  }

  // Update readouts
  valTemp.textContent = `${Math.round(state.T)} °C`;
  valAngle.textContent = `${((clampedAngle * 180) / Math.PI).toFixed(1)}°`;
  const ma = (1 - state.pivotRatio) / state.pivotRatio;
  valMa.textContent = `${ma.toFixed(2)}×`;
  const strokeMm = ((outY - pivotY) / PX_PER_METER) * 1000;
  valStroke.textContent = `${strokeMm >= 0 ? "+" : ""}${strokeMm.toFixed(2)} mm`;
  valLoad.textContent = `${(state.ballastKg * 9.81).toFixed(1)} N`;
}

tempSlider.addEventListener("input", (e) => {
  state.T = Number(e.target.value);
  tempDisplay.textContent = `${state.T} °C`;
  render();
});

pivotSlider.addEventListener("input", (e) => {
  state.pivotRatio = Number(e.target.value);
  pivotDisplay.textContent = state.pivotRatio.toFixed(2);
  render();
});

rodSlider.addEventListener("input", (e) => {
  state.rodMm = Number(e.target.value);
  rodDisplay.textContent = `${state.rodMm} mm`;
  render();
});

leverSlider.addEventListener("input", (e) => {
  state.leverMm = Number(e.target.value);
  leverDisplay.textContent = `${state.leverMm} mm`;
  render();
});

ballastSlider.addEventListener("input", (e) => {
  state.ballastKg = Number(e.target.value);
  ballastDisplay.textContent = `${state.ballastKg} kg`;
  render();
});

gravitySlider.addEventListener("input", (e) => {
  state.gravityDeg = Number(e.target.value);
  gravityDisplay.textContent = `${state.gravityDeg}°`;
  render();
});

btnCycle.addEventListener("click", () => {
  state.cycling = !state.cycling;
  btnCycle.textContent = state.cycling ? "⏸ Pause" : "▶ Cycle Temp";
});

document.getElementById("btn-shift").addEventListener("click", () => {
  state.shiftTargetDeg = state.gravityDeg === 45 ? -45 : 45;
  state.shiftWarnTimer = 2.0;
  render();
});

function animate() {
  let dirty = false;
  if (state.shiftWarnTimer > 0) {
    state.shiftWarnTimer = Math.max(0, state.shiftWarnTimer - 0.016);
    if (state.shiftWarnTimer === 0) {
      state.gravityDeg = state.shiftTargetDeg;
      gravitySlider.value = state.gravityDeg;
      gravityDisplay.textContent = `${state.gravityDeg}°`;
    }
    dirty = true;
  }
  if (state.cycling) {
    state.T += state.cycleDir * 1.5;
    if (state.T >= 280) { state.T = 280; state.cycleDir = -1; }
    else if (state.T <= -50) { state.T = -50; state.cycleDir = 1; }
    tempSlider.value = Math.round(state.T);
    tempDisplay.textContent = `${Math.round(state.T)} °C`;
    dirty = true;
  }
  if (state.failTimer > 0) {
    state.failTimer = Math.max(0, state.failTimer - 0.016);
    for (const s of state.sparks) {
      s.x += s.vx;
      s.y += s.vy;
      s.vy += 0.2;
      s.life = Math.max(0, s.life - 0.025);
    }
    dirty = true;
  }
  if (dirty) render();
  requestAnimationFrame(animate);
}

render();
animate();
