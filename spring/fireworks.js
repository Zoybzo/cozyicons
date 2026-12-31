/* ============================================================================
   烟火与金箔 · Fireworks & Drifting Gold Leaf
   v2 “檐下春声 · 留白器物学”
   - Night / overlay: jewel-tone long-exposure shells on a transparent canvas
     (destination-out trail decay, additive bloom, jewel-only palette).
   - warm-window / rice-paper: no dark smoke ever. Ambient drifting gold-leaf
     flakes & incense motes; clicks release a gentle gold-leaf fountain.
   ========================================================================== */
(function () {
  'use strict';

  const SF = (window.SF = window.SF || {});

  const TYPES = ['willow', 'peony', 'chrysanthemum', 'double-ring', 'blessing'];
  const TYPE_NAMES = {
    willow: '垂柳',
    peony: '牡丹',
    chrysanthemum: '金菊',
    'double-ring': '双环',
    blessing: '福字',
  };

  /* Jewel palette only — never muddy greys. */
  const JEWEL = {
    champagne: '#F5DDA0',
    amber: '#E89D4A',
    crimson: '#D94B38',
    ivory: '#FBF2DF',
    jade: '#6BA892',
  };
  const LEAF_COLORS = ['#C9A45A', '#B88A3B', '#D8B56C', '#C9A45A', '#B88A3B', '#B84232'];

  const TWO_PI = Math.PI * 2;

  let canvas = null;
  let ctx = null;
  let W = 0;
  let H = 0;
  let dpr = 1;
  let mode = 'night';      // 'night' | 'paper'
  let overlay = false;
  let pendingKind = null;
  let reduced = false;
  let paused = false;
  let running = false;
  let raf = 0;
  let lastT = 0;
  let time = 0;
  let opts = {};
  let initialized = false;

  let rockets = [];
  let particles = [];
  let glyphs = [];
  let flashes = [];
  let embers = [];

  let leaves = [];
  let motes = [];
  let leafBursts = [];

  let autoOn = false;
  let autoTimer = 0;
  let finale = null;
  let finaleActive = false;
  let autoWasOn = false;

  /* ------------------------------ helpers ------------------------------- */

  function clamp(v, a, b) {
    return Math.max(a, Math.min(b, v));
  }

  function rand(a, b) {
    return a + Math.random() * (b - a);
  }

  function pick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function nowMs() {
    return window.performance && performance.now ? performance.now() : Date.now();
  }

  function hexToRgba(hex, a) {
    const h = hex.replace('#', '');
    const r = parseInt(h.slice(0, 2), 16);
    const g = parseInt(h.slice(2, 4), 16);
    const b = parseInt(h.slice(4, 6), 16);
    return 'rgba(' + r + ',' + g + ',' + b + ',' + Math.max(0, Math.min(1, a)).toFixed(3) + ')';
  }

  function isOverlayDoc() {
    try {
      return (
        document.documentElement.classList.contains('mode-overlay') ||
        document.body.classList.contains('mode-overlay') ||
        new URLSearchParams(window.location.search).get('mode') === 'overlay'
      );
    } catch (err) {
      return false;
    }
  }

  /* ----------------------------- ambient sets --------------------------- */

  function makeEmber(randomY) {
    return {
      x: Math.random() * (W || 1),
      y: randomY ? Math.random() * (H || 1) : H + 12,
      vx: rand(-6, 6),
      vy: rand(-22, -7),
      r: rand(0.7, 1.7),
      phase: Math.random() * TWO_PI,
      speed: rand(0.8, 2.1),
      base: rand(0.16, 0.46),
      hue: Math.random() < 0.7 ? JEWEL.champagne : JEWEL.amber,
    };
  }

  function makeLeaf(randomY) {
    const isPetal = Math.random() < 0.2;
    return {
      x: Math.random() * (W || 1),
      y: randomY ? Math.random() * (H || 1) : -24 - Math.random() * 60,
      vx: rand(6, 20),
      vy: rand(5, 16),
      rot: Math.random() * TWO_PI,
      vr: rand(-0.45, 0.45),
      size: rand(3.2, 7.6),
      color: isPetal ? '#B84232' : pick(LEAF_COLORS),
      alpha: rand(0.24, 0.56),
      sway: Math.random() * TWO_PI,
      swaySpeed: rand(0.4, 1.0),
      swayAmp: rand(5, 16),
      shape: isPetal ? 'petal' : 'flake',
    };
  }

  function makeMote() {
    return {
      x: Math.random() * (W || 1),
      y: Math.random() * (H || 1),
      vx: rand(-4, 7),
      vy: rand(-8, -1),
      r: rand(0.6, 1.5),
      phase: Math.random() * TWO_PI,
      speed: rand(0.6, 1.8),
      base: rand(0.16, 0.38),
    };
  }

  function regenerateAmbient() {
    const area = Math.max(1, W * H);
    const emberCount = clamp(Math.round(area / 78000), 9, 18);
    embers = [];
    for (let i = 0; i < emberCount; i++) embers.push(makeEmber(true));

    const leafCount = clamp(Math.round(area / 35000), 20, 40);
    leaves = [];
    for (let i = 0; i < leafCount; i++) leaves.push(makeLeaf(true));
    const moteCount = clamp(Math.round(area / 68000), 12, 24);
    motes = [];
    for (let i = 0; i < moteCount; i++) motes.push(makeMote());
  }

  /* ---------------------------- night particles ------------------------- */

  function pushParticle(p) {
    if (particles.length > 2100) particles.splice(0, particles.length - 2100 + 1);
    particles.push(p);
  }

  function makeShellParticle(x, y, ang, speed, power, cfg) {
    const stretch = cfg.ellipseY || 1;
    const vx = Math.cos(ang) * speed * (cfg.ellipseX || 1);
    const vy = Math.sin(ang) * speed * stretch;
    return {
      x: x,
      y: y,
      px: x,
      py: y,
      vx: vx,
      vy: vy,
      gravity: cfg.gravity,
      drag: cfg.drag,
      life: cfg.life,
      maxLife: cfg.life,
      size: cfg.size,
      color: cfg.color,
      core: cfg.core || '#FFF7E2',
      alpha: cfg.alpha == null ? 0.92 : cfg.alpha,
      seed: Math.random() * 10,
      flicker: cfg.flicker || 0,
    };
  }

  function explode(x, y, type, power) {
    if (!ctx) return;
    power = clamp(Number(power) || 1, 0.55, 1.8);
    if (!TYPES.includes(type)) type = 'peony';

    flashes.push({
      x: x,
      y: y,
      r: (58 + power * 58),
      life: 0.36,
      maxLife: 0.36,
      color: type === 'blessing' ? '#F5DDA0' : '#FBF2DF',
    });

    if (type === 'willow') {
      const n = Math.round(78 * (0.92 + power * 0.12));
      const cols = [JEWEL.champagne, JEWEL.champagne, JEWEL.amber, JEWEL.ivory];
      for (let i = 0; i < n; i++) {
        const ang = (i / n) * TWO_PI + rand(-0.1, 0.1);
        const sp = rand(175, 365) * (0.82 + power * 0.28);
        pushParticle(makeShellParticle(x, y, ang, sp, power, {
          gravity: rand(88, 128),
          drag: 1.22,
          life: rand(2.35, 3.3),
          size: rand(1.15, 2.0),
          color: pick(cols),
          core: JEWEL.ivory,
          alpha: 0.9,
          flicker: 0.15,
          ellipseX: 0.88,
          ellipseY: 0.96,
        }));
      }
    } else if (type === 'peony') {
      const n = Math.round(86 * (0.9 + power * 0.16));
      const cols = [JEWEL.amber, JEWEL.ivory, JEWEL.champagne, JEWEL.crimson, JEWEL.amber];
      for (let i = 0; i < n; i++) {
        const ang = (i / n) * TWO_PI + rand(-0.08, 0.08);
        const sp = rand(230, 465) * (0.8 + power * 0.25);
        pushParticle(makeShellParticle(x, y, ang, sp, power, {
          gravity: rand(72, 104),
          drag: 1.02,
          life: rand(1.3, 1.95),
          size: rand(1.3, 2.15),
          color: pick(cols),
          core: '#FFF8E8',
          alpha: 0.95,
          ellipseX: 1,
          ellipseY: 1,
        }));
      }
    } else if (type === 'chrysanthemum') {
      const n = Math.round(106 * (0.9 + power * 0.14));
      const cols = [JEWEL.champagne, JEWEL.amber, JEWEL.crimson, JEWEL.ivory, JEWEL.amber];
      for (let i = 0; i < n; i++) {
        const ring = i % 2;
        const ang = (i / n) * TWO_PI + rand(-0.06, 0.06);
        const sp = (ring ? rand(290, 425) : rand(195, 290)) * (0.82 + power * 0.24);
        pushParticle(makeShellParticle(x, y, ang, sp, power, {
          gravity: rand(54, 80),
          drag: 1.04,
          life: rand(1.7, 2.4),
          size: rand(1.15, 1.85),
          color: ring ? pick([JEWEL.champagne, JEWEL.ivory]) : pick([JEWEL.amber, JEWEL.crimson]),
          core: '#FFF7E2',
          alpha: 0.93,
          ellipseX: 1,
          ellipseY: 1,
        }));
      }
    } else if (type === 'double-ring') {
      /* outer champagne / crimson ring */
      const nOut = 48;
      for (let i = 0; i < nOut; i++) {
        const ang = (i / nOut) * TWO_PI + 0.12;
        const sp = rand(300, 348) * (0.82 + power * 0.22);
        pushParticle(makeShellParticle(x, y, ang, sp, power, {
          gravity: rand(64, 88),
          drag: 1.06,
          life: rand(1.75, 2.2),
          size: rand(1.4, 2.05),
          color: i % 5 === 0 ? JEWEL.crimson : JEWEL.champagne,
          core: '#FFF8E8',
          alpha: 0.95,
        }));
      }
      /* inner jade / ivory ring, slightly rotated & slower */
      const nIn = 32;
      for (let i = 0; i < nIn; i++) {
        const ang = (i / nIn) * TWO_PI - 0.18;
        const sp = rand(132, 168) * (0.85 + power * 0.2);
        pushParticle(makeShellParticle(x, y, ang, sp, power, {
          gravity: rand(58, 82),
          drag: 1.1,
          life: rand(1.7, 2.15),
          size: rand(1.25, 1.85),
          color: i % 4 === 0 ? JEWEL.ivory : JEWEL.jade,
          core: '#F6FFF6',
          alpha: 0.92,
        }));
      }
    } else {
      /* blessing: golden outer ring + ivory centre + glowing 福 */
      const nOut = 52;
      for (let i = 0; i < nOut; i++) {
        const ang = (i / nOut) * TWO_PI;
        const sp = rand(225, 292) * (0.85 + power * 0.22);
        pushParticle(makeShellParticle(x, y, ang, sp, power, {
          gravity: rand(66, 92),
          drag: 1.08,
          life: rand(1.75, 2.25),
          size: rand(1.35, 2.05),
          color: i % 4 === 0 ? JEWEL.amber : JEWEL.champagne,
          core: '#FFF8E8',
          alpha: 0.95,
        }));
      }
      const nIn = 30;
      for (let i = 0; i < nIn; i++) {
        const ang = (i / nIn) * TWO_PI + 0.2;
        const sp = rand(110, 165) * (0.85 + power * 0.18);
        pushParticle(makeShellParticle(x, y, ang, sp, power, {
          gravity: rand(52, 78),
          drag: 1.12,
          life: rand(1.5, 2.0),
          size: rand(1.2, 1.75),
          color: pick([JEWEL.ivory, JEWEL.champagne, JEWEL.amber]),
          core: '#FFFDF2',
          alpha: 0.9,
        }));
      }
      glyphs.push({
        x: x,
        y: y,
        vy: -10,
        life: 2.45,
        maxLife: 2.45,
        size: clamp(52 * power, 42, 96),
        text: '福',
      });
    }

    if (opts.onBurst) {
      try { opts.onBurst({ x: x, y: y, top: y < H * 0.62, power: power, type: type }); } catch (err) { /* ok */ }
    }
    if (SF.audio && typeof SF.audio.boom === 'function') {
      SF.audio.boom(power, type);
      if ((type === 'willow' || type === 'chrysanthemum') && typeof SF.audio.crackle === 'function') {
        SF.audio.crackle(power);
      }
    }
  }

  function launchAt(x, y, type, power) {
    if (!initialized || reduced) return;
    if (!TYPES.includes(type)) type = pickType();
    power = clamp(Number(power) || 1, 0.6, 1.6);
    x = clamp(Number(x) || W / 2, 16, W - 16);
    y = clamp(Number(y) || H * 0.3, 12, H - 12);
    if (mode === 'paper') {
      paperBurst(x, y, type, power);
      return;
    }
    if (rockets.length >= 10) {
      const old = rockets.shift();
      if (old) explode(old.x, old.y, old.type, old.power * 0.85);
    }
    const targetY = clamp(y, 64, H * 0.72);
    const startY = H + 10;
    const rise = Math.max(80, startY - targetY);
    const tApex = clamp(0.56 + (rise / Math.max(1, H)) * 0.62, 0.5, 1.15);
    const startX = clamp(x + rand(-1, 1) * Math.min(110, W * 0.08), 10, W - 10);
    const g = (2 * rise) / (tApex * tApex);
    const vx = (x - startX) / tApex;
    rockets.push({
      x: startX,
      y: startY,
      px: startX,
      py: startY + 6,
      vx: vx,
      vy: -g * tApex,
      g: g,
      t: 0,
      tApex: tApex,
      type: type,
      power: power,
      sparkAcc: 0,
    });
    ensureRunning();
  }

  function launchCenter(type, power) {
    if (!TYPES.includes(type)) type = pickType();
    power = Number(power) || 1;
    if (mode === 'paper') {
      paperBurst(W * rand(0.42, 0.58), H * rand(0.42, 0.56), type, clamp(power, 0.7, 1.5));
      return;
    }
    launchAt(W * rand(0.43, 0.57), H * rand(0.16, 0.28), type, power);
  }

  function randomTarget(avoidCouplets) {
    const r = Math.random();
    if (avoidCouplets !== false && r < 0.8) {
      const left = Math.random() < 0.5;
      return {
        x: left ? W * rand(0.13, 0.27) : W * rand(0.73, 0.87),
        y: H * rand(0.17, 0.36),
      };
    }
    if (r < 0.9) {
      return { x: W * rand(0.38, 0.62), y: H * rand(0.08, 0.17) };
    }
    return { x: W * rand(0.12, 0.88), y: H * rand(0.14, 0.42) };
  }

  function launchRandom() {
    if (!initialized || reduced) return;
    const t = randomTarget(true);
    launchAt(t.x, t.y, pickType(), rand(0.92, 1.2));
  }

  function burstAt(x, y, type, power) {
    if (!initialized) return;
    if (reduced) return;
    x = clamp(Number(x) || W / 2, 16, W - 16);
    y = clamp(Number(y) || H * 0.3, 16, H - 16);
    if (!TYPES.includes(type)) type = pickType();
    power = clamp(Number(power) || 1, 0.6, 1.7);
    if (mode === 'paper') {
      paperBurst(x, y, type, power);
      return;
    }
    explode(x, y, type, power);
    ensureRunning();
  }

  function pickType() {
    const r = Math.random();
    if (r < 0.22) return 'willow';
    if (r < 0.48) return 'peony';
    if (r < 0.7) return 'chrysanthemum';
    if (r < 0.86) return 'double-ring';
    return 'blessing';
  }

  /* --------------------------- paper-mode gold -------------------------- */

  function paperBurst(x, y, type, power) {
    if (!ctx) return;
    x = clamp(Number(x) || W / 2, 16, W - 16);
    y = clamp(Number(y) || H * 0.45, 30, H - 24);
    power = clamp(Number(power) || 1, 0.45, 1.7);
    const n = Math.round(16 + power * 12);
    for (let i = 0; i < n; i++) {
      const ang = -Math.PI / 2 + rand(-0.62, 0.62) * Math.PI;
      const sp = rand(70, 205) * (0.55 + power * 0.55);
      const isPetal = Math.random() < 0.26;
      const life = rand(1.5, 2.5);
      leafBursts.push({
        x: x + rand(-12, 12),
        y: y + rand(-8, 8),
        px: x,
        py: y,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp,
        gravity: rand(120, 190),
        drag: rand(0.95, 1.5),
        rot: Math.random() * TWO_PI,
        vr: rand(-3.0, 3.0),
        size: rand(3.0, 7.0) * (0.8 + power * 0.25),
        color: isPetal ? '#B84232' : pick(LEAF_COLORS),
        alpha: rand(0.34, 0.58),
        shape: isPetal ? 'petal' : 'flake',
        sway: Math.random() * TWO_PI,
        swaySpeed: rand(1.2, 2.4),
        life: life,
        maxLife: life,
        rise: 0.1,
      });
    }
    /* delicate incense motes drifting up with the flakes */
    const mN = Math.round(6 + power * 6);
    for (let i = 0; i < mN; i++) {
      const ang = -Math.PI / 2 + rand(-0.9, 0.9);
      const sp = rand(18, 72) * power;
      const life = rand(1.3, 2.2);
      leafBursts.push({
        x: x + rand(-20, 20),
        y: y + rand(-10, 10),
        px: x,
        py: y,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp,
        gravity: rand(-14, -2),
        drag: rand(1.2, 1.8),
        rot: 0,
        vr: 0,
        size: rand(0.9, 1.8),
        color: pick([JEWEL.champagne, JEWEL.amber, '#D8B56C']),
        alpha: rand(0.3, 0.55),
        shape: 'mote',
        sway: Math.random() * TWO_PI,
        swaySpeed: rand(1.5, 3),
        life: life,
        maxLife: life,
        rise: 0.1,
      });
    }
    flashes.push({
      x: x,
      y: y,
      r: 36 + power * 42,
      life: 0.5,
      maxLife: 0.5,
      color: '#E9CE98',
      paper: true,
    });
    if (opts.onBurst) {
      try { opts.onBurst({ x: x, y: y, top: false, power: power * 0.38, type: type || 'peony' }); } catch (err) { /* ok */ }
    }
    ensureRunning();
  }

  /* ---------------------------- drawing helpers -------------------------- */

  function flakePath(c, size, shape) {
    if (shape === 'petal') {
      const s = size;
      c.beginPath();
      c.moveTo(0, -s);
      c.bezierCurveTo(s * 0.9, -s * 0.55, s * 0.72, s * 0.55, 0, s);
      c.bezierCurveTo(-s * 0.72, s * 0.55, -s * 0.9, -s * 0.55, 0, -s);
      c.closePath();
      return;
    }
    /* irregular 5-vertex gold-leaf flake */
    const pts = [
      [0, -size * 1.05],
      [size * 0.82, -size * 0.28],
      [size * 0.5, size * 0.88],
      [-size * 0.55, size * 0.74],
      [-size * 0.86, -size * 0.34],
    ];
    c.beginPath();
    c.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
    c.closePath();
  }

  function drawAmbientLeaf(c, f, alphaMul) {
    const a = clamp(f.alpha * alphaMul, 0, 1);
    if (a <= 0.004) return;
    c.save();
    c.translate(f.x, f.y);
    c.rotate(f.rot);
    flakePath(c, f.size, f.shape);
    c.fillStyle = hexToRgba(f.color, a);
    c.fill();
    /* tiny specular facet */
    c.rotate(0.5);
    flakePath(c, f.size * 0.45, 'flake');
    c.fillStyle = hexToRgba('#FFF6DE', a * 0.5);
    c.fill();
    c.restore();
  }

  function drawMote(c, m, alphaMul) {
    const a = clamp(m.base * alphaMul, 0, 1);
    if (a <= 0.004) return;
    c.save();
    c.fillStyle = hexToRgba(JEWEL.champagne, a);
    c.beginPath();
    c.arc(m.x, m.y, m.r, 0, TWO_PI);
    c.fill();
    c.restore();
  }

  function drawFlakeBurst(c, f) {
    if (f.life <= 0) return;
    const fadeIn = clamp((f.maxLife - f.life) / 0.08, 0, 1);
    const fadeOut = clamp(f.life / (f.maxLife * 0.45), 0, 1);
    const a = f.alpha * fadeIn * fadeOut;
    if (a <= 0.004) return;
    c.save();
    c.translate(f.x, f.y);
    if (f.shape === 'mote') {
      c.fillStyle = hexToRgba(f.color, a * (0.7 + 0.3 * Math.sin(f.life * 9 + f.sway)));
      c.beginPath();
      c.arc(0, 0, f.size, 0, TWO_PI);
      c.fill();
      c.restore();
      return;
    }
    c.rotate(f.rot);
    flakePath(c, f.size, f.shape);
    c.fillStyle = hexToRgba(f.color, a);
    c.fill();
    c.rotate(0.5);
    flakePath(c, f.size * 0.45, 'flake');
    c.fillStyle = hexToRgba('#FFF6DE', a * 0.45);
    c.fill();
    c.restore();
  }

  /* ------------------------------ simulation ---------------------------- */

  function updateEmbers(dt) {
    for (let i = 0; i < embers.length; i++) {
      const e = embers[i];
      e.x += (e.vx + Math.sin(time * 0.5 + e.phase) * 5) * dt;
      e.y += e.vy * dt;
      if (e.y < -14) {
        e.y = H + 12;
        e.x = Math.random() * W;
      }
      if (e.x < -14) e.x = W + 12;
      else if (e.x > W + 14) e.x = -12;
    }
  }

  function drawEmbers(c) {
    for (let i = 0; i < embers.length; i++) {
      const e = embers[i];
      const a = e.base * (0.5 + 0.5 * Math.sin(time * e.speed + e.phase));
      if (a <= 0.01) continue;
      c.fillStyle = hexToRgba(e.hue, a * 0.7);
      c.beginPath();
      c.arc(e.x, e.y, e.r, 0, TWO_PI);
      c.fill();
      c.strokeStyle = hexToRgba(e.hue, a * 0.28);
      c.lineWidth = e.r * 0.9;
      c.beginPath();
      c.moveTo(e.x, e.y);
      c.lineTo(e.x - e.vx * 0.16, e.y - e.vy * 0.22);
      c.stroke();
    }
  }

  function stepNight(dt) {
    if (!ctx) return;
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = 'rgba(0,0,0,' + (overlay ? 0.128 : 0.152) + ')';
    ctx.fillRect(0, 0, W, H);
    ctx.restore();

    advanceFinale(dt);

    /* update rockets */
    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i];
      r.px = r.x;
      r.py = r.y;
      r.t += dt;
      r.x += r.vx * dt;
      r.y += r.vy * dt;
      r.vy += r.g * dt;
      r.sparkAcc += dt;
      if (r.sparkAcc > 0.035) {
        r.sparkAcc = 0;
        const life = rand(0.24, 0.52);
        pushParticle({
          x: r.x + rand(-2, 2),
          y: r.y + rand(-2, 2),
          px: r.x,
          py: r.y,
          vx: rand(-14, 14),
          vy: rand(8, 36),
          gravity: 22,
          drag: 1.6,
          life: life,
          maxLife: life,
          size: rand(0.7, 1.3),
          color: pick([JEWEL.champagne, JEWEL.amber, JEWEL.ivory]),
          core: JEWEL.ivory,
          alpha: 0.62,
          seed: Math.random() * 10,
          flicker: 0.3,
        });
      }
      if (r.t >= r.tApex || r.y <= 50) {
        rockets.splice(i, 1);
        explode(r.x, r.y, r.type, r.power);
      }
    }

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';

    drawEmbers(ctx);

    /* rockets trails */
    for (let i = 0; i < rockets.length; i++) {
      const r = rockets[i];
      ctx.strokeStyle = hexToRgba(JEWEL.champagne, 0.22);
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(r.px, r.py);
      ctx.lineTo(r.x, r.y);
      ctx.stroke();
      ctx.strokeStyle = hexToRgba(JEWEL.ivory, 0.9);
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(r.px, r.py);
      ctx.lineTo(r.x, r.y);
      ctx.stroke();
      ctx.fillStyle = hexToRgba(JEWEL.ivory, 0.95);
      ctx.beginPath();
      ctx.arc(r.x, r.y, 1.7, 0, TWO_PI);
      ctx.fill();
    }

    /* soft bloom flashes */
    for (let i = flashes.length - 1; i >= 0; i--) {
      const f = flashes[i];
      f.life -= dt;
      if (f.life <= 0) {
        flashes.splice(i, 1);
        continue;
      }
      const k = clamp(f.life / f.maxLife, 0, 1);
      const rad = f.r * (1.5 - k * 0.5);
      const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, rad);
      const a = f.paper ? 0.2 : 0.3;
      g.addColorStop(0, hexToRgba(f.color, a * k * k));
      g.addColorStop(0.42, hexToRgba(f.color, a * 0.45 * k * k));
      g.addColorStop(1, hexToRgba(f.color, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(f.x, f.y, rad, 0, TWO_PI);
      ctx.fill();
    }

    /* shell particles */
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.px = p.x;
      p.py = p.y;
      const dragF = Math.exp(-p.drag * dt);
      p.vx *= dragF;
      p.vy = p.vy * dragF + p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0 || p.x < -80 || p.x > W + 80 || p.y > H + 100) {
        particles.splice(i, 1);
        continue;
      }
      const fade = clamp(p.life / (p.maxLife * 0.42), 0, 1);
      let a = p.alpha * fade;
      if (p.flicker) {
        a *= 1 - p.flicker + p.flicker * (0.5 + 0.5 * Math.sin(p.life * 34 + p.seed));
      }
      if (a <= 0.01) continue;
      const dx = p.x - p.px;
      const dy = p.y - p.py;
      /* wide soft bloom */
      ctx.strokeStyle = hexToRgba(p.color, a * 0.2);
      ctx.lineWidth = p.size * 3.6;
      ctx.beginPath();
      ctx.moveTo(p.px, p.py);
      ctx.lineTo(p.x + dx * 0.25, p.y + dy * 0.25);
      ctx.stroke();
      /* crisp tapered arc */
      ctx.strokeStyle = hexToRgba(p.color, a * 0.95);
      ctx.lineWidth = p.size;
      ctx.beginPath();
      ctx.moveTo(p.px, p.py);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
      /* bright head */
      ctx.fillStyle = hexToRgba(p.core, a * 0.9);
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(0.6, p.size * 0.6), 0, TWO_PI);
      ctx.fill();
    }

    /* blessing glyph */
    for (let i = glyphs.length - 1; i >= 0; i--) {
      const gl = glyphs[i];
      gl.life -= dt;
      gl.y += gl.vy * dt;
      if (gl.life <= 0) {
        glyphs.splice(i, 1);
        continue;
      }
      const fade = clamp(gl.life / (gl.maxLife * 0.5), 0, 1);
      const a = fade * fade * 0.95;
      ctx.save();
      ctx.font = '700 ' + gl.size + 'px "LXGW WenKai", "Kaiti SC", "STKaiti", "Songti SC", serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = hexToRgba(JEWEL.amber, 0.85 * a);
      ctx.shadowBlur = gl.size * 0.42;
      ctx.fillStyle = hexToRgba(JEWEL.champagne, a);
      ctx.fillText(gl.text, gl.x, gl.y);
      ctx.shadowBlur = 0;
      ctx.fillStyle = hexToRgba(JEWEL.ivory, a * 0.85);
      ctx.fillText(gl.text, gl.x, gl.y);
      ctx.restore();
    }

    ctx.restore();
  }

  function stepPaper(dt) {
    if (!ctx) return;
    ctx.clearRect(0, 0, W, H);
    advanceFinale(dt);

    /* ambient drift */
    for (let i = 0; i < leaves.length; i++) {
      const f = leaves[i];
      f.sway += f.swaySpeed * dt;
      f.x += (f.vx + Math.cos(f.sway) * f.swayAmp * 0.55) * dt;
      f.y += (f.vy + Math.sin(f.sway * 1.3) * 3) * dt;
      f.rot += f.vr * dt;
      if (f.x > W + 26) { f.x = -26; f.y = Math.random() * H; }
      if (f.y > H + 26) { f.y = -22; f.x = Math.random() * W; }
    }
    for (let i = 0; i < motes.length; i++) {
      const m = motes[i];
      m.x += (m.vx + Math.sin(time * 0.6 + m.phase) * 3) * dt;
      m.y += m.vy * dt;
      if (m.y < -10) { m.y = H + 8; m.x = Math.random() * W; }
      if (m.x < -10) m.x = W + 8;
      else if (m.x > W + 10) m.x = -8;
    }

    /* ambient motes + leaves */
    for (let i = 0; i < motes.length; i++) {
      const m = motes[i];
      const tw = 0.6 + 0.4 * Math.sin(time * m.speed + m.phase);
      drawMote(ctx, m, tw);
    }
    for (let i = 0; i < leaves.length; i++) {
      const f = leaves[i];
      drawAmbientLeaf(ctx, f, 0.9 + 0.1 * Math.sin(time * f.swaySpeed + f.sway));
    }

    /* burst flakes */
    for (let i = leafBursts.length - 1; i >= 0; i--) {
      const f = leafBursts[i];
      f.sway += f.swaySpeed * dt;
      f.px = f.x;
      f.py = f.y;
      const dragF = Math.exp(-f.drag * dt);
      f.vx *= dragF;
      f.vy = f.vy * dragF + f.gravity * dt;
      f.x += (f.vx + (f.shape === 'mote' ? Math.cos(f.sway) * 12 : Math.cos(f.sway) * 16)) * dt;
      f.y += f.vy * dt;
      f.rot += f.vr * dt;
      f.life -= dt;
      if (f.life <= 0 || f.y > H + 36) {
        leafBursts.splice(i, 1);
        continue;
      }
      drawFlakeBurst(ctx, f);
    }

    /* soft warm light blooms — never dark */
    for (let i = flashes.length - 1; i >= 0; i--) {
      const f = flashes[i];
      f.life -= dt;
      if (f.life <= 0) {
        flashes.splice(i, 1);
        continue;
      }
      const k = clamp(f.life / f.maxLife, 0, 1);
      const rad = f.r * (1.45 - k * 0.45);
      const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, rad);
      g.addColorStop(0, hexToRgba(f.color, 0.24 * k * k));
      g.addColorStop(0.45, hexToRgba(f.color, 0.1 * k * k));
      g.addColorStop(1, hexToRgba(f.color, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(f.x, f.y, rad, 0, TWO_PI);
      ctx.fill();
    }
  }

  function renderStatic() {
    if (!ctx) return;
    ctx.clearRect(0, 0, W, H);
    if (mode === 'paper') {
      for (let i = 0; i < motes.length; i++) drawMote(ctx, motes[i], 0.8);
      for (let i = 0; i < leaves.length; i++) drawAmbientLeaf(ctx, leaves[i], 1);
    }
  }

  /* ------------------------------- finale ------------------------------- */

  function finaleEvents() {
    if (mode === 'paper') {
      const xs = [0.2, 0.5, 0.8, 0.32, 0.68, 0.14, 0.86, 0.42, 0.58, 0.26, 0.74, 0.5, 0.18, 0.82, 0.36, 0.64, 0.5];
      const types = ['peony', 'willow', 'peony', 'chrysanthemum', 'double-ring', 'blessing'];
      const evs = [];
      for (let i = 0; i < xs.length; i++) {
        evs.push({
          t: 0.12 + i * 0.44,
          x: xs[i],
          y: i % 3 === 0 ? 0.36 : 0.46,
          type: types[i % types.length],
          power: 0.95 + (i % 4) * 0.16 + (i === xs.length - 1 ? 0.3 : 0),
        });
      }
      return evs;
    }
    const seq = [
      [0.05, 'blessing', 0.5, 0.2, 1.3],
      [0.5, 'willow', 0.2, 0.27, 1.15],
      [0.9, 'willow', 0.8, 0.27, 1.15],
      [1.3, 'peony', 0.34, 0.34, 1.15],
      [1.7, 'chrysanthemum', 0.66, 0.34, 1.1],
      [2.1, 'double-ring', 0.15, 0.24, 1.1],
      [2.5, 'peony', 0.85, 0.24, 1.1],
      [2.9, 'willow', 0.5, 0.19, 1.2],
      [3.35, 'chrysanthemum', 0.28, 0.3, 1.1],
      [3.75, 'chrysanthemum', 0.72, 0.3, 1.1],
      [4.15, 'blessing', 0.5, 0.22, 1.35],
      [4.7, 'willow', 0.18, 0.3, 1.2],
      [5.05, 'willow', 0.82, 0.3, 1.2],
      [5.45, 'double-ring', 0.38, 0.28, 1.15],
      [5.85, 'double-ring', 0.62, 0.28, 1.15],
      [6.3, 'peony', 0.5, 0.18, 1.2],
      [6.75, 'chrysanthemum', 0.24, 0.22, 1.15],
      [7.15, 'chrysanthemum', 0.76, 0.22, 1.15],
      [7.6, 'blessing', 0.5, 0.2, 1.45],
      [8.15, 'willow', 0.3, 0.26, 1.3],
      [8.5, 'willow', 0.7, 0.26, 1.3],
      [8.95, 'blessing', 0.5, 0.22, 1.5],
    ];
    return seq.map(function (s) {
      return { t: s[0], type: s[1], x: s[2], y: s[3], power: s[4] };
    });
  }

  function advanceFinale(dt) {
    if (!finale) return;
    finale.t += dt;
    while (finale.next < finale.events.length && finale.t >= finale.events[finale.next].t) {
      const ev = finale.events[finale.next++];
      if (mode === 'paper') {
        paperBurst(W * ev.x, H * ev.y, ev.type, ev.power);
      } else {
        launchAt(W * ev.x, H * ev.y, ev.type, ev.power);
      }
    }
    if (finale.t >= finale.duration) {
      finishFinale();
    }
  }

  function finishFinale() {
    if (!finaleActive && !finale) return;
    finaleActive = false;
    finale = null;
    const wasAuto = autoWasOn;
    autoWasOn = false;
    if (typeof opts.onFinaleEnd === 'function') {
      try { opts.onFinaleEnd(); } catch (err) { /* ok */ }
    } else if (wasAuto) {
      autoOn = true;
      scheduleAuto();
    }
  }

  function startFinale() {
    if (finaleActive) return;
    finaleActive = true;
    const events = finaleEvents();
    const last = events.length ? events[events.length - 1].t : 0;
    finale = { t: 0, events: events, next: 0, duration: last + 1.5 };
    autoWasOn = autoOn;
    if (autoOn) {
      autoOn = false;
      clearAuto();
      if (typeof opts.onAutoChange === 'function') {
        try { opts.onAutoChange(false); } catch (err) { /* ok */ }
      }
    }
    if (reduced) {
      /* Respect reduced motion: end gracefully without animation. */
      window.setTimeout(function () {
        if (finaleActive) finishFinale();
      }, 240);
      return;
    }
    ensureRunning();
  }

  function stopFinale() {
    if (!finaleActive) return;
    finaleActive = false;
    finale = null;
    autoWasOn = false;
    if (typeof opts.onFinaleEnd === 'function') {
      try { opts.onFinaleEnd(); } catch (err) { /* ok */ }
    }
  }

  function isFinaleActive() {
    return !!finaleActive;
  }

  /* ------------------------------ auto show ----------------------------- */

  function clearAuto() {
    if (autoTimer) {
      window.clearTimeout(autoTimer);
      autoTimer = 0;
    }
  }

  function scheduleAuto() {
    clearAuto();
    if (!autoOn || reduced || paused || finaleActive) return;
    const delay = mode === 'paper' ? rand(2500, 4600) : rand(1700, 3800);
    autoTimer = window.setTimeout(function () {
      autoTimer = 0;
      if (!autoOn || reduced || paused || finaleActive) return;
      if (mode === 'paper') {
        paperBurst(W * rand(0.16, 0.84), H * rand(0.28, 0.56), pickType(), rand(0.5, 0.85));
      } else {
        const t = randomTarget(true);
        launchAt(t.x, t.y, pickType(), rand(0.9, 1.18));
      }
      scheduleAuto();
    }, delay);
  }

  function setAutoShow(on) {
    autoOn = !!on;
    if (autoOn) scheduleAuto();
    else clearAuto();
  }

  /* -------------------------------- loop -------------------------------- */

  function ensureRunning() {
    if (running || paused || reduced || !initialized) return;
    running = true;
    lastT = nowMs();
    raf = window.requestAnimationFrame(frame);
  }

  function stopLoop() {
    if (raf) {
      window.cancelAnimationFrame(raf);
      raf = 0;
    }
    running = false;
  }

  function frame(now) {
    raf = 0;
    if (paused || reduced || !initialized) {
      running = false;
      return;
    }
    const dt = clamp((now - lastT) / 1000 || 0.016, 0.001, 0.04);
    lastT = now;
    time += dt;
    if (mode === 'night') stepNight(dt);
    else stepPaper(dt);
    if (running) raf = window.requestAnimationFrame(frame);
  }

  /* ----------------------------- public API ----------------------------- */

  function setBackdrop(kind) {
    let nextMode = 'night';
    let nextOverlay = false;
    if (kind === 'warm-window' || kind === 'rice-paper') {
      nextMode = 'paper';
    } else {
      nextMode = 'night';
      nextOverlay = kind === 'overlay' || isOverlayDoc();
    }
    const changed = nextMode !== mode || nextOverlay !== overlay;
    mode = nextMode;
    overlay = nextOverlay;
    if (!initialized) {
      pendingKind = kind;
      return;
    }
    if (changed) {
      rockets = [];
      particles = [];
      glyphs = [];
      flashes = [];
      leafBursts = [];
      if (ctx) ctx.clearRect(0, 0, W, H);
      regenerateAmbient();
      if (reduced) renderStatic();
      else ensureRunning();
      if (autoOn && !finaleActive) scheduleAuto();
    }
  }

  function getMode() {
    return mode;
  }

  function clear() {
    rockets = [];
    particles = [];
    glyphs = [];
    flashes = [];
    leafBursts = [];
    if (ctx) ctx.clearRect(0, 0, W, H);
    if (reduced) renderStatic();
    else ensureRunning();
  }

  function setReduced(on) {
    reduced = !!on;
    if (reduced) {
      stopLoop();
      clearAuto();
      renderStatic();
    } else {
      ensureRunning();
      if (autoOn) scheduleAuto();
    }
  }

  function setPaused(on) {
    paused = !!on;
    if (paused) {
      stopLoop();
      clearAuto();
    } else {
      if (autoOn) scheduleAuto();
      ensureRunning();
    }
  }

  function resize() {
    if (!canvas) return;
    W = Math.max(320, window.innerWidth);
    H = Math.max(320, window.innerHeight);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    if (ctx) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
    }
    rockets = [];
    particles = [];
    glyphs = [];
    flashes = [];
    leafBursts = [];
    regenerateAmbient();
    if (reduced) renderStatic();
    else ensureRunning();
  }

  function onResize() {
    resize();
  }

  function init(o) {
    opts = o || {};
    reduced = !!opts.reducedMotion;
    canvas = document.getElementById('fx-canvas');
    if (!canvas) return;
    ctx = canvas.getContext('2d');
    if (!ctx) return;
    const htmlKind = pendingKind || document.documentElement.getAttribute('data-backdrop') || 'eve-night';
    if (htmlKind === 'warm-window' || htmlKind === 'rice-paper') {
      mode = 'paper';
      overlay = false;
    } else {
      mode = 'night';
      overlay = htmlKind === 'overlay' || isOverlayDoc();
    }
    pendingKind = null;
    initialized = true;
    paused = false;
    resize();
    if (!started) {
      started = true;
      window.addEventListener('resize', onResize);
      document.addEventListener('visibilitychange', function () {
        setPaused(document.hidden);
      });
    }
  }

  let started = false;

  function getCanvas() {
    return canvas;
  }

  SF.fireworks = {
    TYPES: TYPES,
    TYPE_NAMES: TYPE_NAMES,
    JEWEL: JEWEL,
    init: init,
    getCanvas: getCanvas,
    getMode: getMode,
    setBackdrop: setBackdrop,
    setAutoShow: setAutoShow,
    isFinaleActive: isFinaleActive,
    clear: clear,
    burstAt: burstAt,
    launchAt: launchAt,
    launchTo: launchAt,
    launchCenter: launchCenter,
    launchRandom: launchRandom,
    pickType: pickType,
    startFinale: startFinale,
    stopFinale: stopFinale,
    setReduced: setReduced,
    setPaused: setPaused,
  };
})();
