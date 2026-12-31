/* 春宵暖灯 · High-DPI Canvas fireworks engine.
 * 5 shell types (willow / peony / chrysanthemum / double-ring / blessing),
 * real gravity + drag, fading trail layer that keeps alpha transparent
 * (destination-out decay, no opaque fill), drifting smoke, warm sky flash,
 * shockwave callback for lantern sway, auto festival show + 12s finale.
 */
(function () {
  'use strict';

  const SF = (window.SF = window.SF || {});
  const TAU = Math.PI * 2;
  const TYPES = ['willow', 'peony', 'chrysanthemum', 'double-ring', 'blessing'];
  const TYPE_NAMES = {
    willow: '金柳',
    peony: '牡丹',
    chrysanthemum: '菊花',
    'double-ring': '双环',
    blessing: '福光彩蛋',
  };
  const WEIGHTED = [
    ['peony', 27],
    ['willow', 17],
    ['chrysanthemum', 24],
    ['double-ring', 17],
    ['blessing', 15],
  ];

  let canvas = null;
  let trailCanvas = null;
  let ctx = null;
  let tctx = null;
  let smokeSprite = null;
  let glowSprite = null;
  let W = 0;
  let H = 0;
  let dpr = 1;

  let particles = [];
  let rockets = [];
  let flashes = [];
  let smoke = [];
  let simTime = 0;

  let opts = {};
  let reduced = false;
  let paused = false;
  let initialized = false;
  let rafId = 0;
  let lastTs = 0;

  let autoShow = false;
  let autoTimer = 0;
  let autoShowWasOn = false;
  let finaleActive = false;
  let finaleTimers = [];
  const MAX_TRAIL = 2400;

  // ---------------------------------------------------------------- helpers
  function rand(a, b) {
    return a + Math.random() * (b - a);
  }
  function pick(arr) {
    return arr[(Math.random() * arr.length) | 0];
  }
  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }
  function particleCap() {
    return reduced ? 680 : 1500;
  }
  function particleScale() {
    return reduced ? 0.62 : 1;
  }
  function pickType() {
    let total = 0;
    for (let i = 0; i < WEIGHTED.length; i++) total += WEIGHTED[i][1];
    let r = Math.random() * total;
    for (let i = 0; i < WEIGHTED.length; i++) {
      r -= WEIGHTED[i][1];
      if (r <= 0) return WEIGHTED[i][0];
    }
    return 'peony';
  }
  function play(fn, a, b) {
    const audio = SF.audio;
    if (!audio || typeof audio[fn] !== 'function') return;
    try {
      audio[fn](a, b);
    } catch (err) {}
  }

  function makeSprite(size, stops) {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    for (let i = 0; i < stops.length; i++) grad.addColorStop(stops[i][0], stops[i][1]);
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
    return c;
  }

  function buildSprites() {
    smokeSprite = makeSprite(128, [
      [0, 'rgba(255, 232, 205, 0.55)'],
      [0.35, 'rgba(196, 170, 152, 0.3)'],
      [0.7, 'rgba(120, 104, 100, 0.12)'],
      [1, 'rgba(90, 80, 80, 0)'],
    ]);
    glowSprite = makeSprite(128, [
      [0, 'rgba(255, 226, 176, 0.95)'],
      [0.3, 'rgba(255, 186, 110, 0.42)'],
      [0.65, 'rgba(220, 110, 70, 0.12)'],
      [1, 'rgba(180, 90, 60, 0)'],
    ]);
  }

  // ---------------------------------------------------------------- particles
  function emit(x, y, o) {
    if (particles.length >= particleCap()) return;
    const angle = o.angle || 0;
    const speed = o.speed == null ? 60 : o.speed;
    particles.push({
      x: x,
      y: y,
      px: x,
      py: y,
      vx: Math.cos(angle) * speed + (o.vx || 0),
      vy: Math.sin(angle) * speed + (o.vy || 0),
      life: o.life || 1.4,
      maxLife: o.life || 1.4,
      size: o.size == null ? 2 : o.size,
      color: o.color || '#E6C57A',
      gravity: o.gravity == null ? 42 : o.gravity,
      drag: o.drag == null ? 0.974 : o.drag,
      kind: o.kind || 'spark',
      alpha: o.alpha == null ? 1 : o.alpha,
      twinkle: Math.random() * TAU,
      twinkleSpeed: rand(4, 9),
      ember: !!o.ember,
      emberAcc: Math.random(),
      sparkle: o.kind === 'sparkle',
    });
  }

  function spawnSmoke(x, y, count, power) {
    for (let i = 0; i < count; i++) {
      const a = rand(0, TAU);
      const sp = rand(4, 26) * power;
      smoke.push({
        x: x + rand(-14, 14) * power,
        y: y + rand(-14, 14) * power,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp * 0.6 - rand(4, 14),
        r: rand(26, 54) * power,
        grow: rand(16, 34),
        life: rand(1.7, 3.0),
        maxLife: 3.0,
        alpha: rand(0.045, 0.11),
      });
    }
  }

  function burstWillow(x, y, power) {
    const s = particleScale();
    const n = Math.round(112 * power * s);
    const colors = ['#E6C57A', '#F4DFAA', '#D4A853', '#F7E9C4', '#FFE7AE'];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + rand(-0.06, 0.06);
      emit(x, y, {
        angle: a,
        speed: rand(44, 168) * power,
        life: rand(2.25, 3.3),
        size: rand(1.6, 2.7),
        color: pick(colors),
        gravity: 27,
        drag: 0.9835,
        kind: 'trail',
        ember: Math.random() < 0.4,
      });
    }
    const globes = Math.round(12 * s);
    for (let i = 0; i < globes; i++) {
      emit(x, y, {
        angle: rand(0, TAU),
        speed: rand(8, 52),
        life: rand(1.7, 2.7),
        size: rand(2.2, 3.6),
        color: pick(['#F4DFAA', '#FFE9B8', '#E6C57A']),
        gravity: -3,
        drag: 0.988,
        alpha: 0.82,
        kind: 'globe',
      });
    }
  }

  function burstPeony(x, y, power) {
    const s = particleScale();
    const layers = [
      { n: 66, spMin: 145, spMax: 205, colors: ['#B83B2E', '#D96A32', '#C6482F', '#E86A3E'], size: [2.0, 3.0], life: [1.25, 1.8] },
      { n: 50, spMin: 92, spMax: 142, colors: ['#F0A070', '#F4C89A', '#E6C57A', '#F5B98A'], size: [1.9, 2.8], life: [1.15, 1.7] },
      { n: 34, spMin: 30, spMax: 84, colors: ['#FAF5EA', '#F4DFAA', '#FFE9C9', '#FFF3DE'], size: [2.0, 3.0], life: [1.0, 1.55] },
    ];
    layers.forEach(function (L) {
      const n = Math.round(L.n * power * s);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + rand(-0.07, 0.07);
        emit(x, y, {
          angle: a,
          speed: rand(L.spMin, L.spMax) * power,
          life: rand(L.life[0], L.life[1]),
          size: rand(L.size[0], L.size[1]),
          color: pick(L.colors),
          gravity: 46,
          drag: 0.972,
          kind: 'spark',
        });
      }
    });
    const tw = Math.round(14 * s);
    for (let i = 0; i < tw; i++) {
      emit(x, y, {
        angle: rand(0, TAU),
        speed: rand(15, 120) * power,
        life: rand(0.7, 1.4),
        size: rand(1.4, 2.2),
        color: pick(['#FFF1D0', '#F4DFAA']),
        gravity: 34,
        drag: 0.98,
        kind: 'sparkle',
      });
    }
  }

  function burstChrysanthemum(x, y, power) {
    const s = particleScale();
    const n = Math.round(96 * power * s);
    const colors = ['#F4DFAA', '#E6C57A', '#FFF1D0', '#D4A853', '#FFE7AE'];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + rand(-0.025, 0.025);
      emit(x, y, {
        angle: a,
        speed: rand(138, 236) * power,
        life: rand(1.45, 2.05),
        size: rand(1.9, 2.6),
        color: pick(colors),
        gravity: 58,
        drag: 0.966,
        kind: 'streak',
      });
    }
    // Crisp micro-crackle flakes born near the edges.
    const n2 = Math.round(38 * s);
    for (let i = 0; i < n2; i++) {
      const a = rand(0, TAU);
      const sp = rand(80, 200) * power;
      emit(x + Math.cos(a) * sp * 0.28, y + Math.sin(a) * sp * 0.28, {
        angle: a,
        speed: rand(22, 96) * power,
        life: rand(0.5, 1.0),
        size: rand(1.2, 2.0),
        color: pick(['#FFF7E6', '#F4DFAA', '#FFD9A0']),
        gravity: 46,
        drag: 0.968,
        kind: 'sparkle',
      });
    }
  }

  function burstDoubleRing(x, y, power) {
    const s = particleScale();
    const ringA = Math.round(62 * power * s);
    const jade = ['#4F7B6C', '#7FB39F', '#A5CDBD', '#6B9C8A'];
    for (let i = 0; i < ringA; i++) {
      const a = (i / ringA) * TAU;
      emit(x, y, {
        angle: a,
        speed: 150 * power * rand(0.985, 1.015),
        life: rand(1.55, 2.0),
        size: rand(2.0, 2.7),
        color: pick(jade),
        gravity: 36,
        drag: 0.974,
        kind: 'spark',
      });
    }
    const ringB = Math.round(62 * power * s);
    const gold = ['#E6C57A', '#F4DFAA', '#D4A853', '#FFE7AE'];
    for (let i = 0; i < ringB; i++) {
      const a = (i / ringB) * TAU + Math.PI / 62;
      emit(x, y, {
        angle: a,
        speed: 104 * power * rand(0.985, 1.015),
        life: rand(1.45, 1.9),
        size: rand(1.8, 2.5),
        color: pick(gold),
        gravity: 36,
        drag: 0.976,
        kind: 'spark',
      });
    }
    const core = Math.round(26 * s);
    for (let i = 0; i < core; i++) {
      emit(x, y, {
        angle: rand(0, TAU),
        speed: rand(14, 56) * power,
        life: rand(1.0, 1.6),
        size: rand(1.8, 2.8),
        color: pick(['#FAF5EA', '#F4DFAA', '#FFE9C9']),
        gravity: 22,
        drag: 0.976,
        kind: Math.random() < 0.5 ? 'sparkle' : 'globe',
      });
    }
  }

  function burstBlessing(x, y, power) {
    const s = particleScale();
    // Five-petal rosette: speed modulated by cos(5 * angle).
    const petals = Math.round(62 * power * s);
    const colors = ['#F4DFAA', '#E6C57A', '#F0A070', '#D96A32', '#FAF5EA', '#F7C9A0'];
    for (let i = 0; i < petals; i++) {
      const a = (i / petals) * TAU;
      const petal = 0.55 + 0.45 * Math.cos(5 * a - Math.PI / 2);
      const sp = (58 + 112 * petal) * power * rand(0.94, 1.05);
      emit(x, y, {
        angle: a,
        speed: sp,
        life: rand(1.5, 2.25),
        size: rand(1.9, 3.1),
        color: pick(colors),
        gravity: 21,
        drag: 0.968,
        kind: 'spark',
      });
    }
    // Center glow-heart: a small cluster that floats gently upward.
    const globes = Math.round(15 * s);
    for (let i = 0; i < globes; i++) {
      emit(x, y, {
        angle: rand(0, TAU),
        speed: rand(18, 68) * power,
        life: rand(2.2, 3.1),
        size: rand(2.6, 4.4),
        color: pick(['#F4DFAA', '#FFE9B8', '#E6C57A']),
        gravity: -9,
        drag: 0.985,
        alpha: 0.9,
        kind: 'globe',
      });
    }
    // Tiny floating gold sparkles that twinkle out slowly.
    const sparkles = Math.round(44 * s);
    for (let i = 0; i < sparkles; i++) {
      emit(x, y, {
        angle: rand(0, TAU),
        speed: rand(10, 62) * power,
        life: rand(2.3, 3.6),
        size: rand(1.4, 2.6),
        color: pick(['#F4DFAA', '#FFF5DA', '#E6C57A', '#FFE9B8']),
        gravity: -4,
        drag: 0.988,
        alpha: 0.95,
        kind: 'sparkle',
      });
    }
  }

  function explode(x, y, type, power) {
    if (!ctx) return;
    type = TYPES.indexOf(type) >= 0 ? type : pickType();
    power = power || 1;
    const px = clamp(x, 12, W - 12);
    const py = clamp(y, 12, H - 12);
    flashes.push({
      x: px,
      y: py,
      r: (type === 'blessing' ? 250 : 200) * power,
      life: 0.52,
      maxLife: 0.52,
    });
    spawnSmoke(px, py, Math.round((reduced ? 4 : 8) * power), power);
    if (type === 'willow') burstWillow(px, py, power);
    else if (type === 'peony') burstPeony(px, py, power);
    else if (type === 'chrysanthemum') burstChrysanthemum(px, py, power);
    else if (type === 'double-ring') burstDoubleRing(px, py, power);
    else burstBlessing(px, py, power);

    play('boom', power * 0.92, type);
    if (type === 'chrysanthemum') play('crackle', 1.1);
    if (type === 'blessing') play('chime', 880);
    if (type === 'double-ring') play('chime', 660);

    if (typeof opts.onBurst === 'function') {
      try {
        opts.onBurst({ x: px, y: py, type: type, power: power, top: py < H * 0.55 });
      } catch (err) {}
    }
  }

  // ---------------------------------------------------------------- rockets
  function launchTo(tx, ty, type, power) {
    if (!ctx) return;
    type = TYPES.indexOf(type) >= 0 ? type : pickType();
    power = power || 1;
    const targetX = clamp(tx, W * 0.06, W * 0.94);
    const targetY = clamp(ty, H * 0.07, H * 0.68);
    const sx = clamp(targetX + rand(-0.06, 0.06) * W, W * 0.06, W * 0.94);
    const sy = H + 12;
    const dur = clamp(0.56 + Math.abs(targetY - sy) / H * 0.52, 0.52, 1.0);
    rockets.push({
      sx: sx,
      sy: sy,
      tx: targetX,
      ty: targetY,
      x: sx,
      y: sy,
      px: sx,
      py: sy,
      t: 0,
      dur: dur,
      type: type,
      power: power,
      wobble: rand(-18, 18),
      emitAcc: 0,
      dead: false,
    });
    play('launch', 0.85);
  }

  // ---------------------------------------------------------------- auto show
  function scheduleAuto(delay) {
    if (autoTimer) {
      clearTimeout(autoTimer);
      autoTimer = 0;
    }
    if (!autoShow) return;
    autoTimer = window.setTimeout(function () {
      autoTimer = 0;
      if (!autoShow || paused || finaleActive) {
        if (autoShow && !paused && !finaleActive) scheduleAuto(800);
        return;
      }
      if (document.hidden) {
        scheduleAuto(1200);
        return;
      }
      launchAutoVolley();
      scheduleAuto(rand(950, 1900));
    }, delay == null ? 600 : delay);
  }

  function launchAutoVolley() {
    if (!ctx) return;
    const double = Math.random() < 0.32;
    const count = double ? 2 : 1;
    for (let i = 0; i < count; i++) {
      const x = W * rand(0.16, 0.84);
      const y = H * rand(0.14, 0.36);
      const type = pickType();
      const power = rand(0.86, 1.04);
      window.setTimeout(function () {
        if (paused || !ctx) return;
        launchTo(x, y, type, power);
      }, i * 190);
    }
  }

  function setAutoShow(v) {
    autoShow = !!v;
    if (autoShow) {
      if (!finaleActive) scheduleAuto(500);
    } else if (autoTimer) {
      clearTimeout(autoTimer);
      autoTimer = 0;
    }
    if (typeof opts.onAutoChange === 'function') {
      try {
        opts.onAutoChange(autoShow);
      } catch (err) {}
    }
    return autoShow;
  }

  function toggleAutoShow() {
    return setAutoShow(!autoShow);
  }

  // ---------------------------------------------------------------- finale
  function clearFinaleTimers() {
    for (let i = 0; i < finaleTimers.length; i++) clearTimeout(finaleTimers[i]);
    finaleTimers = [];
  }

  function startFinale() {
    if (!ctx) return;
    clearFinaleTimers();
    finaleActive = true;
    autoShowWasOn = autoShow;
    setAutoShow(false);
    const cues = [
      [0, 0.5, 0.29, 'peony', 1.0],
      [430, 0.33, 0.24, 'willow', 0.95],
      [780, 0.67, 0.23, 'chrysanthemum', 1.0],
      [1380, 0.5, 0.2, 'double-ring', 1.0],
      [1950, 0.26, 0.3, 'peony', 0.95],
      [2260, 0.74, 0.3, 'peony', 0.95],
      [2880, 0.41, 0.18, 'chrysanthemum', 1.04],
      [3240, 0.59, 0.18, 'willow', 1.0],
      [3900, 0.5, 0.27, 'blessing', 1.05],
      [4500, 0.3, 0.23, 'double-ring', 0.95],
      [4800, 0.7, 0.23, 'double-ring', 0.95],
      [5450, 0.5, 0.16, 'chrysanthemum', 1.05],
      [6050, 0.23, 0.28, 'peony', 1.0],
      [6350, 0.77, 0.28, 'peony', 1.0],
      [6900, 0.37, 0.21, 'willow', 1.0],
      [7250, 0.63, 0.21, 'willow', 1.0],
      [7900, 0.5, 0.24, 'double-ring', 1.02],
      [8500, 0.31, 0.2, 'blessing', 0.98],
      [8820, 0.69, 0.2, 'blessing', 0.98],
      [9450, 0.41, 0.17, 'peony', 1.05],
      [9740, 0.59, 0.17, 'chrysanthemum', 1.05],
      [10400, 0.5, 0.25, 'blessing', 1.25],
      [10950, 0.37, 0.3, 'double-ring', 0.95],
      [11160, 0.63, 0.3, 'double-ring', 0.95],
    ];
    cues.forEach(function (cue) {
      const id = window.setTimeout(function () {
        if (!ctx || paused) return;
        launchTo(W * cue[1], H * cue[2], cue[3], cue[4]);
      }, cue[0]);
      finaleTimers.push(id);
    });
    const endId = window.setTimeout(function () {
      finaleActive = false;
      finaleTimers = [];
      if (typeof opts.onFinaleEnd === 'function') {
        try {
          opts.onFinaleEnd();
        } catch (err) {}
      }
    }, 12100);
    finaleTimers.push(endId);
    void autoShowWasOn;
    return 12000;
  }

  function stopFinale() {
    clearFinaleTimers();
    if (finaleActive) {
      finaleActive = false;
      if (typeof opts.onFinaleEnd === 'function') {
        try {
          opts.onFinaleEnd();
        } catch (err) {}
      }
    }
  }

  function isFinaleActive() {
    return finaleActive;
  }

  // ---------------------------------------------------------------- update
  function update(dt) {
    simTime += dt;

    // Particles (in-place compaction keeps GC pressure near zero).
    let alive = 0;
    const cap = particleCap();
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      p.px = p.x;
      p.py = p.y;
      const dragF = Math.pow(p.drag, dt * 60);
      p.vx *= dragF;
      p.vy = p.vy * dragF + p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;

      if (p.ember && p.life > 0.5 && alive < cap - 60) {
        p.emberAcc += dt;
        if (p.emberAcc > 0.09) {
          p.emberAcc = 0;
          if (Math.random() < 0.35) {
            emit(p.x, p.y, {
              angle: rand(0, TAU),
              speed: rand(3, 16),
              life: rand(0.55, 1.0),
              size: rand(1.1, 1.9),
              color: pick(['#F4DFAA', '#E6C57A', '#FFD9A0']),
              gravity: 20,
              drag: 0.982,
              alpha: 0.9,
              kind: 'spark',
            });
          }
        }
      }

      if (p.life > 0 && p.y < H + 80 && p.x > -80 && p.x < W + 80) {
        particles[alive++] = p;
      }
    }
    particles.length = alive;

    // Rockets.
    for (let i = 0; i < rockets.length; i++) {
      const r = rockets[i];
      r.px = r.x;
      r.py = r.y;
      r.t += dt;
      const prog = Math.min(1, r.t / r.dur);
      const eased = 1 - Math.pow(1 - prog, 2.1);
      r.x = r.sx + (r.tx - r.sx) * eased + Math.sin(prog * Math.PI) * r.wobble;
      r.y = r.sy + (r.ty - r.sy) * eased;
      r.emitAcc += dt;
      if (r.emitAcc > 0.024 && particles.length < particleCap() - 20) {
        r.emitAcc = 0;
        emit(r.x + rand(-2, 2), r.y + rand(0, 8), {
          angle: Math.PI / 2 + rand(-0.7, 0.7),
          speed: rand(8, 42),
          life: rand(0.22, 0.48),
          size: rand(0.9, 1.6),
          color: pick(['#F4DFAA', '#E6C57A', '#D96A32', '#FFE9B8']),
          gravity: 26,
          drag: 0.97,
        });
      }
      if (prog >= 1) {
        r.dead = true;
        explode(r.tx, r.ty, r.type, r.power);
      }
    }
    if (rockets.length) rockets = rockets.filter(function (r) { return !r.dead; });

    // Flashes.
    for (let i = flashes.length - 1; i >= 0; i--) {
      flashes[i].life -= dt;
      if (flashes[i].life <= 0) flashes.splice(i, 1);
    }

    // Smoke.
    for (let i = smoke.length - 1; i >= 0; i--) {
      const s = smoke[i];
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vx *= Math.pow(0.985, dt * 60);
      s.vy = s.vy * Math.pow(0.985, dt * 60) - 3.5 * dt;
      s.r += s.grow * dt;
      s.life -= dt;
      if (s.life <= 0) smoke.splice(i, 1);
    }
  }

  // ---------------------------------------------------------------- render
  function render(dt) {
    if (!ctx) return;
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, W, H);

    // Drifting translucent smoke wisps.
    if (smoke.length && smokeSprite) {
      for (let i = 0; i < smoke.length; i++) {
        const s = smoke[i];
        const lf = Math.max(0, s.life / s.maxLife);
        const a = s.alpha * Math.min(1, lf * 2.2);
        ctx.globalAlpha = a;
        ctx.drawImage(smokeSprite, s.x - s.r, s.y - s.r, s.r * 2, s.r * 2);
      }
      ctx.globalAlpha = 1;
    }

    // Warm sky flash when shells burst.
    if (flashes.length && glowSprite) {
      for (let i = 0; i < flashes.length; i++) {
        const f = flashes[i];
        const lf = Math.max(0, f.life / f.maxLife);
        ctx.globalAlpha = 0.36 * lf * lf;
        ctx.drawImage(glowSprite, f.x - f.r, f.y - f.r, f.r * 2, f.r * 2);
      }
      ctx.globalAlpha = 1;
    }

    // Decay trail layer with destination-out so transparency stays intact.
    const fade = 1 - Math.pow(reduced ? 0.8 : 0.865, dt * 60);
    tctx.save();
    tctx.setTransform(1, 0, 0, 1, 0, 0);
    tctx.globalCompositeOperation = 'destination-out';
    tctx.fillStyle = 'rgba(0, 0, 0, ' + Math.min(0.9, fade).toFixed(4) + ')';
    tctx.fillRect(0, 0, trailCanvas.width, trailCanvas.height);
    tctx.restore();

    // Velocity-aligned glowing spark tails onto the trail layer.
    tctx.lineCap = 'round';
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      const lf = p.life / p.maxLife;
      let alpha = Math.min(1, lf * 2.6) * p.alpha;
      if (p.kind === 'sparkle') alpha *= 0.55 + 0.45 * Math.sin(p.twinkle + simTime * p.twinkleSpeed);
      if (alpha <= 0.01) continue;
      tctx.globalAlpha = alpha * 0.82;
      tctx.strokeStyle = p.color;
      tctx.lineWidth = Math.max(0.8, p.size * (0.42 + 0.58 * lf));
      tctx.beginPath();
      tctx.moveTo(p.px, p.py);
      tctx.lineTo(p.x, p.y);
      tctx.stroke();

      if (p.kind === 'trail' || p.kind === 'globe') {
        tctx.globalAlpha = alpha * 0.2;
        tctx.lineWidth = p.size * 3.2;
        tctx.beginPath();
        tctx.moveTo(p.px, p.py);
        tctx.lineTo(p.x, p.y);
        tctx.stroke();
      }
    }
    // Rocket streaks.
    for (let i = 0; i < rockets.length; i++) {
      const r = rockets[i];
      tctx.globalAlpha = 0.9;
      tctx.strokeStyle = '#F4DFAA';
      tctx.lineWidth = 2.1;
      tctx.beginPath();
      tctx.moveTo(r.px, r.py);
      tctx.lineTo(r.x, r.y);
      tctx.stroke();
      tctx.globalAlpha = 0.24;
      tctx.strokeStyle = '#E6C57A';
      tctx.lineWidth = 6;
      tctx.beginPath();
      tctx.moveTo(r.px, r.py);
      tctx.lineTo(r.x, r.y);
      tctx.stroke();
    }
    tctx.globalAlpha = 1;

    // Composite the transparent trail layer onto the transparent main canvas.
    ctx.drawImage(trailCanvas, 0, 0, W, H);

    // Crisp glowing heads + twinkling stars.
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      const lf = p.life / p.maxLife;
      let alpha = Math.min(1, lf * 2.6) * p.alpha;
      if (p.kind === 'sparkle') {
        const tw = 0.5 + 0.5 * Math.sin(p.twinkle + simTime * p.twinkleSpeed);
        alpha *= 0.4 + 0.6 * tw;
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(0.9, p.size * 0.65);
        const r = p.size * (1.9 + tw * 1.4);
        ctx.beginPath();
        ctx.moveTo(p.x - r, p.y);
        ctx.lineTo(p.x + r, p.y);
        ctx.moveTo(p.x, p.y - r);
        ctx.lineTo(p.x, p.y + r);
        ctx.stroke();
      }
      ctx.globalAlpha = Math.min(1, alpha + 0.12);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(0.6, p.size * (0.45 + 0.5 * lf)), 0, TAU);
      ctx.fill();
      if (p.kind === 'trail' || p.kind === 'globe') {
        ctx.globalAlpha = alpha * 0.16;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 2.6, 0, TAU);
        ctx.fill();
      }
    }

    // Rocket heads.
    for (let i = 0; i < rockets.length; i++) {
      const r = rockets[i];
      ctx.globalAlpha = 0.28;
      ctx.fillStyle = '#FFE9B8';
      ctx.beginPath();
      ctx.arc(r.x, r.y, 8, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#FFF7E6';
      ctx.beginPath();
      ctx.arc(r.x, r.y, 2.6, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function frame(ts) {
    if (paused || !initialized) {
      rafId = 0;
      return;
    }
    rafId = window.requestAnimationFrame(frame);
    if (!lastTs) lastTs = ts;
    let dt = (ts - lastTs) / 1000;
    lastTs = ts;
    if (!(dt > 0)) dt = 0.016;
    if (dt > 0.05) dt = 0.034;
    update(dt);
    render(dt);
  }

  function startLoop() {
    if (rafId || paused || !initialized) return;
    lastTs = 0;
    rafId = window.requestAnimationFrame(frame);
  }

  function resize() {
    if (!canvas) return;
    W = Math.max(1, window.innerWidth);
    H = Math.max(1, window.innerHeight);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pw = Math.max(1, Math.round(W * dpr));
    const ph = Math.max(1, Math.round(H * dpr));
    canvas.width = pw;
    canvas.height = ph;
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    trailCanvas.width = pw;
    trailCanvas.height = ph;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    tctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.lineCap = 'round';
    tctx.lineCap = 'round';
  }

  function clear() {
    particles = [];
    rockets = [];
    flashes = [];
    smoke = [];
    if (trailCanvas && tctx) {
      tctx.save();
      tctx.setTransform(1, 0, 0, 1, 0, 0);
      tctx.clearRect(0, 0, trailCanvas.width, trailCanvas.height);
      tctx.restore();
    }
    if (ctx) ctx.clearRect(0, 0, W, H);
  }

  function setReduced(v) {
    reduced = !!v;
  }

  function setPaused(v) {
    paused = !!v;
    if (paused) {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    } else {
      startLoop();
      if (autoShow && !finaleActive) scheduleAuto(900);
    }
  }

  function init(o) {
    opts = o || {};
    reduced = !!opts.reducedMotion;
    canvas = document.getElementById('fx-canvas');
    if (!canvas) return;
    trailCanvas = document.createElement('canvas');
    ctx = canvas.getContext('2d', { alpha: true });
    tctx = trailCanvas.getContext('2d', { alpha: true });
    if (!ctx || !tctx) return;
    buildSprites();
    resize();
    window.addEventListener('resize', resize);
    initialized = true;
    startLoop();
  }

  SF.fireworks = {
    TYPES: TYPES,
    TYPE_NAMES: TYPE_NAMES,
    init: init,
    resize: resize,
    launchAt: function (x, y, type, power) {
      launchTo(x, y, type, power);
    },
    launchCenter: function (type, power) {
      launchTo(W * 0.5, H * 0.27, type, power || 1);
    },
    launchRandom: function (type) {
      launchTo(W * rand(0.22, 0.78), H * rand(0.14, 0.34), type, rand(0.9, 1.05));
    },
    burstAt: function (x, y, type, power) {
      explode(x, y, type, power || 1);
    },
    clear: clear,
    pickType: pickType,
    setAutoShow: setAutoShow,
    toggleAutoShow: toggleAutoShow,
    isAutoShow: function () {
      return autoShow;
    },
    startFinale: startFinale,
    stopFinale: stopFinale,
    isFinaleActive: isFinaleActive,
    setPaused: setPaused,
    setReduced: setReduced,
    getCanvas: function () {
      return canvas;
    },
    getParticleCount: function () {
      return particles.length;
    },
    getSize: function () {
      return { w: W, h: H, dpr: dpr };
    },
  };
})();
