// Procedural dip-pen ink, misregistered matte watercolor wash, paper tooth, and stippled sunbursts.
// Crafted directly from the Australian glass-mural aesthetic:
// warm unbleached cotton paper (#F3EEE0), brittle soot ink (#1C1B1A), multiply gouache washes.

export const PALETTE = {
  paper: '#F3EEE0',
  paperWarm: '#EFE8D5',
  ink: '#1C1B1A',
  inkSoft: '#2E2A27',
  ochre: '#E4BC30',
  ochreSoft: '#DFBE4A',
  tangerine: '#DE6E27',
  peachStem: '#DFB08A',
  umberMound: '#745343',
  umberDark: '#593F33',
  goldDiamond: '#E2BA1E',
  penguinTaupe: '#8E756B',
  penguinTaupeDeep: '#6B554D',
  penguinWing: '#5B4942',
  penguinBelly: '#F7F3E8',
  cobalt: '#1A549E',
  plum: '#3E1C36',
};

// Fast deterministic hash for stable hand-drawn jitter (no flickering at rest).
export function hash1D(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

export function noise1D(x, seed = 0) {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  const a = hash1D(i + seed * 57.3) * 2 - 1;
  const b = hash1D(i + 1 + seed * 57.3) * 2 - 1;
  return a + (b - a) * u;
}

// Generate seamless warm cotton paper grain tile once at boot.
export function createPaperPattern(ctx) {
  const size = 256;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const octx = off.getContext('2d');

  octx.fillStyle = PALETTE.paper;
  octx.fillRect(0, 0, size, size);

  // Subtle warm mottled watercolor-paper tone clouds
  for (let i = 0; i < 42; i++) {
    const x = hash1D(i * 3.1 + 1) * size;
    const y = hash1D(i * 5.7 + 2) * size;
    const r = 18 + hash1D(i * 7.3 + 3) * 34;
    const g = octx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, i % 2 === 0 ? 'rgba(214, 198, 165, 0.08)' : 'rgba(255, 252, 244, 0.09)');
    g.addColorStop(1, 'rgba(243, 238, 224, 0)');
    octx.fillStyle = g;
    octx.beginPath();
    octx.arc(x, y, r, 0, Math.PI * 2);
    octx.fill();
  }

  // Fine cotton tooth & tiny organic flecks
  const img = octx.getImageData(0, 0, size, size);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const px = (i >> 2);
    const n = (hash1D(px * 0.73 + 11.4) - 0.5) * 9;
    d[i] = Math.min(255, Math.max(0, d[i] + n));
    d[i + 1] = Math.min(255, Math.max(0, d[i + 1] + n * 0.95));
    d[i + 2] = Math.min(255, Math.max(0, d[i + 2] + n * 0.85));
  }
  octx.putImageData(img, 0, 0);

  // Tiny faint cellulose fibers
  octx.strokeStyle = 'rgba(130, 114, 92, 0.07)';
  octx.lineWidth = 0.7;
  for (let i = 0; i < 36; i++) {
    const x = hash1D(i * 13.7 + 5) * size;
    const y = hash1D(i * 19.1 + 9) * size;
    const ang = hash1D(i * 23.3) * Math.PI * 2;
    const len = 4 + hash1D(i * 29.9) * 8;
    octx.beginPath();
    octx.moveTo(x, y);
    octx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    octx.stroke();
  }

  return ctx.createPattern(off, 'repeat');
}

// Subdivide a polyline and apply organic hand-tremolo perpendicular jitter.
export function wobblyPoints(pts, {
  closed = false,
  step = 6,
  wobble = 0.9,
  seed = 1,
  boilFrame = 0,
} = {}) {
  const out = [];
  const count = closed ? pts.length : pts.length - 1;
  const fSeed = seed + boilFrame * 31.7;
  let distAcc = 0;

  for (let i = 0; i < count; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    if (len < 0.001) continue;
    const nx = -dy / len;
    const ny = dx / len;
    const segs = Math.max(1, Math.round(len / step));
    for (let s = 0; s < segs; s++) {
      const t = s / segs;
      const px = a.x + dx * t;
      const py = a.y + dy * t;
      // Keep endpoints anchored when open
      const edgeFade = closed ? 1 : Math.sin(Math.min(1, (i + t) / count) * Math.PI);
      const jitter = noise1D((distAcc + t * len) * 0.14, fSeed) * wobble * (closed ? 1 : (0.35 + 0.65 * edgeFade));
      out.push({ x: px + nx * jitter, y: py + ny * jitter });
    }
    distAcc += len;
  }
  if (!closed && pts.length > 0) {
    out.push({ x: pts[pts.length - 1].x, y: pts[pts.length - 1].y });
  }
  return out;
}

// Draw a brittle fine-nib soot-ink stroke with subtle pressure variation.
export function drawInkPath(ctx, pts, {
  closed = false,
  color = PALETTE.ink,
  lineWidth = 1.45,
  alpha = 0.92,
  wobble = 0.85,
  step = 6,
  seed = 1,
  boilFrame = 0,
  doublePass = false,
} = {}) {
  if (!pts || pts.length < 2) return;
  const wp = wobblyPoints(pts, { closed, step, wobble, seed, boilFrame });
  if (wp.length < 2) return;

  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.globalAlpha = alpha;

  const trace = (list) => {
    ctx.beginPath();
    ctx.moveTo(list[0].x, list[0].y);
    for (let i = 1; i < list.length - 1; i++) {
      const mx = (list[i].x + list[i + 1].x) * 0.5;
      const my = (list[i].y + list[i + 1].y) * 0.5;
      ctx.quadraticCurveTo(list[i].x, list[i].y, mx, my);
    }
    const last = list[list.length - 1];
    ctx.lineTo(last.x, last.y);
    if (closed) ctx.closePath();
    ctx.stroke();
  };

  trace(wp);

  if (doublePass) {
    const wp2 = wobblyPoints(pts, {
      closed,
      step: step + 2,
      wobble: wobble * 1.15,
      seed: seed + 99,
      boilFrame,
    });
    ctx.globalAlpha = alpha * 0.32;
    ctx.lineWidth = lineWidth * 0.7;
    trace(wp2);
  }
  ctx.restore();
}

// Draw a matte watercolor/gouache wash shape with multiply blend, pigment granulation & soft wet edge.
export function drawWashShape(ctx, pts, {
  color = PALETTE.penguinTaupe,
  deepColor = null,
  alpha = 0.78,
  offsetX = 0,
  offsetY = 0,
  wobble = 1.5,
  step = 7,
  seed = 7,
  boilFrame = 0,
  multiply = true,
  edgeBleed = true,
} = {}) {
  if (!pts || pts.length < 3) return;
  const wp = wobblyPoints(pts, { closed: true, step, wobble, seed, boilFrame });
  if (wp.length < 3) return;

  ctx.save();
  ctx.translate(offsetX, offsetY);
  if (multiply) ctx.globalCompositeOperation = 'multiply';

  const makePath = (list) => {
    ctx.beginPath();
    ctx.moveTo(list[0].x, list[0].y);
    for (let i = 1; i < list.length; i++) {
      const curr = list[i];
      const next = list[(i + 1) % list.length];
      ctx.quadraticCurveTo(curr.x, curr.y, (curr.x + next.x) * 0.5, (curr.y + next.y) * 0.5);
    }
    ctx.closePath();
  };

  // Base pigment pass
  makePath(wp);
  ctx.fillStyle = color;
  ctx.globalAlpha = alpha;
  ctx.fill();

  // Second slightly offset thin glaze for authentic hand-brushed uneven gouache density
  const wp2 = wobblyPoints(pts, {
    closed: true,
    step: step + 3,
    wobble: wobble * 1.3,
    seed: seed + 41,
    boilFrame,
  });
  ctx.save();
  ctx.translate(0.9, 0.7);
  makePath(wp2);
  ctx.fillStyle = deepColor || color;
  ctx.globalAlpha = alpha * 0.28;
  ctx.fill();
  ctx.restore();

  // Soft pigment pooling along outer edge (classic watercolor dry rim)
  if (edgeBleed) {
    makePath(wp);
    ctx.strokeStyle = deepColor || color;
    ctx.lineWidth = 1.3;
    ctx.globalAlpha = alpha * 0.22;
    ctx.stroke();
  }

  ctx.restore();
}

// Draw a stippled concentric sunburst (the signature saffron/tangerine motif from the mural).
export function drawStippledSunburst(ctx, x, y, maxR, {
  color = PALETTE.ochre,
  rings = 6,
  alpha = 0.75,
  seed = 1,
  phase = 0,
  ringScale = 1,
} = {}) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';

  for (let rIdx = 0; rIdx < rings; rIdx++) {
    const frac = (rIdx + 1) / rings;
    const r = maxR * frac * ringScale;
    if (r < 3) continue;
    const dashes = Math.max(8, Math.round(r * 0.65));
    const dashLen = 3.2 + frac * 2.8;
    ctx.lineWidth = 1.15 + (1 - frac) * 0.55;
    ctx.globalAlpha = alpha * (0.95 - frac * 0.2);

    const rot = phase * (rIdx % 2 === 0 ? 1 : -0.7) + hash1D(seed + rIdx * 3.1) * Math.PI;
    for (let d = 0; d < dashes; d++) {
      const a = rot + (d / dashes) * Math.PI * 2 + (hash1D(seed * 19 + rIdx * 31 + d) - 0.5) * 0.08;
      const rJitter = (hash1D(seed * 7 + rIdx * 13 + d * 2) - 0.5) * 2.2;
      const r0 = r + rJitter;
      const r1 = r0 + dashLen * (0.75 + hash1D(seed + d * 5.3) * 0.5);
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
      ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
      ctx.stroke();
    }
  }
  ctx.restore();
}
