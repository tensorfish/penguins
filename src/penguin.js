// Playable Little Penguin character inspired directly by the top figure of the Australian glass mural:
// - Warm taupe-brown misregistered watercolor wash with live velocity lag
// - Solid cream belly, fine hand-hatched dark oval near-wing, cheerful far flipper
// - Brittle soot-ink outline (serene at rest, 8fps 3-frame line boil only during motion/stress)
// - Procedural non-slip waddle walk cycle, hop + wing-flap glide, belly-slide, chirp & idle blinks

import {
  PALETTE,
  drawInkPath,
  drawWashShape,
} from './ink.js';

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function rotatePt(pt, pivotX, pivotY, angle) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const dx = pt.x - pivotX;
  const dy = pt.y - pivotY;
  return {
    x: pivotX + dx * c - dy * s,
    y: pivotY + dx * s + dy * c,
  };
}

export class Penguin {
  constructor(x, y) {
    this.x = x;
    this.y = y; // ground contact Y (feet bottom)
    this.vx = 0;
    this.vy = 0;

    this.facing = 1;        // 1 = right, -1 = left
    this.visualScaleX = 1;  // smooth turn flip & squash-stretch
    this.scaleX = 1;
    this.scaleY = 1;
    this.scaleVelX = 0;
    this.scaleVelY = 0;

    this.grounded = true;
    this.activePlatform = null;
    this.coyoteTimer = 0;
    this.jumpBuffer = 0;
    this.dropThroughTimer = 0;

    // Animation state
    this.walkPhase = 0;
    this.lastStepHalf = 0;
    this.moveBlend = 0;     // 0 idle -> 1 full waddle
    this.flapPhase = 0;
    this.isGliding = false;
    this.isSliding = false;
    this.slideBlend = 0;

    // Idle micro-behaviors
    this.blinkTimer = 2.4;
    this.isBlinking = false;
    this.chirpTimer = 0;
    this.idleTimer = 0;
    this.headTilt = 0;
    this.targetHeadTilt = 0;

    // Misregistered watercolor wash spring lag (offset relative to ink contour)
    this.washLagX = -2.2;
    this.washLagY = 1.4;
    this.washVelX = 0;
    this.washVelY = 0;
    this.kineticTimer = 0;

    // Optional toggles for sandbox experimentation
    this.enableWashLag = true;
    this.enableLineBoil = true;

    // Pointer target for tap/click-to-walk
    this.targetX = null;
  }

  getBounds() {
    return {
      x: this.x - 28,
      y: this.y - 98,
      w: 56,
      h: 98,
    };
  }

  hitTest(wx, wy) {
    const b = this.getBounds();
    return wx >= b.x - 10 && wx <= b.x + b.w + 10 && wy >= b.y - 10 && wy <= b.y + b.h + 10;
  }

  triggerChirp(world, audio) {
    this.chirpTimer = 0.34;
    this.kineticTimer = Math.max(this.kineticTimer, 0.42);
    this.scaleY = 1.09;
    this.scaleX = 0.93;
    this.washVelY -= 42;
    if (audio) audio.chirp();
    if (world) {
      world.spawnBloom(
        this.x + this.facing * 36,
        this.y - 74,
        PALETTE.tangerine,
        36
      );
    }
  }

  requestJump() {
    this.jumpBuffer = 0.13;
  }

  update(dt, time, input, world, audio) {
    // 1. Resolve horizontal intent (keyboard overrides click-to-walk target)
    let moveDir = 0;
    if (input.left) moveDir -= 1;
    if (input.right) moveDir += 1;

    if (moveDir !== 0) {
      this.targetX = null;
    } else if (this.targetX !== null) {
      const dx = this.targetX - this.x;
      if (Math.abs(dx) > 14) {
        moveDir = Math.sign(dx);
      } else {
        this.targetX = null;
      }
    }

    const wantSlide = input.down && this.grounded && (Math.abs(this.vx) > 55 || moveDir !== 0);
    // Tap down while standing still on a floating platform to hop down through it
    if (input.downJustPressed && this.grounded && this.activePlatform && Math.abs(this.vx) < 70) {
      this.dropThroughTimer = 0.24;
      this.grounded = false;
      this.activePlatform = null;
      this.y += 4;
      this.vy = 60;
      this.kineticTimer = 0.25;
    }
    this.isSliding = wantSlide;
    this.slideBlend = lerp(this.slideBlend, this.isSliding ? 1 : 0, Math.min(1, dt * 13));

    if (moveDir !== 0 && !this.isSliding) {
      if (moveDir !== this.facing) {
        this.facing = moveDir;
        // Subtle tactile turn squash + wash inertia kick
        this.washVelX -= moveDir * 75;
      }
    }

    // 2. Horizontal acceleration & charming waddle cruise speed
    const maxSpeed = this.isSliding ? 295 : 195;
    const accel = this.grounded ? (this.isSliding ? 320 : 980) : 640;
    const friction = this.grounded ? (this.isSliding ? 185 : 1120) : 140;

    if (moveDir !== 0) {
      const targetVx = moveDir * maxSpeed;
      if (this.vx < targetVx) {
        this.vx = Math.min(targetVx, this.vx + accel * dt);
      } else if (this.vx > targetVx) {
        this.vx = Math.max(targetVx, this.vx - accel * dt);
      }
    } else {
      if (Math.abs(this.vx) <= friction * dt) {
        this.vx = 0;
      } else {
        this.vx -= Math.sign(this.vx) * friction * dt;
      }
    }

    // 3. Jump buffering, coyote time & wing-flap slow-fall glide
    if (this.grounded) {
      this.coyoteTimer = 0.11;
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    }
    if (this.jumpBuffer > 0) this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);
    if (this.dropThroughTimer > 0) this.dropThroughTimer = Math.max(0, this.dropThroughTimer - dt);

    if (this.jumpBuffer > 0 && this.coyoteTimer > 0) {
      this.vy = -495;
      this.grounded = false;
      this.activePlatform = null;
      this.coyoteTimer = 0;
      this.jumpBuffer = 0;
      this.isSliding = false;
      this.scaleX = 0.86;
      this.scaleY = 1.16;
      this.washVelY += 80;
      this.kineticTimer = 0.4;
      if (audio) audio.flap(true);
      if (world) world.spawnDust(this.x, this.y, this.vx, 5, PALETTE.umberMound);
    }

    // Wing-flap glide when holding Jump while descending
    this.isGliding = !this.grounded && input.jumpHeld && this.vy > 15;
    const gravity = this.isGliding ? 320 : 1240;
    const maxFall = this.isGliding ? 130 : 760;
    this.vy = Math.min(maxFall, this.vy + gravity * dt);

    if (!this.grounded) {
      const prevFlap = Math.floor(this.flapPhase / Math.PI);
      this.flapPhase += dt * (this.isGliding ? 26 : 15);
      const currFlap = Math.floor(this.flapPhase / Math.PI);
      if (this.isGliding && currFlap !== prevFlap && audio) {
        audio.flap(false);
      }
    } else {
      this.flapPhase = 0;
    }

    // 4. Integrate position & resolve collisions with ground + one-way floating perches
    const prevY = this.y;
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    // Gentle wall bounds so penguin never walks off the mural
    const margin = 38;
    if (this.x < margin) {
      this.x = margin;
      if (this.vx < 0) this.vx = 0;
      this.targetX = null;
    } else if (this.x > world.width - margin) {
      this.x = world.width - margin;
      if (this.vx > 0) this.vx = 0;
      this.targetX = null;
    }

    let landedNow = false;
    let landingImpact = 0;
    let landedPlatform = null;

    // Check one-way floating platforms (umber mounds & golden bowls)
    if (this.vy >= 0 && this.dropThroughTimer <= 0) {
      for (const p of world.platforms) {
        const halfW = p.width * 0.48;
        if (this.x >= p.x - halfW && this.x <= p.x + halfW) {
          if (prevY <= p.y + 8 && this.y >= p.y) {
            landingImpact = Math.abs(this.vy) / 480;
            this.y = p.y;
            this.vy = 0;
            if (!this.grounded) landedNow = true;
            this.grounded = true;
            this.activePlatform = p;
            landedPlatform = p;
            break;
          }
        }
      }
    }

    // Walked off edge of a platform?
    if (this.grounded && this.activePlatform) {
      const p = this.activePlatform;
      const halfW = p.width * 0.48;
      if (this.x < p.x - halfW || this.x > p.x + halfW || Math.abs(this.y - p.y) > 12) {
        this.grounded = false;
        this.activePlatform = null;
      }
    }

    // Main ground plane collision
    if (this.y >= world.groundY) {
      landingImpact = Math.abs(this.vy) / 480;
      this.y = world.groundY;
      this.vy = 0;
      if (!this.grounded) landedNow = true;
      this.grounded = true;
      this.activePlatform = null;
    }

    if (landedNow && landingImpact > 0.14) {
      const sq = Math.min(0.24, landingImpact * 0.22);
      this.scaleX = 1 + sq;
      this.scaleY = 1 - sq * 0.85;
      this.washVelY -= landingImpact * 95;
      this.kineticTimer = Math.max(this.kineticTimer, 0.34);
      if (audio) audio.land(landingImpact);
      if (world) {
        world.spawnDust(this.x, this.y, this.vx, 6, PALETTE.umberMound);
        if (landedPlatform) {
          world.nudgePlatform(landedPlatform, landingImpact);
          world.spawnBloom(this.x, this.y, PALETTE.ochre, 30);
        }
      }
    }

    // 5. Procedural non-slip waddle walk cycle
    const speedRatio = clamp(Math.abs(this.vx) / 185, 0, 1.2);
    const walkingNow = this.grounded && !this.isSliding && Math.abs(this.vx) > 8;
    this.moveBlend = lerp(this.moveBlend, walkingNow ? clamp(speedRatio, 0.25, 1) : 0, Math.min(1, dt * 12));

    if (walkingNow) {
      this.walkPhase += Math.abs(this.vx) * dt * 0.088;
      const halfStep = Math.floor(this.walkPhase / Math.PI);
      if (halfStep !== this.lastStepHalf) {
        this.lastStepHalf = halfStep;
        if (audio) audio.step(halfStep % 2 === 0 ? 0 : 1, speedRatio);
        if (world && speedRatio > 0.3) {
          world.spawnDust(this.x - this.facing * 4, this.y, -this.vx * 0.4, 2, PALETTE.umberMound);
        }
      }
    } else if (this.grounded) {
      // Gently settle walkPhase toward nearest neutral stance (0 or PI)
      const nearest = Math.round(this.walkPhase / Math.PI) * Math.PI;
      this.walkPhase = lerp(this.walkPhase, nearest, Math.min(1, dt * 8));
    }

    // Belly-slide sparks
    if (this.isSliding && Math.abs(this.vx) > 90 && Math.random() < dt * 14 && world) {
      world.spawnDust(this.x - this.facing * 18, this.y, -this.vx * 0.5, 1, PALETTE.ochre);
    }

    // Disturb swaying vertical ochre reeds as the penguin moves through them
    if (world) {
      world.disturbReeds(this.x, this.y - 48, this.vx, this.vy, audio);
    }

    // 6. Elastic squash/stretch & turn flip recovery
    const kScale = 220;
    const dScale = 16;
    this.scaleVelX += (-kScale * (this.scaleX - 1) - dScale * this.scaleVelX) * dt;
    this.scaleVelY += (-kScale * (this.scaleY - 1) - dScale * this.scaleVelY) * dt;
    this.scaleX += this.scaleVelX * dt;
    this.scaleY += this.scaleVelY * dt;
    this.visualScaleX = lerp(this.visualScaleX, this.facing, Math.min(1, dt * 18));

    // 7. Kinetic watercolor wash lag spring (authentic off-register shift under acceleration!)
    // Resting misregistration sits subtly at (-2.4, +1.5) like the real mural paint overhang.
    const restLagX = -2.4 * this.facing;
    const restLagY = 1.5;
    const targetLagX = this.enableWashLag
      ? restLagX + clamp(-this.vx * 0.022, -6.5, 6.5)
      : 0;
    const targetLagY = this.enableWashLag
      ? restLagY + clamp(-this.vy * 0.011, -5.5, 5.5)
      : 0;

    this.washVelX += (120 * (targetLagX - this.washLagX) - 13 * this.washVelX) * dt;
    this.washVelY += (120 * (targetLagY - this.washLagY) - 13 * this.washVelY) * dt;
    this.washLagX += this.washVelX * dt;
    this.washLagY += this.washVelY * dt;

    // 8. Kinetic line boil window (still at rest, 8fps boil ONLY during motion/stress)
    const isMoving = Math.abs(this.vx) > 12 || !this.grounded || this.isSliding || this.chirpTimer > 0;
    if (isMoving) {
      this.kineticTimer = Math.max(this.kineticTimer, 0.18);
      this.idleTimer = 0;
      this.targetHeadTilt = 0;
    } else {
      this.kineticTimer = Math.max(0, this.kineticTimer - dt);
      this.idleTimer += dt;
      // Occasional curious head tilt when standing still
      if (this.idleTimer > 2.2 && Math.sin(time * 0.7) > 0.75) {
        this.targetHeadTilt = 0.075;
      } else {
        this.targetHeadTilt = 0;
      }
    }
    this.headTilt = lerp(this.headTilt, this.targetHeadTilt, Math.min(1, dt * 6));

    // Blink & chirp timers
    if (this.chirpTimer > 0) this.chirpTimer = Math.max(0, this.chirpTimer - dt);
    this.blinkTimer -= dt;
    if (this.blinkTimer <= 0) {
      if (this.isBlinking) {
        this.isBlinking = false;
        this.blinkTimer = 2.4 + Math.random() * 3.2;
      } else {
        this.isBlinking = true;
        this.blinkTimer = 0.13;
      }
    }
  }

  draw(ctx, time) {
    const platBounce = this.activePlatform ? this.activePlatform.bounce : 0;
    const drawY = this.y + platBounce;

    // 8fps 3-frame line boil ONLY when kinetically active (per Critic rule!)
    const boilFrame = (this.enableLineBoil && this.kineticTimer > 0.01)
      ? Math.floor(time * 8) % 3
      : 0;

    // Waddle kinematics
    const sinW = Math.sin(this.walkPhase);
    const cosW = Math.cos(this.walkPhase);
    const waddleBob = -Math.abs(sinW) * 5.2 * this.moveBlend;
    const breath = (1 - this.moveBlend) * Math.sin(time * 2.2) * 1.1;
    const waddleRoll = sinW * 0.13 * this.moveBlend;
    const speedLean = clamp(this.vx * this.facing * 0.00055, -0.08, 0.13);
    const airTilt = !this.grounded ? clamp(this.vy * 0.00032, -0.18, 0.22) : 0;
    const slidePitch = this.slideBlend * 1.24;
    const totalPitch = (waddleRoll + speedLean + airTilt + this.headTilt) * (1 - this.slideBlend * 0.85) + slidePitch;

    // Shared body transform so feet & hips stay 100% attached in every pose (walk, jump, slide)
    const bodyOffsetX = -22 * this.slideBlend;
    const bodyOffsetY = (waddleBob + breath) * (1 - this.slideBlend) - 10 * this.slideBlend;
    const cosP = Math.cos(totalPitch);
    const sinP = Math.sin(totalPitch);
    const bodyToChar = (bx, by) => ({
      x: bodyOffsetX + bx * cosP - by * sinP,
      y: bodyOffsetY + bx * sinP + by * cosP,
    });

    // Soft contact shadow right under feet / sliding belly
    const groundDist = Math.max(0, (this.activePlatform ? this.activePlatform.y : drawY) - drawY);
    const shadowAlpha = clamp(0.22 - groundDist * 0.001, 0.06, 0.22);
    ctx.save();
    ctx.translate(this.x + this.facing * 6 * this.slideBlend, drawY + 2);
    ctx.scale(1.15 + this.slideBlend * 0.95, 0.32);
    ctx.fillStyle = PALETTE.umberDark;
    ctx.globalAlpha = shadowAlpha;
    ctx.beginPath();
    ctx.arc(0, 0, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(this.x, drawY);

    // Compute local wash lag in flipped character coordinates
    const flipSign = this.visualScaleX >= 0 ? 1 : -1;
    const flipMag = Math.max(0.18, Math.abs(this.visualScaleX));
    ctx.scale(flipSign * flipMag * this.scaleX, this.scaleY);

    const localLagX = this.washLagX * flipSign;
    const localLagY = this.washLagY;

    // --- 1. FEET (hips always computed from exact body transform so legs never detach!) ---
    const computeFoot = (phaseOffset, hipLocalX) => {
      const hip = bodyToChar(hipLocalX, -13);

      if (!this.grounded) {
        const dangle = Math.sin(this.flapPhase + phaseOffset) * 3.5;
        const airAnkle = bodyToChar(hipLocalX - 2 + dangle, 0);
        return {
          hipX: hip.x,
          hipY: hip.y,
          x: airAnkle.x,
          y: airAnkle.y + Math.abs(dangle) * 0.35,
          angle: totalPitch + 0.28,
        };
      }

      // Grounded walk foot pose
      const p = this.walkPhase + phaseOffset;
      const stride = 12.5 * this.moveBlend;
      const lift = Math.max(0, -Math.sin(p)) * 10.5 * this.moveBlend;
      const walkX = hipLocalX + Math.cos(p) * stride;
      const walkY = -lift;
      const walkAngle = Math.max(0, -Math.sin(p)) * -0.26 * this.moveBlend;

      if (this.slideBlend <= 0.001) {
        return { hipX: hip.x, hipY: hip.y, x: walkX, y: walkY, angle: walkAngle };
      }

      // Belly-slide trailing foot: extends smoothly straight out from rotated rump with gentle kick
      const flutter = Math.sin(time * 16 + phaseOffset) * 2.8 * clamp(Math.abs(this.vx) / 180, 0.2, 1);
      const slideAnkle = bodyToChar(hipLocalX - 3 + flutter * 0.5, 2.5 + flutter);
      const slideX = slideAnkle.x;
      const slideY = Math.min(-1.5, slideAnkle.y);
      const slideAngle = totalPitch + 0.32 + flutter * 0.04;

      return {
        hipX: hip.x,
        hipY: hip.y,
        x: lerp(walkX, slideX, this.slideBlend),
        y: lerp(walkY, slideY, this.slideBlend),
        angle: lerp(walkAngle, slideAngle, this.slideBlend),
      };
    };

    const farFoot = computeFoot(Math.PI, 6);
    const nearFoot = computeFoot(0, -5);

    this.#drawFoot(ctx, farFoot, boilFrame, 201, 0.78);

    // --- 2. BODY TRANSFORM (bob, breathing, waddle roll, belly-slide pivot) ---
    ctx.save();
    ctx.translate(bodyOffsetX, bodyOffsetY);
    ctx.rotate(totalPitch);

    // Wing angles (counter-phase during walk, lively flap in air, tucked on slide)
    const farWingAngle = !this.grounded
      ? -0.85 + Math.sin(this.flapPhase) * 0.78
      : this.isSliding
        ? -0.45
        : -0.05 + sinW * 0.28 * this.moveBlend + Math.sin(time * 2.2) * 0.04;

    const nearWingAngle = !this.grounded
      ? -0.95 + Math.sin(this.flapPhase + 0.35) * 0.85
      : this.isSliding
        ? 0.32
        : 0.06 - sinW * 0.24 * this.moveBlend + (this.chirpTimer > 0 ? -0.28 : 0);

    // --- 2a. FAR FLIPPER (cheerful paddle sticking out from front chest, just like mural!) ---
    const farWingPivot = { x: 16, y: -56 };
    const farWingBase = [
      { x: 13, y: -61 },
      { x: 24, y: -56 },
      { x: 35, y: -47 },
      { x: 38, y: -41 },
      { x: 33, y: -38 },
      { x: 23, y: -42 },
      { x: 13, y: -49 },
    ].map((pt) => rotatePt(pt, farWingPivot.x, farWingPivot.y, farWingAngle));

    drawWashShape(ctx, farWingBase, {
      color: PALETTE.penguinTaupeDeep,
      deepColor: PALETTE.penguinWing,
      alpha: 0.82,
      offsetX: localLagX * 0.9,
      offsetY: localLagY * 0.9,
      wobble: 1.0,
      seed: 31,
      boilFrame,
    });
    drawInkPath(ctx, farWingBase, {
      closed: true,
      lineWidth: 1.35,
      wobble: 0.65,
      seed: 32,
      boilFrame,
    });

    // --- 2b. BODY SILHOUETTE (exact rounded teardrop penguin from mural) ---
    const bodyPts = [
      { x: 3, y: -93 },   // crown top
      { x: 14, y: -90 },  // upper forehead
      { x: 21, y: -81 },  // eye brow
      { x: 22, y: -71 },  // under beak
      { x: 24, y: -56 },  // upper chest
      { x: 23, y: -37 },  // plump belly
      { x: 18, y: -21 },  // lower belly
      { x: 9, y: -12 },   // front underside
      { x: -7, y: -11 },  // back underside
      { x: -23, y: -15 }, // cute rump notch
      { x: -29, y: -27 }, // lower back
      { x: -26, y: -49 }, // mid back
      { x: -19, y: -71 }, // nape
      { x: -10, y: -88 }, // rear crown
    ];

    // Opaque warm cotton-paper belly base so vertical reeds don't slice through the white chest
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(bodyPts[0].x, bodyPts[0].y);
    for (let i = 0; i < bodyPts.length; i++) {
      const curr = bodyPts[i];
      const next = bodyPts[(i + 1) % bodyPts.length];
      ctx.quadraticCurveTo(curr.x, curr.y, (curr.x + next.x) * 0.5, (curr.y + next.y) * 0.5);
    }
    ctx.closePath();
    ctx.fillStyle = PALETTE.penguinBelly;
    ctx.fill();
    ctx.restore();

    // --- 2c. MISREGISTERED TAUPE-BROWN GOUACHE BACK & HEAD WASH ---
    // Notice in the reference photo: covers entire head & back, curves around the white belly,
    // and gently overhangs the lower-left rear contour!
    const taupeWashPts = [
      { x: 4, y: -94 },
      { x: 16, y: -90 },
      { x: 22, y: -80 },
      { x: 21, y: -69 },
      { x: 12, y: -62 },  // cheek tuck exposing white chest
      { x: 3, y: -53 },
      { x: -2, y: -37 },
      { x: -5, y: -22 },
      { x: -12, y: -14 },
      { x: -26, y: -15 },
      { x: -33, y: -26 }, // authentic watercolor overhang past rear ink line
      { x: -30, y: -50 },
      { x: -21, y: -72 },
      { x: -11, y: -89 },
    ];

    drawWashShape(ctx, taupeWashPts, {
      color: PALETTE.penguinTaupe,
      deepColor: PALETTE.penguinTaupeDeep,
      alpha: 0.78,
      offsetX: localLagX,
      offsetY: localLagY,
      wobble: 1.5,
      seed: 11,
      boilFrame,
    });

    // Subtle deeper umber shading on the crown & back hip (hand-brushed pigment density)
    const crownShadePts = [
      { x: 1, y: -92 },
      { x: 13, y: -87 },
      { x: 14, y: -74 },
      { x: -4, y: -70 },
      { x: -18, y: -72 },
      { x: -10, y: -87 },
    ];
    drawWashShape(ctx, crownShadePts, {
      color: PALETTE.penguinTaupeDeep,
      alpha: 0.25,
      offsetX: localLagX * 1.1,
      offsetY: localLagY * 1.1,
      wobble: 1.2,
      seed: 19,
      boilFrame,
      edgeBleed: false,
    });

    // --- 2d. BODY SOOT-INK KEYLINE ---
    drawInkPath(ctx, bodyPts, {
      closed: true,
      color: PALETTE.ink,
      lineWidth: 1.5,
      alpha: 0.94,
      wobble: 0.85,
      seed: 14,
      boilFrame,
      doublePass: true,
    });

    // --- 2e. NEAR FLIPPER (iconic dark charcoal oval with parallel pencil/ink hatching!) ---
    const nearWingPivot = { x: -3, y: -62 };
    const nearWingBase = [
      { x: -1, y: -67 },
      { x: 4, y: -59 },
      { x: 2, y: -44 },
      { x: -4, y: -30 },
      { x: -12, y: -23 },
      { x: -18, y: -27 },
      { x: -18, y: -42 },
      { x: -12, y: -58 },
    ].map((pt) => rotatePt(pt, nearWingPivot.x, nearWingPivot.y, nearWingAngle));

    drawWashShape(ctx, nearWingBase, {
      color: PALETTE.penguinWing,
      deepColor: '#3A2E2A',
      alpha: 0.84,
      offsetX: localLagX * 0.75,
      offsetY: localLagY * 0.75,
      wobble: 1.1,
      seed: 41,
      boilFrame,
    });

    // Fine parallel ink hatching strokes running along the dark wing (signature mural detail!)
    const hatchCount = 9;
    for (let h = 0; h < hatchCount; h++) {
      const frac = (h + 0.5) / hatchCount;
      const xOffset = lerp(-14, 1.5, frac);
      const topY = lerp(-56, -63, Math.sin(frac * Math.PI));
      const botY = lerp(-28, -26, Math.sin(frac * Math.PI));
      const p0 = rotatePt({ x: xOffset + 4.5, y: topY }, nearWingPivot.x, nearWingPivot.y, nearWingAngle);
      const p1 = rotatePt({ x: xOffset - 2.5, y: botY }, nearWingPivot.x, nearWingPivot.y, nearWingAngle);
      drawInkPath(ctx, [p0, p1], {
        color: PALETTE.ink,
        lineWidth: 0.85,
        alpha: 0.78,
        wobble: 0.55,
        step: 8,
        seed: 50 + h * 7,
        boilFrame,
      });
    }

    drawInkPath(ctx, nearWingBase, {
      closed: true,
      color: PALETTE.ink,
      lineWidth: 1.35,
      alpha: 0.92,
      wobble: 0.75,
      seed: 42,
      boilFrame,
    });

    // --- 2f. POINTED TRIANGULAR SOOT BEAK (opens cleanly on chirp!) ---
    const beakOpen = this.chirpTimer > 0
      ? Math.sin((this.chirpTimer / 0.34) * Math.PI) * 0.34
      : 0;

    const upperBeak = [
      { x: 20, y: -78 },
      { x: 35, y: -71 },
      { x: 21, y: -71 },
    ].map((pt) => rotatePt(pt, 21, -72, -beakOpen));

    const lowerBeak = [
      { x: 21, y: -71 },
      { x: 33, y: -70 },
      { x: 20, y: -66 },
    ].map((pt) => rotatePt(pt, 21, -70, beakOpen * 0.85));

    ctx.save();
    ctx.fillStyle = PALETTE.ink;
    ctx.globalAlpha = 0.95;
    for (const tri of [upperBeak, lowerBeak]) {
      ctx.beginPath();
      ctx.moveTo(tri[0].x, tri[0].y);
      ctx.lineTo(tri[1].x, tri[1].y);
      ctx.lineTo(tri[2].x, tri[2].y);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // --- 2g. PINPRICK EYE (blinks into serene curved lash line!) ---
    const eyeX = 14.5;
    const eyeY = -75.5;
    if (this.isBlinking) {
      drawInkPath(ctx, [
        { x: eyeX - 3.2, y: eyeY },
        { x: eyeX, y: eyeY + 1.4 },
        { x: eyeX + 3.2, y: eyeY - 0.3 },
      ], {
        color: PALETTE.ink,
        lineWidth: 1.35,
        wobble: 0.3,
        seed: 77,
        boilFrame,
      });
    } else {
      // Subtle pale eye ring + crisp solid soot dot
      ctx.save();
      ctx.fillStyle = PALETTE.penguinBelly;
      ctx.globalAlpha = 0.45;
      ctx.beginPath();
      ctx.arc(eyeX, eyeY, 4.1, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = PALETTE.ink;
      ctx.globalAlpha = 0.96;
      ctx.beginPath();
      ctx.arc(eyeX + 0.3, eyeY, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore(); // end body pitch/bob transform

    // --- 3. NEAR FOOT (drawn in front for crisp foreground depth) ---
    this.#drawFoot(ctx, nearFoot, boilFrame, 211, 0.95);

    ctx.restore();
  }

  #drawFoot(ctx, f, boilFrame, seed, alpha) {
    // Dainty soot stick leg from hip to ankle
    drawInkPath(ctx, [
      { x: f.hipX, y: f.hipY },
      { x: (f.hipX + f.x) * 0.5 - 1, y: (f.hipY + f.y) * 0.5 },
      { x: f.x, y: f.y - 2 },
    ], {
      color: PALETTE.ink,
      lineWidth: 1.55,
      alpha,
      wobble: 0.45,
      seed,
      boilFrame,
    });

    // Three delicate little penguin toes fanning forward from ankle
    const toes = [
      { x: f.x + 9, y: f.y - 1.5 },
      { x: f.x + 7.5, y: f.y + 1.2 },
      { x: f.x - 4.5, y: f.y - 0.5 },
    ].map((pt) => rotatePt(pt, f.x, f.y - 1.5, f.angle));

    for (let i = 0; i < toes.length; i++) {
      drawInkPath(ctx, [
        { x: f.x, y: f.y - 1.5 },
        toes[i],
      ], {
        color: PALETTE.ink,
        lineWidth: 1.35,
        alpha,
        wobble: 0.35,
        seed: seed + 10 + i * 3,
        boilFrame,
      });
    }
  }
}
