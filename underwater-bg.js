// Sunken Galleon Underwater Background & Caustic Lighting

const BUBBLES = Array.from({ length: 24 }, (_, i) => ({
  x: (i * 97) % 840,
  y: (i * 61) % 460,
  r: 1.5 + (i % 4) * 0.8,
  speed: 0.35 + (i % 5) * 0.15,
}));

function drawSunkenGalleonBg(ctx, w, h, time = 0) {
  // Deep ocean gradient
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, "#062138");
  grad.addColorStop(0.55, "#041628");
  grad.addColorStop(1, "#020b14");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Underwater caustic light rays from surface
  ctx.save();
  for (let i = 0; i < 6; i++) {
    const sway = Math.sin(time * 0.6 + i * 1.1) * 18;
    const xTop = 80 + i * 135 + sway;
    const rayGrad = ctx.createLinearGradient(xTop, 0, xTop + 70, h * 0.85);
    rayGrad.addColorStop(0, "rgba(56, 189, 248, 0.11)");
    rayGrad.addColorStop(1, "rgba(56, 189, 248, 0)");
    ctx.fillStyle = rayGrad;
    ctx.beginPath();
    ctx.moveTo(xTop - 25, 0);
    ctx.lineTo(xTop + 30, 0);
    ctx.lineTo(xTop + 120, h * 0.85);
    ctx.lineTo(xTop + 10, h * 0.85);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Seabed silhouette
  ctx.fillStyle = "#030c16";
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, h - 42);
  ctx.quadraticCurveTo(w * 0.25, h - 58, w * 0.5, h - 38);
  ctx.quadraticCurveTo(w * 0.78, h - 22, w, h - 46);
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();

  // Sunken Galleon hull silhouette (tilted on seabed)
  ctx.save();
  ctx.translate(w * 0.66, h - 56);
  ctx.rotate(-0.12);
  ctx.fillStyle = "rgba(8, 22, 36, 0.85)";
  ctx.strokeStyle = "rgba(30, 58, 88, 0.45)";
  ctx.lineWidth = 1.5;

  // Hull
  ctx.beginPath();
  ctx.moveTo(-130, -18);
  ctx.lineTo(120, -28);
  ctx.lineTo(95, 22);
  ctx.lineTo(-105, 24);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Broken main mast & rigging
  ctx.strokeStyle = "rgba(25, 52, 78, 0.6)";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-10, -22);
  ctx.lineTo(-18, -145);
  ctx.moveTo(-55, -95);
  ctx.lineTo(35, -108);
  ctx.stroke();

  // Faintly glowing portholes
  ctx.fillStyle = "rgba(56, 189, 248, 0.16)";
  for (let p = -70; p <= 60; p += 32) {
    ctx.beginPath();
    ctx.arc(p, -2, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Rising bubbles
  ctx.fillStyle = "rgba(186, 230, 253, 0.28)";
  for (const b of BUBBLES) {
    const by = (b.y - time * b.speed * 28) % h;
    const drawY = by < 0 ? by + h : by;
    const drawX = b.x + Math.sin(time * 1.5 + b.y) * 4;
    ctx.beginPath();
    ctx.arc(drawX, drawY, b.r, 0, Math.PI * 2);
    ctx.fill();
  }
}
