// Interactive sunlit Australian-mural sandbox world:
// - Wavering vertical ochre reeds with real spring sway when brushed by the penguin
// - Stippled concentric saffron & tangerine sunbursts (ambient + chirp/landing blooms)
// - Faint peach botanical stems & vertical golden diamond-and-bowl columns
// - Walkable ground plane + placeable floating raw-umber triangle mounds & golden half-circle bowls

import {
  PALETTE,
  hash1D,
  drawInkPath,
  drawWashShape,
  drawStippledSunburst,
} from './ink.js';

export class MuralWorld {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.groundY = Math.round(height * 0.80);

    this.reeds = [];
    this.sunbursts = [];
    this.botanicals = [];
    this.diamondSpines = [];
    this.platforms = []; // walkable floating raw-umber mounds & golden bowls
    this.blooms = [];    // temporary stippled bursts from chirps & landings
    this.dust = [];      // tiny soot/ochre footstep stipples

    this.rebuildLayout(width, height, true);
  }

  rebuildLayout(width, height, resetPlatforms = false) {
    const oldGround = this.groundY || Math.round(height * 0.80);
    this.width = width;
    this.height = height;
    this.groundY = Math.round(height * 0.80);
    const dyGround = this.groundY - oldGround;

    // 1. Wavering vertical ochre reeds spanning the wall
    this.reeds = [];
    let x = 18;
    let idx = 0;
    while (x < width + 24) {
      this.reeds.push({
        id: idx,
        x,
        bend: 0,
        bendVel: 0,
        bendY: this.groundY - 50,
        alpha: 0.42 + hash1D(idx * 4.3 + 1) * 0.34,
        lineWidth: 1.0 + hash1D(idx * 7.1 + 2) * 0.75,
        seed: idx * 13.7 + 2,
        cooldown: 0,
      });
      x += 24 + hash1D(idx * 9.3 + 4) * 16;
      idx++;
    }

    // 2. Vertical column of stippled concentric sunbursts (left-center, like Panel 1 & 2)
    const burstX = Math.max(76, Math.round(width * 0.14));
    this.sunbursts = [];
    const rows = Math.max(4, Math.ceil(height / 155));
    for (let i = 0; i < rows; i++) {
      const isTangerine = i % 3 === 1;
      this.sunbursts.push({
        x: burstX + (hash1D(i * 11.1) - 0.5) * 18,
        y: 78 + i * 148,
        r: 48 + hash1D(i * 5.3) * 18,
        color: isTangerine ? PALETTE.tangerine : PALETTE.ochre,
        alpha: isTangerine ? 0.52 : 0.48,
        seed: i * 17 + 3,
        speed: (i % 2 === 0 ? 1 : -1) * (0.04 + hash1D(i * 3.7) * 0.04),
      });
    }
    // Companion smaller sunburst drifting near upper center-right
    this.sunbursts.push({
      x: Math.round(width * 0.54),
      y: Math.round(height * 0.24),
      r: 42,
      color: PALETTE.ochre,
      alpha: 0.42,
      seed: 91,
      speed: 0.03,
    });

    // 3. Ghostly peach botanical leaf stems (Panel 1 & 4)
    this.botanicals = [
      {
        x: Math.round(width * 0.68),
        baseY: this.groundY + 120,
        topY: Math.round(height * 0.22),
        seed: 12,
      },
      {
        x: Math.round(width * 0.34),
        baseY: this.groundY + 120,
        topY: Math.round(height * 0.34),
        seed: 37,
      },
    ];

    // 4. Vertical golden diamond-lozenge & bowl spine on the right edge (Panel 1 & 2)
    this.diamondSpines = [
      {
        x: Math.round(width * 0.87),
        seed: 55,
      },
    ];

    // 5. Starter walkable sandbox perches (raw-umber triangle mounds & golden bowls)
    if (resetPlatforms || this.platforms.length === 0) {
      this.platforms = [
        this.makePlatform('mound', Math.round(width * 0.33), this.groundY - 92, 108, 1),
        this.makePlatform('mound', Math.round(width * 0.56), this.groundY - 158, 122, 2),
        this.makePlatform('bowl', Math.round(width * 0.76), this.groundY - 108, 96, 3),
      ];
    } else {
      for (const p of this.platforms) {
        p.y += dyGround;
        p.x = Math.max(54, Math.min(width - 54, p.x));
      }
    }
  }

  makePlatform(kind, x, y, width = 108, seed = Math.random() * 1000) {
    return {
      id: Math.random().toString(36).slice(2, 9),
      kind, // 'mound' (raw-umber triangle) | 'bowl' (golden half-circle)
      x,
      y,    // top walkable surface Y
      width,
      height: kind === 'mound' ? 40 : 38,
      seed,
      bounce: 0,
      bounceVel: 0,
      boilTimer: 0,
    };
  }

  addPlatform(kind, x, y) {
    const clampedY = Math.max(110, Math.min(this.groundY - 46, y));
    const clampedX = Math.max(64, Math.min(this.width - 64, x));
    const width = kind === 'mound' ? 104 + Math.round(Math.random() * 24) : 92 + Math.round(Math.random() * 16);
    const p = this.makePlatform(kind, clampedX, clampedY, width, Math.floor(Math.random() * 999));
    p.bounce = -9;
    p.boilTimer = 0.35;
    this.platforms.push(p);
    this.spawnBloom(clampedX, clampedY, kind === 'bowl' ? PALETTE.ochre : PALETTE.tangerine, 38);
    return p;
  }

  clearPlatforms() {
    this.platforms = [];
  }

  spawnBloom(x, y, color = PALETTE.tangerine, maxR = 46) {
    this.blooms.push({
      x,
      y,
      color,
      maxR,
      age: 0,
      life: 0.95,
      seed: Math.floor(Math.random() * 999),
    });
  }

  spawnDust(x, y, vx = 0, count = 4, color = PALETTE.umberMound) {
    for (let i = 0; i < count; i++) {
      this.dust.push({
        x: x + (Math.random() - 0.5) * 14,
        y: y - Math.random() * 4,
        vx: vx * 0.18 + (Math.random() - 0.5) * 48,
        vy: -18 - Math.random() * 42,
        r: 1.5 + Math.random() * 2.2,
        age: 0,
        life: 0.35 + Math.random() * 0.28,
        color,
      });
    }
  }

  // Push reeds gently when the penguin walks or flaps through them
  disturbReeds(px, py, vx, vy, audio) {
    const speed = Math.hypot(vx, vy);
    if (speed < 18) return;
    for (const r of this.reeds) {
      if (r.cooldown > 0) continue;
      const dist = Math.abs(r.x - px);
      if (dist < 22) {
        const push = (vx * 0.095) + (px < r.x ? 1 : -1) * Math.min(18, speed * 0.04);
        r.bendVel += Math.max(-420, Math.min(420, push * 9));
        r.bendY = py;
        r.cooldown = 0.24;
        if (audio && speed > 75 && Math.random() < 0.38) {
          audio.pluckReed(r.id, speed);
        }
      }
    }
  }

  // Bounce a platform softly when the penguin lands on it
  nudgePlatform(platform, impact = 1) {
    if (!platform) return;
    platform.bounceVel += 110 * Math.min(1.6, impact);
    platform.boilTimer = 0.28;
  }

  update(dt, time) {
    // Spring physics for vertical ochre reeds
    const k = 34;
    const damp = 4.6;
    for (const r of this.reeds) {
      if (r.cooldown > 0) r.cooldown = Math.max(0, r.cooldown - dt);
      const ambient = Math.sin(time * 0.85 + r.seed) * 1.4;
      const acc = -k * (r.bend - ambient) - damp * r.bendVel;
      r.bendVel += acc * dt;
      r.bend += r.bendVel * dt;
      r.bend = Math.max(-28, Math.min(28, r.bend));
    }

    // Spring settle for platforms
    for (const p of this.platforms) {
      const acc = -160 * p.bounce - 14 * p.bounceVel;
      p.bounceVel += acc * dt;
      p.bounce += p.bounceVel * dt;
      if (p.boilTimer > 0) p.boilTimer = Math.max(0, p.boilTimer - dt);
    }

    // Update ephemeral sunburst blooms
    for (let i = this.blooms.length - 1; i >= 0; i--) {
      const b = this.blooms[i];
      b.age += dt;
      if (b.age >= b.life) this.blooms.splice(i, 1);
    }

    // Update footstep dust stipples
    for (let i = this.dust.length - 1; i >= 0; i--) {
      const d = this.dust[i];
      d.age += dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.vy += 120 * dt;
      if (d.age >= d.life) this.dust.splice(i, 1);
    }
  }

  drawBackground(ctx, paperPattern, time) {
    // 1. Warm cotton paper ground
    ctx.fillStyle = paperPattern || PALETTE.paper;
    ctx.fillRect(0, 0, this.width, this.height);

    // 2. Subtle gallery warmth gradient (very restrained — zero harsh glare)
    const glow = ctx.createRadialGradient(
      this.width * 0.45,
      this.height * 0.22,
      40,
      this.width * 0.5,
      this.height * 0.5,
      Math.max(this.width, this.height) * 0.8
    );
    glow.addColorStop(0, 'rgba(255, 251, 238, 0.24)');
    glow.addColorStop(1, 'rgba(218, 206, 180, 0.14)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, this.width, this.height);

    // 3. Vertical golden diamond-and-bowl architectural spine (recessed Tier-3 bare wash)
    for (const sp of this.diamondSpines) {
      this.#drawDiamondSpine(ctx, sp.x, sp.seed);
    }

    // 4. Stippled concentric sunbursts
    for (const sb of this.sunbursts) {
      drawStippledSunburst(ctx, sb.x, sb.y, sb.r, {
        color: sb.color,
        rings: 6,
        alpha: sb.alpha,
        seed: sb.seed,
        phase: time * sb.speed,
      });
    }

    // 5. Ghostly peach botanical leaf stems
    for (const bot of this.botanicals) {
      this.#drawBotanical(ctx, bot);
    }

    // 6. Swaying vertical ochre pinstripes / reeds
    this.#drawReeds(ctx);

    // 7. Ephemeral chirp & landing stippled blooms
    for (const b of this.blooms) {
      const t = b.age / b.life;
      const easeOut = 1 - Math.pow(1 - t, 3);
      drawStippledSunburst(ctx, b.x, b.y, b.maxR, {
        color: b.color,
        rings: 4,
        alpha: (1 - t) * 0.72,
        seed: b.seed,
        phase: t * 0.6,
        ringScale: 0.25 + easeOut * 0.85,
      });
    }

    // 8. Ground strip (raw-umber dry-brush earth shelf + fine soot horizon line)
    this.#drawGround(ctx);

    // 9. Walkable floating platforms (raw-umber mounds & golden bowls)
    for (const p of this.platforms) {
      this.#drawPlatform(ctx, p, time);
    }
  }

  drawForegroundDust(ctx) {
    ctx.save();
    for (const d of this.dust) {
      const alpha = (1 - d.age / d.life) * 0.65;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = d.color;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  #drawReeds(ctx) {
    ctx.save();
    ctx.lineCap = 'round';
    for (const r of this.reeds) {
      ctx.strokeStyle = PALETTE.ochre;
      ctx.lineWidth = r.lineWidth;
      ctx.globalAlpha = r.alpha;

      const segs = 12;
      ctx.beginPath();
      for (let i = 0; i <= segs; i++) {
        const frac = i / segs;
        const y = frac * this.height;
        // Organic hand-drawn waviness along the vertical stroke
        const handWave = Math.sin(frac * 11 + r.seed) * 2.2 + Math.cos(frac * 5.2 + r.seed * 1.7) * 1.6;
        // Localized bend concentrated around bendY, pinned at top and bottom of panel
        const distFromTouch = Math.abs(y - r.bendY) / (this.height * 0.42);
        const bendInfluence = Math.max(0, 1 - distFromTouch) * Math.sin(frac * Math.PI);
        const x = r.x + handWave + r.bend * bendInfluence;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  #drawBotanical(ctx, bot) {
    const pts = [];
    const steps = 10;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const y = bot.baseY + (bot.topY - bot.baseY) * t;
      const x = bot.x + Math.sin(t * 3.4 + bot.seed) * 14;
      pts.push({ x, y });
    }
    drawInkPath(ctx, pts, {
      color: PALETTE.peachStem,
      lineWidth: 1.5,
      alpha: 0.65,
      wobble: 1.1,
      seed: bot.seed,
    });

    // Alternate elongated botanical leaves with fine center veins
    for (let i = 2; i <= steps - 1; i++) {
      const p = pts[i];
      const side = i % 2 === 0 ? 1 : -1;
      const len = 48 + hash1D(bot.seed + i * 7) * 28;
      const tilt = -0.35 - hash1D(bot.seed + i * 3) * 0.35;
      const tipX = p.x + Math.cos(tilt) * len * side;
      const tipY = p.y + Math.sin(tilt) * len;
      const midX = (p.x + tipX) * 0.5;
      const midY = (p.y + tipY) * 0.5;

      const leafPts = [
        { x: p.x, y: p.y },
        { x: midX - side * 4, y: midY - 12 },
        { x: tipX, y: tipY },
        { x: midX + side * 4, y: midY + 12 },
      ];
      drawInkPath(ctx, leafPts, {
        closed: true,
        color: PALETTE.peachStem,
        lineWidth: 1.2,
        alpha: 0.58,
        wobble: 0.9,
        seed: bot.seed + i * 19,
      });
      drawInkPath(ctx, [{ x: p.x, y: p.y }, { x: tipX, y: tipY }], {
        color: PALETTE.peachStem,
        lineWidth: 0.9,
        alpha: 0.45,
        wobble: 0.5,
        seed: bot.seed + i * 29,
      });
    }
  }

  #drawDiamondSpine(ctx, x, seed) {
    let y = 76;
    let idx = 0;
    while (y < this.groundY + 40) {
      const h = 42;
      const w = 22;
      const pts = [
        { x, y: y - h },
        { x: x + w, y },
        { x, y: y + h },
        { x: x - w, y },
      ];
      drawWashShape(ctx, pts, {
        color: PALETTE.goldDiamond,
        deepColor: PALETTE.ochre,
        alpha: 0.52,
        wobble: 1.4,
        seed: seed + idx * 11,
        edgeBleed: false,
      });

      // Alternate golden half-circle cradle bowl between diamonds
      if (idx % 2 === 1) {
        const by = y + h + 4;
        const bowlPts = [
          { x: x - 26, y: by },
          { x: x + 26, y: by },
          { x: x + 20, y: by + 18 },
          { x, y: by + 25 },
          { x: x - 20, y: by + 18 },
        ];
        drawWashShape(ctx, bowlPts, {
          color: PALETTE.goldDiamond,
          deepColor: PALETTE.ochre,
          alpha: 0.46,
          wobble: 1.3,
          seed: seed + idx * 23,
          edgeBleed: false,
        });
        y += 30;
      }

      y += h * 2 + 6;
      idx++;
    }
  }

  #drawGround(ctx) {
    // Soft umber watercolor earth wash along the bottom shelf
    const groundPts = [
      { x: -16, y: this.groundY + 2 },
      { x: this.width * 0.25, y: this.groundY - 1 },
      { x: this.width * 0.52, y: this.groundY + 2 },
      { x: this.width * 0.78, y: this.groundY },
      { x: this.width + 16, y: this.groundY + 2 },
      { x: this.width + 16, y: this.height + 24 },
      { x: -16, y: this.height + 24 },
    ];
    drawWashShape(ctx, groundPts, {
      color: '#C7B69B',
      deepColor: PALETTE.umberMound,
      alpha: 0.30,
      wobble: 1.6,
      step: 22,
      seed: 404,
      edgeBleed: false,
    });

    // Crisp hand-drawn soot horizon line (serene at rest)
    const linePts = [
      { x: -10, y: this.groundY },
      { x: this.width * 0.25, y: this.groundY - 0.8 },
      { x: this.width * 0.5, y: this.groundY + 0.7 },
      { x: this.width * 0.75, y: this.groundY - 0.5 },
      { x: this.width + 10, y: this.groundY },
    ];
    drawInkPath(ctx, linePts, {
      color: PALETTE.inkSoft,
      lineWidth: 1.35,
      alpha: 0.72,
      wobble: 0.75,
      step: 16,
      seed: 405,
    });
  }

  #drawPlatform(ctx, p, time) {
    const hw = p.width * 0.5;
    const py = p.y + p.bounce;
    const boilFrame = p.boilTimer > 0 ? Math.floor(time * 8) % 3 : 0;

    if (p.kind === 'mound') {
      // Raw-umber inverted/floating stepping mound (like the sheep & kangaroo perches in Panels 1 & 2)
      const pts = [
        { x: p.x - hw, y: py + 4 },
        { x: p.x - hw * 0.45, y: py - 2 },
        { x: p.x, y: py - 3 },
        { x: p.x + hw * 0.45, y: py - 2 },
        { x: p.x + hw, y: py + 4 },
        { x: p.x + hw * 0.55, y: py + 24 },
        { x: p.x, y: py + p.height },
        { x: p.x - hw * 0.55, y: py + 24 },
      ];
      drawWashShape(ctx, pts, {
        color: PALETTE.umberMound,
        deepColor: PALETTE.umberDark,
        alpha: 0.82,
        offsetX: 1.8,
        offsetY: 1.5,
        wobble: 1.6,
        seed: p.seed,
        boilFrame,
      });
      // Delicate hand-drawn soot top ridge so the walkable ledge reads unmistakably
      drawInkPath(ctx, [
        { x: p.x - hw + 3, y: py + 3 },
        { x: p.x - hw * 0.3, y: py - 1.5 },
        { x: p.x + hw * 0.3, y: py - 1.5 },
        { x: p.x + hw - 3, y: py + 3 },
      ], {
        color: PALETTE.ink,
        lineWidth: 1.25,
        alpha: 0.65,
        wobble: 0.8,
        seed: p.seed + 7,
        boilFrame,
      });
    } else {
      // Golden half-circle cradle bowl with soot-ink outline (contrast guardrail from Critic!)
      const pts = [
        { x: p.x - hw, y: py },
        { x: p.x + hw, y: py },
        { x: p.x + hw * 0.85, y: py + 20 },
        { x: p.x + hw * 0.45, y: py + 34 },
        { x: p.x, y: py + p.height },
        { x: p.x - hw * 0.45, y: py + 34 },
        { x: p.x - hw * 0.85, y: py + 20 },
      ];
      drawWashShape(ctx, pts, {
        color: PALETTE.goldDiamond,
        deepColor: PALETTE.tangerine,
        alpha: 0.78,
        offsetX: 2.0,
        offsetY: 1.8,
        wobble: 1.4,
        seed: p.seed,
        boilFrame,
      });
      drawInkPath(ctx, pts, {
        closed: true,
        color: PALETTE.ink,
        lineWidth: 1.25,
        alpha: 0.78,
        wobble: 0.85,
        seed: p.seed + 13,
        boilFrame,
      });
    }
  }
}
