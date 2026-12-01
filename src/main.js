import { createPaperPattern, PALETTE, drawInkPath } from './ink.js';
import { MuralAudio } from './audio.js';
import { MuralWorld } from './world.js';
import { Penguin } from './penguin.js';

const canvas = document.getElementById('stage');
const ctx = canvas.getContext('2d');

const audio = new MuralAudio();
let width = window.innerWidth;
let height = window.innerHeight;
let dpr = Math.min(window.devicePixelRatio || 1, 2);
let paperPattern = null;

function resizeCanvas() {
  width = window.innerWidth;
  height = window.innerHeight;
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (!paperPattern) paperPattern = createPaperPattern(ctx);
}

resizeCanvas();

const world = new MuralWorld(width, height);
const penguin = new Penguin(Math.round(width * 0.28), world.groundY);

// Sandbox interaction tool: 'walk' | 'mound' | 'bowl'
let activeTool = 'walk';
let hoverPos = null;

const input = {
  left: false,
  right: false,
  down: false,
  downJustPressed: false,
  jumpHeld: false,
};

let pointerWalkActive = false;
let pointerDownPos = null;

// --- Keyboard Controls ---
window.addEventListener('keydown', (e) => {
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
  audio.unlock();

  switch (e.code) {
    case 'ArrowLeft':
    case 'KeyA':
      input.left = true;
      break;
    case 'ArrowRight':
    case 'KeyD':
      input.right = true;
      break;
    case 'ArrowDown':
    case 'KeyS':
      if (!input.down) input.downJustPressed = true;
      input.down = true;
      break;
    case 'Space':
    case 'ArrowUp':
    case 'KeyW':
      e.preventDefault();
      if (!input.jumpHeld) penguin.requestJump();
      input.jumpHeld = true;
      break;
    case 'KeyE':
    case 'KeyC':
      penguin.triggerChirp(world, audio);
      break;
    case 'Digit1':
      setTool('walk');
      break;
    case 'Digit2':
      setTool('mound');
      break;
    case 'Digit3':
      setTool('bowl');
      break;
    default:
      break;
  }
});

window.addEventListener('keyup', (e) => {
  switch (e.code) {
    case 'ArrowLeft':
    case 'KeyA':
      input.left = false;
      break;
    case 'ArrowRight':
    case 'KeyD':
      input.right = false;
      break;
    case 'ArrowDown':
    case 'KeyS':
      input.down = false;
      break;
    case 'Space':
    case 'ArrowUp':
    case 'KeyW':
      input.jumpHeld = false;
      break;
    default:
      break;
  }
});

// --- Pointer / Touch Controls ---
function getCanvasPoint(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: e.clientX - rect.left,
    y: e.clientY - rect.top,
  };
}

canvas.addEventListener('pointerdown', (e) => {
  audio.unlock();
  const pt = getCanvasPoint(e);
  hoverPos = pt;
  pointerDownPos = pt;

  if (activeTool === 'mound' || activeTool === 'bowl') {
    world.addPlatform(activeTool, pt.x, pt.y);
    audio.placeObject();
    return;
  }

  // Clicking directly on the penguin makes it chirp!
  if (penguin.hitTest(pt.x, pt.y)) {
    penguin.triggerChirp(world, audio);
    return;
  }

  // Otherwise, walk toward tap/drag X — and hop if clicking clearly above penguin!
  pointerWalkActive = true;
  penguin.targetX = pt.x;
  if (pt.y < penguin.y - 115) {
    penguin.requestJump();
    input.jumpHeld = true;
  }
  canvas.setPointerCapture(e.pointerId);
});

canvas.addEventListener('pointermove', (e) => {
  const pt = getCanvasPoint(e);
  hoverPos = pt;
  if (pointerWalkActive && activeTool === 'walk') {
    penguin.targetX = pt.x;
    if (pointerDownPos && pointerDownPos.y - pt.y > 48 && penguin.grounded) {
      penguin.requestJump();
      input.jumpHeld = true;
    }
  }
});

function releasePointer(e) {
  if (pointerWalkActive) {
    pointerWalkActive = false;
    input.jumpHeld = false;
    try {
      canvas.releasePointerCapture(e.pointerId);
    } catch (_) {
      // ignore
    }
  }
  pointerDownPos = null;
}

canvas.addEventListener('pointerup', releasePointer);
canvas.addEventListener('pointercancel', releasePointer);
canvas.addEventListener('pointerleave', () => {
  hoverPos = null;
});

window.addEventListener('resize', () => {
  resizeCanvas();
  world.rebuildLayout(width, height, false);
  penguin.y = Math.min(penguin.y, world.groundY);
  penguin.x = Math.max(40, Math.min(width - 40, penguin.x));
});

// --- Quiet Soot-Ink Margin Controls ---
const toolButtons = document.querySelectorAll('[data-tool]');
function setTool(tool) {
  activeTool = tool;
  toolButtons.forEach((btn) => {
    const isActive = btn.dataset.tool === tool;
    btn.classList.toggle('is-active', isActive);
    btn.setAttribute('aria-pressed', String(isActive));
  });
  canvas.style.cursor = tool === 'walk' ? 'pointer' : 'crosshair';
}

toolButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    audio.unlock();
    setTool(btn.dataset.tool);
  });
});

document.getElementById('btn-chirp')?.addEventListener('click', () => {
  audio.unlock();
  penguin.triggerChirp(world, audio);
});

const soundBtn = document.getElementById('btn-sound');
soundBtn?.addEventListener('click', () => {
  const next = !audio.enabled;
  audio.setEnabled(next);
  soundBtn.textContent = next ? 'SOUND ON' : 'MUTED';
  soundBtn.classList.toggle('is-active', next);
});

const lagBtn = document.getElementById('btn-lag');
lagBtn?.addEventListener('click', () => {
  penguin.enableWashLag = !penguin.enableWashLag;
  lagBtn.textContent = penguin.enableWashLag ? 'WASH LAG' : 'WASH LOCKED';
  lagBtn.classList.toggle('is-active', penguin.enableWashLag);
});

document.getElementById('btn-reset')?.addEventListener('click', () => {
  audio.unlock();
  world.rebuildLayout(width, height, true);
  penguin.x = Math.round(width * 0.28);
  penguin.y = world.groundY;
  penguin.vx = 0;
  penguin.vy = 0;
  penguin.targetX = null;
  penguin.grounded = true;
  penguin.activePlatform = null;
  penguin.triggerChirp(world, audio);
});

// Subtle placement ghost preview when in Mound or Bowl tool
function drawToolPreview(ctx) {
  if (!hoverPos || activeTool === 'walk') return;
  const x = hoverPos.x;
  const y = Math.max(110, Math.min(world.groundY - 46, hoverPos.y));
  const hw = activeTool === 'mound' ? 54 : 48;
  ctx.save();
  ctx.globalAlpha = 0.55;
  if (activeTool === 'mound') {
    drawInkPath(ctx, [
      { x: x - hw, y: y + 4 },
      { x, y: y - 3 },
      { x: x + hw, y: y + 4 },
      { x, y: y + 40 },
    ], { closed: true, color: PALETTE.umberMound, lineWidth: 1.25, wobble: 0.7, seed: 88 });
  } else {
    drawInkPath(ctx, [
      { x: x - hw, y },
      { x: x + hw, y },
      { x: x + hw * 0.6, y: y + 30 },
      { x, y: y + 38 },
      { x: x - hw * 0.6, y: y + 30 },
    ], { closed: true, color: PALETTE.ink, lineWidth: 1.2, wobble: 0.7, seed: 89 });
  }
  ctx.restore();
}

// Gentle tap target marker on ground/air when click-walking
function drawWalkTarget(ctx) {
  if (penguin.targetX === null || activeTool !== 'walk') return;
  const tx = penguin.targetX;
  const ty = world.groundY;
  ctx.save();
  ctx.strokeStyle = PALETTE.tangerine;
  ctx.lineWidth = 1.25;
  ctx.globalAlpha = 0.55;
  ctx.beginPath();
  ctx.arc(tx, ty - 2, 5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

// --- Fixed-Timestep Main Loop ---
let lastTs = performance.now();
let elapsed = 0;

function frame(now) {
  const rawDt = Math.min(0.05, (now - lastTs) / 1000);
  lastTs = now;
  elapsed += rawDt;

  world.update(rawDt, elapsed);
  penguin.update(rawDt, elapsed, input, world, audio);
  input.downJustPressed = false;

  ctx.clearRect(0, 0, width, height);
  world.drawBackground(ctx, paperPattern, elapsed);
  drawWalkTarget(ctx);
  drawToolPreview(ctx);
  penguin.draw(ctx, elapsed);
  world.drawForegroundDust(ctx);

  requestAnimationFrame(frame);
}

// Expose minimal handle for future sandbox modules & inspection
window.__PENGUIN_SANDBOX__ = {
  penguin,
  world,
  setTool,
  triggerChirp: () => penguin.triggerChirp(world, audio),
};

requestAnimationFrame(frame);
