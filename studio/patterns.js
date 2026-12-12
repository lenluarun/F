"use strict";
// Each pairing defines a shape and a distinct motion field.
const glyphs = [
  "Lines",
  "Diamonds",
  "Stars",
  "Squares",
  "Arcs",
  "Circles",
  "Triangles",
  "Crosses",
];
const fields = [
  "Cascade",
  "Orbitals",
  "Spiral",
  "Pulse",
  "Strata",
  "Vortex",
  "Helix",
  "Wavefront",
];
const patterns = new Map();
for (const field of fields)
  for (const glyph of glyphs)
    patterns.set(field + " · " + glyph, { field, glyph });
function drawPattern(ctx, pattern, t) {
  const { field, glyph } = pattern;
  ctx.translate(320, 180);
  ctx.globalCompositeOperation = "lighter";
  const hue = fields.indexOf(field) * 42 + glyphs.indexOf(glyph) * 16;
  for (let i = 0; i < 96; i++) {
    const j = i % 12,
      k = Math.floor(i / 12),
      a = 2.4 * i + t * 0.3;
    let x = (j - 5.5) * 54,
      y = (k - 3.5) * 46,
      r = 14,
      angle = t * 0.4;
    switch (field) {
      case "Cascade":
        y = ((k * 47 + t * (55 + j * 6) + j * 97) % 376) - 188;
        angle = j * 0.1;
        break;
      case "Orbitals":
        x = 260 * Math.cos(a);
        y = Math.sin(a) * 140 * Math.cos(k + t * 0.45);
        r = 5 + k;
        break;
      case "Spiral":
        x = i * 3.3 * Math.cos(a);
        y = i * 2.1 * Math.sin(a);
        angle = a;
        r = 3 + i * 0.16;
        break;
      case "Pulse":
        r = 13 + 11 * Math.sin(i * 0.35 + t * 3);
        angle += i * 0.14;
        break;
      case "Strata":
        x = ((((j * 58 + t * 45 * (k % 2 ? 1 : -1)) % 696) + 696) % 696) - 348;
        y += Math.sin(x * 0.019 + t + k) * 18;
        angle = 0;
        break;
      case "Vortex": {
        const z = ((i / 96 + t * 0.18) % 1) ** 2;
        x = 380 * z * Math.cos(a);
        y = 220 * z * Math.sin(a);
        r = 4 + 35 * z;
        angle = -a;
        break;
      }
      case "Helix":
        x = i * 6.7 - 320;
        y = 124 * Math.sin(i * 0.13 + t * 2);
        r = 11 + 8 * Math.cos(i * 0.13 + t * 2);
        angle = i * 0.12;
        break;
      case "Wavefront": {
        const q = Math.sin(Math.hypot(x, y) / 43 - t * 4);
        y += q * 28;
        angle = q;
        r = 11 + 6 * q;
        break;
      }
    }
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.strokeStyle = "hsl(" + ((hue + i * 0.9 + t * 8) % 360) + ",85%,62%)";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    switch (glyph) {
      case "Lines":
        ctx.moveTo(-r * 1.8, 0);
        ctx.lineTo(r * 1.8, 0);
        break;
      case "Diamonds":
        ctx.moveTo(0, -r * 1.4);
        ctx.lineTo(r * 0.65, 0);
        ctx.lineTo(0, r * 1.4);
        ctx.lineTo(-r * 0.65, 0);
        ctx.closePath();
        break;
      case "Stars":
        for (let n = 0; n < 10; n++) {
          const s = n % 2 ? r * 0.4 : r;
          ctx.lineTo(
            s * Math.cos((n * Math.PI) / 5),
            s * Math.sin((n * Math.PI) / 5),
          );
        }
        ctx.closePath();
        break;
      case "Squares":
        ctx.rect(-r, -r, 2 * r, 2 * r);
        break;
      case "Arcs":
        ctx.arc(0, 0, r, 0, Math.PI * 1.4);
        break;
      case "Circles":
        ctx.arc(0, 0, r, 0, 2 * Math.PI);
        break;
      case "Triangles":
        ctx.moveTo(0, -r);
        ctx.lineTo(-r, r);
        ctx.lineTo(r, r);
        ctx.closePath();
        break;
      case "Crosses":
        ctx.moveTo(-r, 0);
        ctx.lineTo(r, 0);
        ctx.moveTo(0, -r);
        ctx.lineTo(0, r);
        break;
    }
    ctx.stroke();
    ctx.restore();
  }
}
