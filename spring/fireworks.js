/* Hearth Lantern v3 — celebration canvas:
   morning pastel Confetti Pop / fireworks night fluffy blooms / persimmon-ingot rain.
   Pure 2D canvas + inline vectors, transparent-friendly for ?mode=overlay. */
(function () {
  'use strict';

  var SF = window.SF = window.SF || {};

  var TAU = Math.PI * 2;
  var NIGHT_COLORS = ['#FFE082', '#FF8A80', '#FFFDF7', '#B2DFDB'];
  var CONFETTI_COLORS = ['#FF9F91', '#F2CA6B', '#FFF4D2', '#9CD4C6'];
  var AUTO_KINDS = ['chrys', 'fluff', 'ring', 'double'];
  var MAX_PARTS = 1500;

  var canvas = null;
  var ctx = null;
  var viewW = 1280;
  var viewH = 800;
  var dpr = 1;
  var theme = 'morning';
  var autoShow = true;
  var reduced = false;
  var paused = false;
  var raf = null;
  var last = 0;
  var autoTimer = 0;
  var autoIndex = 0;

  var parts = [];
  var shells = [];
  var pending = [];
  var glowCache = {};
  var haloSpriteCache = {};

  function rand(a, b) { return a + Math.random() * (b - a); }
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

  function hexToRgb(hex) {
    var h = String(hex || '').replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16);
    if (isNaN(n)) return { r: 255, g: 224, b: 178 };
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }

  function makeGlowSprite(color, haloOnly) {
    var c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    var g = c.getContext('2d');
    var rgb = hexToRgb(color);
    var s = rgb.r + ',' + rgb.g + ',' + rgb.b;
    var grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    if (haloOnly) {
      grd.addColorStop(0, 'rgba(' + s + ',0.82)');
      grd.addColorStop(0.32, 'rgba(' + s + ',0.4)');
      grd.addColorStop(0.66, 'rgba(' + s + ',0.12)');
      grd.addColorStop(1, 'rgba(' + s + ',0)');
    } else {
      grd.addColorStop(0, 'rgba(255,255,255,0.98)');
      grd.addColorStop(0.16, 'rgba(' + s + ',0.95)');
      grd.addColorStop(0.4, 'rgba(' + s + ',0.44)');
      grd.addColorStop(0.7, 'rgba(' + s + ',0.11)');
      grd.addColorStop(1, 'rgba(' + s + ',0)');
    }
    g.fillStyle = grd;
    g.fillRect(0, 0, 64, 64);
    return c;
  }

  function glowSprite(color) {
    if (!glowCache[color]) glowCache[color] = makeGlowSprite(color, false);
    return glowCache[color];
  }

  function haloSprite(color) {
    if (!haloSpriteCache[color]) haloSpriteCache[color] = makeGlowSprite(color, true);
    return haloSpriteCache[color];
  }

  function addPart(p) {
    if (parts.length >= MAX_PARTS) parts.shift();
    if (p.age == null) p.age = 0;
    if (p.maxLife == null) p.maxLife = p.life;
    parts.push(p);
    return p;
  }

  function secondaryFor(color) {
    switch (color) {
      case '#FFE082': return '#FF8A80';
      case '#FF8A80': return '#FFFDF7';
      case '#FFFDF7': return '#B2DFDB';
      case '#B2DFDB': return '#FFE082';
      default: return '#FFFDF7';
    }
  }

  function pickKind() {
    return AUTO_KINDS[Math.floor(Math.random() * AUTO_KINDS.length)];
  }

  /* ---------------- Shells & fireworks blasts ---------------- */

  function spawnShell(tx, ty, color, opts) {
    opts = opts || {};
    var sw = viewW;
    var sh = viewH;
    var sx = tx + rand(-1, 1) * Math.min(150, sw * 0.12);
    if (sx < sw * 0.1) sx = sw * 0.1 + rand(0, 40);
    if (sx > sw * 0.9) sx = sw * 0.9 - rand(0, 40);
    shells.push({
      sx: sx,
      sy: sh + 14,
      tx: tx,
      ty: ty,
      x: sx,
      y: sh + 14,
      t: 0,
      dur: rand(0.62, 0.9),
      arc: rand(-1, 1) * Math.min(90, sw * 0.07),
      trail: [],
      color: color || pick(NIGHT_COLORS),
      kind: opts.kind || pickKind(),
      size: opts.size || 1
    });
    if (SF.audio && SF.audio.launch) SF.audio.launch();
    ensureLoop();
  }

  function addHalo(x, y, color, r0, maxR, life, strength) {
    addPart({
      kind: 'halo',
      x: x,
      y: y,
      vx: 0,
      vy: 0,
      g: 0,
      drag: 1,
      radius: r0,
      maxRadius: maxR,
      life: life,
      maxLife: life,
      color: color,
      strength: strength == null ? 0.5 : strength
    });
  }

  function explode(x, y, colorA, colorB, opts) {
    opts = opts || {};
    var scale = reduced ? 0.52 : 1;
    var kind = opts.kind || pickKind();
    var colA = colorA || pick(NIGHT_COLORS);
    var colB = colorB || secondaryFor(colA);
    var sizeMul = opts.size || 1;
    var i, ang, sp, col;

    /* gentle soft bloom halos — kept subtle so colors stay pastel, never whiteout */
    addHalo(x, y, colA, 8, 76 * sizeMul, 0.78, 0.42);
    addHalo(x, y, '#FFFDF7', 3, 14 * sizeMul, 0.18, 0.1);

    function addRay(angle, speed, rayCol, width, life, grav, drag, tail) {
      addPart({
        kind: 'streak',
        x: x,
        y: y,
        ox: x,
        oy: y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        g: grav,
        drag: drag,
        trailK: tail || rand(0.86, 0.95),
        bend: rand(-0.16, 0.16),
        life: life,
        maxLife: life,
        size: width * Math.sqrt(sizeMul),
        color: rayCol,
        alpha: 1,
        phase: Math.random() * TAU
      });
    }

    function addSoft(count, speedMin, speedMax, sizeMin, sizeMax, lifeMin, lifeMax, drag, useAccent) {
      var n = Math.max(4, Math.round(count * scale));
      for (var k = 0; k < n; k++) {
        var a = Math.random() * TAU;
        var s = rand(speedMin, speedMax);
        var softCol = (useAccent && Math.random() < 0.16) ? colB : colA;
        addPart({
          kind: 'spark',
          x: x,
          y: y,
          vx: Math.cos(a) * s,
          vy: Math.sin(a) * s,
          g: 28,
          drag: drag || 0.98,
          life: rand(lifeMin, lifeMax),
          maxLife: lifeMax,
          size: rand(sizeMin, sizeMax) * Math.sqrt(sizeMul),
          color: softCol,
          alpha: 1,
          phase: Math.random() * TAU,
          twinkle: rand(0.34, 0.66)
        });
      }
    }

    if (kind === 'fluff') {
      /* lush dandelion peony: dense warm petals from core to varied tips + soft inner fill */
      var nf = Math.max(20, Math.round(68 * scale));
      for (i = 0; i < nf; i++) {
        ang = (i / nf) * TAU + rand(-0.09, 0.09);
        addRay(ang, rand(128, 224), i % 6 === 0 ? colB : colA, rand(1.0, 1.55), rand(1.45, 2.05), 10, rand(0.975, 0.985), rand(0.86, 0.96));
      }
      var nf2 = Math.max(10, Math.round(34 * scale));
      for (i = 0; i < nf2; i++) {
        ang = (i / nf2) * TAU + rand(-0.16, 0.16) + 0.08;
        addRay(ang, rand(75, 130), i % 4 === 0 ? colB : colA, rand(0.9, 1.3), rand(1.2, 1.7), 8, 0.973, rand(0.8, 0.92));
      }
      addSoft(10, 44, 155, 0.9, 1.5, 0.9, 1.5, 0.976, true);
    } else if (kind === 'ring') {
      /* crisp crown: dense radial fan with shimmering core */
      var n = Math.max(16, Math.round(64 * scale));
      for (i = 0; i < n; i++) {
        ang = (i / n) * TAU + rand(-0.04, 0.04);
        addRay(ang, rand(160, 226), i % 6 === 0 ? colB : colA, rand(1.0, 1.5), rand(1.45, 1.95), 8, rand(0.976, 0.984), rand(0.87, 0.96));
      }
      var nr = Math.max(10, Math.round(34 * scale));
      for (i = 0; i < nr; i++) {
        ang = (i / nr) * TAU + rand(-0.14, 0.14) + 0.05;
        addRay(ang, rand(85, 135), i % 3 === 0 ? colB : colA, rand(0.9, 1.3), rand(1.2, 1.7), 8, 0.9735, rand(0.8, 0.92));
      }
      addSoft(9, 34, 110, 0.9, 1.5, 0.9, 1.5, 0.977, true);
    } else if (kind === 'double') {
      /* two-tier bloom: full outer rays + contrasting inner burst */
      var n1 = Math.max(14, Math.round(56 * scale));
      for (i = 0; i < n1; i++) {
        addRay((i / n1) * TAU + 0.04 + rand(-0.08, 0.08), rand(170, 230), colA, rand(1.0, 1.5), rand(1.5, 2.05), 10, rand(0.976, 0.984), rand(0.87, 0.96));
      }
      var n2 = Math.max(10, Math.round(40 * scale));
      for (i = 0; i < n2; i++) {
        addRay((i / n2) * TAU + 0.19 + rand(-0.1, 0.1), rand(100, 155), i % 4 === 0 ? colA : colB, rand(0.9, 1.35), rand(1.3, 1.8), 8, 0.976, rand(0.8, 0.92));
      }
      addSoft(8, 34, 95, 0.9, 1.5, 0.9, 1.5, 0.978, false);
    } else {
      /* chrysanthemum: graceful long trailing sprays from soft warm core */
      var n3 = Math.max(18, Math.round(68 * scale));
      for (i = 0; i < n3; i++) {
        ang = (i / n3) * TAU + rand(-0.18, 0.18);
        sp = 125 + Math.pow(Math.random(), 0.6) * 118;
        col = i % 6 === 0 ? colB : colA;
        addRay(ang, sp, col, rand(1.15, 1.75), rand(1.75, 2.35), 38, 0.985, rand(0.88, 0.97));
      }
      addSoft(9, 38, 115, 0.9, 1.5, 0.9, 1.5, 0.977, true);
    }

    /* slow twinkling glitter dust */
    var ng = Math.max(3, Math.round(6 * scale));
    for (i = 0; i < ng; i++) {
      var ga = Math.random() * TAU;
      var gs = rand(40, 120);
      addPart({
        kind: 'star',
        x: x,
        y: y,
        vx: Math.cos(ga) * gs,
        vy: Math.sin(ga) * gs,
        g: 22,
        drag: 0.972,
        life: rand(0.9, 1.5),
        maxLife: 1.5,
        size: rand(2.0, 3.4) * Math.sqrt(sizeMul),
        rot: Math.random() * TAU,
        vr: rand(-2, 2),
        color: i % 3 === 0 ? colB : '#FFE082',
        twinkle: true,
        phase: Math.random() * TAU
      });
    }

    if (SF.audio && SF.audio.boom) SF.audio.boom(0.85 * Math.min(1.2, sizeMul));
  }

  /* four airy upper-sky slots so bursts stay well spaced and never crowd the icons */
  var SKY_SLOTS = [
    [0.27, 0.37, 0.20, 0.32],
    [0.43, 0.52, 0.18, 0.30],
    [0.57, 0.67, 0.23, 0.35],
    [0.64, 0.74, 0.15, 0.25]
  ];

  function skySlot(i) {
    var s = SKY_SLOTS[i % SKY_SLOTS.length];
    return {
      x: viewW * rand(s[0], s[1]),
      y: viewH * rand(s[2], s[3]),
      minX: viewW * (s[0] - 0.035),
      maxX: viewW * (s[1] + 0.035),
      minY: viewH * (s[2] - 0.02),
      maxY: viewH * (s[3] + 0.02)
    };
  }

  function spawnAutoVolley() {
    if (viewW < 40 || viewH < 40) return;
    var i = autoIndex;
    autoIndex += 1;
    var slot = skySlot(i);
    spawnShell(slot.x, slot.y, NIGHT_COLORS[i % 4], {
      kind: AUTO_KINDS[(i + 1) % AUTO_KINDS.length]
    });
    if (Math.random() < 0.32) {
      pending.push({
        t: rand(0.36, 0.58),
        tx: Math.min(slot.maxX, Math.max(slot.minX, slot.x + rand(-72, 72))),
        ty: Math.min(slot.maxY, Math.max(slot.minY, slot.y + rand(-42, 42))),
        color: NIGHT_COLORS[(i + 1) % 4],
        kind: AUTO_KINDS[(i + 2) % AUTO_KINDS.length],
        size: 1
      });
    }
  }

  /* ---------------- Morning confetti pop ---------------- */

  function confettiBurst(x, y, opts) {
    opts = opts || {};
    var strength = opts.strength == null ? 1 : opts.strength;
    var scale = reduced ? 0.32 : Math.min(1.5, strength);
    var n = Math.max(8, Math.round(56 * scale));
    var stripN = Math.round(n * 0.7);
    var i, ang, sp, color;

    for (i = 0; i < n; i++) {
      var upward = Math.random() < 0.8;
      if (upward) {
        ang = -Math.PI / 2 + (Math.random() - 0.5) * 2.05;
        sp = rand(170, 590);
      } else {
        ang = Math.random() * TAU;
        sp = rand(90, 290);
      }
      if (i < stripN) {
        color = CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)];
        addPart({
          kind: 'strip',
          x: x,
          y: y,
          vx: Math.cos(ang) * sp,
          vy: Math.sin(ang) * sp,
          g: rand(500, 610),
          drag: 0.982,
          life: rand(1.65, 2.65),
          w: rand(6.5, 12),
          h: rand(13, 26),
          rot: Math.random() * TAU,
          vr: rand(-13, 13),
          phase: Math.random() * TAU,
          flutter: rand(6, 11),
          color: color
        });
      } else {
        color = Math.random() < 0.55 ? '#F2CA6B' : (Math.random() < 0.5 ? '#FF9F91' : '#FFE3A0');
        addPart({
          kind: 'star',
          x: x,
          y: y,
          vx: Math.cos(ang) * sp,
          vy: Math.sin(ang) * sp,
          g: rand(360, 480),
          drag: 0.976,
          life: rand(1.35, 2.15),
          size: rand(5.5, 11),
          rot: Math.random() * TAU,
          vr: rand(-7, 7),
          color: color
        });
      }
    }

    var specials = reduced ? 1 : Math.round(6 * Math.min(1.4, strength));
    for (i = 0; i < specials; i++) {
      var sAng = -Math.PI / 2 + (Math.random() - 0.5) * 1.9;
      var sSp = rand(220, 560);
      var isPersimmon = i % 2 === 0;
      addPart({
        kind: isPersimmon ? 'persimmon' : 'ingot',
        x: x,
        y: y,
        vx: Math.cos(sAng) * sSp,
        vy: Math.sin(sAng) * sSp,
        g: 560,
        drag: 0.986,
        life: rand(2.1, 2.8),
        size: rand(8, 13.5),
        rot: rand(-0.4, 0.4),
        vr: rand(-4.2, 4.2),
        color: isPersimmon ? '#FF9E45' : '#F3C65B'
      });
    }

    if (SF.audio && SF.audio.confetti) SF.audio.confetti(Math.min(1.2, 0.7 + 0.3 * strength));
    ensureLoop();
  }

  function goldSparkle(x, y) {
    var n = reduced ? 9 : 28;
    var i, ang, sp;
    for (i = 0; i < n; i++) {
      ang = -Math.PI / 2 + (Math.random() - 0.5) * 2.5;
      sp = rand(90, 370);
      if (i % 3 === 0) {
        addPart({
          kind: 'spark',
          x: x,
          y: y,
          vx: Math.cos(ang) * sp * 0.6,
          vy: Math.sin(ang) * sp * 0.6,
          g: 160,
          drag: 0.93,
          life: rand(0.5, 0.9),
          maxLife: 0.9,
          size: rand(1.6, 3.2),
          color: Math.random() < 0.5 ? '#FFE082' : '#FFF1B8',
          alpha: 1,
          twinkle: 0.8,
          phase: Math.random() * TAU
        });
      } else {
        addPart({
          kind: 'star',
          x: x,
          y: y,
          vx: Math.cos(ang) * sp,
          vy: Math.sin(ang) * sp,
          g: 330,
          drag: 0.978,
          life: rand(0.85, 1.4),
          size: rand(4.5, 9.5),
          rot: Math.random() * TAU,
          vr: rand(-8, 8),
          color: Math.random() < 0.6 ? '#FFE082' : '#FFFDF7'
        });
      }
    }
    ensureLoop();
  }

  /* ---------------- Sheep persimmon & ingot rain ---------------- */

  function sheepRain(cx, cy) {
    var w = viewW;
    var h = viewH;
    var burst = reduced ? 20 : 50;
    var i, ang, sp, kind, size, color;

    for (i = 0; i < burst; i++) {
      ang = -Math.PI / 2 + (Math.random() - 0.5) * 2.5;
      sp = rand(170, 690);
      var p = Math.random();
      if (p < 0.42) { kind = 'persimmon'; size = rand(9, 16); color = '#FF9E45'; }
      else if (p < 0.76) { kind = 'ingot'; size = rand(9, 16); color = '#F3C65B'; }
      else if (p < 0.92) { kind = 'star'; size = rand(6, 12); color = Math.random() < 0.6 ? '#F2CA6B' : '#FFE3A0'; }
      else { kind = 'strip'; size = 0; color = pick(CONFETTI_COLORS); }
      addPart({
        kind: kind,
        x: cx,
        y: cy,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp,
        g: kind === 'star' ? 360 : 500,
        drag: 0.98,
        life: rand(1.7, 2.8),
        size: size,
        w: rand(6, 11),
        h: rand(12, 24),
        rot: rand(-0.5, 0.5),
        vr: rand(-1, 1) * (kind === 'strip' ? 11 : 4),
        phase: Math.random() * TAU,
        flutter: rand(5, 10),
        color: color
      });
    }

    var rainN = reduced ? 26 : 96;
    for (i = 0; i < rainN; i++) {
      var rp = Math.random();
      var rk, rs, rc;
      if (rp < 0.3) { rk = 'persimmon'; rs = rand(13, 23); rc = '#FF9E45'; }
      else if (rp < 0.6) { rk = 'ingot'; rs = rand(12, 23); rc = '#F3C65B'; }
      else if (rp < 0.82) { rk = 'star'; rs = rand(7, 14); rc = Math.random() < 0.5 ? '#F2CA6B' : '#FFE3A0'; }
      else { rk = 'strip'; rs = 0; rc = pick(CONFETTI_COLORS); }
      addPart({
        kind: rk,
        rain: true,
        x: Math.random() * (w + 80) - 40,
        y: -30 - Math.random() * Math.max(200, h * 0.5),
        vx: rand(-1, 1) * 22,
        vy: rand(120, 275),
        g: rk === 'star' ? 55 : 92,
        drag: 0.998,
        sway: rand(22, 66),
        phase: Math.random() * TAU,
        life: rand(5.6, 7.4),
        maxLife: 7.4,
        size: rs,
        w: rand(6, 11),
        h: rand(12, 24),
        rot: Math.random() * TAU,
        vr: rand(-1, 1) * (rk === 'star' ? 5 : 2.6),
        flutter: rand(5, 9),
        color: rc,
        delay: rand(0, 0.8)
      });
    }

    if (SF.audio) {
      if (SF.audio.goldBurst) SF.audio.goldBurst();
      if (SF.audio.confetti) SF.audio.confetti(1.1);
    }
    ensureLoop();
  }

  /* ---------------- Vector shape drawing ---------------- */

  function roundRectPath(c, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  function drawStarShape(c, x, y, s, rot, color, alpha) {
    c.save();
    c.translate(x, y);
    c.rotate(rot);
    c.globalAlpha = alpha;
    c.fillStyle = color;
    c.beginPath();
    for (var i = 0; i < 8; i++) {
      var r = (i % 2 === 0) ? s : s * 0.34;
      var a = (i * Math.PI) / 4 - Math.PI / 2;
      var px = Math.cos(a) * r;
      var py = Math.sin(a) * r;
      if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
    }
    c.closePath();
    c.fill();
    c.restore();
  }

  function drawStripShape(c, p, alpha) {
    c.save();
    c.translate(p.x, p.y);
    c.rotate(p.rot);
    var fl = 0.28 + 0.72 * Math.abs(Math.cos((p.phase || 0) + p.age * (p.flutter || 8)));
    c.scale(1, fl);
    c.globalAlpha = alpha;
    c.fillStyle = p.color;
    roundRectPath(c, -p.w / 2, -p.h / 2, p.w, p.h, p.h * 0.3);
    c.fill();
    c.restore();
  }

  function drawPersimmon(c, p, alpha) {
    var s = p.size;
    c.save();
    c.translate(p.x, p.y);
    c.rotate(p.rot);
    c.globalAlpha = alpha;
    /* fruit body */
    c.fillStyle = '#FF9E45';
    c.beginPath();
    c.ellipse(0, s * 0.08, s, s * 0.86, 0, 0, TAU);
    c.fill();
    /* warm blush bottom */
    c.fillStyle = 'rgba(226, 110, 42, 0.34)';
    c.beginPath();
    c.ellipse(s * 0.16, s * 0.4, s * 0.7, s * 0.42, 0, 0, TAU);
    c.fill();
    /* soft highlight */
    c.fillStyle = 'rgba(255, 236, 204, 0.66)';
    c.beginPath();
    c.ellipse(-s * 0.34, -s * 0.16, s * 0.28, s * 0.18, -0.5, 0, TAU);
    c.fill();
    /* leafy calyx */
    c.fillStyle = '#7FA56B';
    for (var k = 0; k < 4; k++) {
      c.save();
      c.translate(0, -s * 0.68);
      c.rotate((k * Math.PI) / 2 + 0.38);
      c.beginPath();
      c.ellipse(0, -s * 0.16, s * 0.36, s * 0.16, 0, 0, TAU);
      c.fill();
      c.restore();
    }
    c.fillStyle = '#8A6A4A';
    roundRectPath(c, -s * 0.06, -s * 0.98, s * 0.12, s * 0.28, s * 0.05);
    c.fill();
    c.restore();
  }

  function drawIngot(c, p, alpha) {
    var w = p.size;
    var h = p.size * 0.8;
    c.save();
    c.translate(p.x, p.y);
    c.rotate(p.rot);
    c.globalAlpha = alpha;
    /* boat base */
    c.fillStyle = '#E3AD42';
    c.strokeStyle = 'rgba(150, 100, 30, 0.28)';
    c.lineWidth = Math.max(0.8, w * 0.05);
    c.beginPath();
    c.moveTo(-w, -h * 0.06);
    c.quadraticCurveTo(-w * 0.86, h * 0.62, -w * 0.42, h * 0.72);
    c.lineTo(w * 0.42, h * 0.72);
    c.quadraticCurveTo(w * 0.86, h * 0.62, w, -h * 0.06);
    c.quadraticCurveTo(w * 0.5, h * 0.16, 0, h * 0.08);
    c.quadraticCurveTo(-w * 0.5, h * 0.16, -w, -h * 0.06);
    c.closePath();
    c.fill();
    c.stroke();
    /* bright rim */
    c.fillStyle = '#F8D77E';
    c.beginPath();
    c.ellipse(0, -h * 0.06, w * 0.86, h * 0.26, 0, 0, TAU);
    c.fill();
    /* gold bump */
    c.fillStyle = '#FFE9A8';
    c.beginPath();
    c.ellipse(0, -h * 0.22, w * 0.44, h * 0.3, 0, 0, TAU);
    c.fill();
    /* gloss */
    c.fillStyle = 'rgba(255, 255, 255, 0.58)';
    c.beginPath();
    c.ellipse(-w * 0.18, -h * 0.34, w * 0.16, h * 0.09, -0.3, 0, TAU);
    c.fill();
    c.restore();
  }

  /* ---------------- Update & render ---------------- */

  function maybeAuto(dt) {
    var i;
    for (i = pending.length - 1; i >= 0; i--) {
      pending[i].t -= dt;
      if (pending[i].t <= 0) {
        var q = pending[i];
        pending.splice(i, 1);
            if (shells.length < 6) spawnShell(q.tx, q.ty, q.color, { kind: q.kind, size: q.size });
      }
    }
    if (theme !== 'fireworks' || !autoShow || reduced) return;
    autoTimer -= dt;
    if (autoTimer <= 0) {
      if (shells.length + pending.length < 3) {
        spawnAutoVolley();
        autoTimer = rand(1.9, 2.6);
      } else {
        autoTimer = 0.55;
      }
    }
  }

  function update(dt) {
    maybeAuto(dt);

    var i, p;
    for (i = parts.length - 1; i >= 0; i--) {
      p = parts[i];
      if (p.delay > 0) {
        p.delay -= dt;
        if (p.delay > 0) continue;
      }
      p.age += dt;
      p.life -= dt;
      if (p.kind === 'halo') {
        p.radius += (p.maxRadius - p.radius) * Math.min(1, dt * 5.2);
      } else {
        var d = Math.pow(p.drag == null ? 1 : p.drag, dt * 60);
        p.vx *= d;
        p.vy *= d;
        p.vy += (p.g || 0) * dt;
        if (p.rain) {
          p.x += (p.vx + Math.sin(p.phase + p.age * 2.3) * p.sway) * dt;
        } else {
          p.x += p.vx * dt;
        }
        p.y += p.vy * dt;
        if (p.vr) p.rot += p.vr * dt;
        if (p.y > viewH + 110 || p.x < -150 || p.x > viewW + 150) p.life = 0;
      }
      if (p.life <= 0) parts.splice(i, 1);
    }

    for (i = shells.length - 1; i >= 0; i--) {
      var s = shells[i];
      s.t += dt;
      var pr = Math.min(1, s.t / s.dur);
      var e = 1 - Math.pow(1 - pr, 2.2);
      s.x = s.sx + (s.tx - s.sx) * e + Math.sin(pr * Math.PI) * s.arc;
      s.y = s.sy + (s.ty - s.sy) * e;
      s.trail.push([s.x, s.y]);
      if (s.trail.length > 20) s.trail.shift();
      if (pr < 0.94 && Math.random() < 0.3) {
        addPart({
          kind: 'spark',
          x: s.x,
          y: s.y + 5,
          vx: rand(-1, 1) * 24,
          vy: rand(26, 64),
          g: 22,
          drag: 0.95,
          life: rand(0.28, 0.5),
          maxLife: 0.5,
          size: rand(1.0, 1.7),
          color: s.color,
          alpha: 1,
          twinkle: 0.7,
          phase: Math.random() * TAU
        });
      }
      if (pr >= 1) {
        var tx = s.tx;
        var ty = s.ty;
        var col = s.color;
        var kind = s.kind;
        var sz = s.size;
        shells.splice(i, 1);
        explode(tx, ty, col, secondaryFor(col), { kind: kind, size: sz });
      }
    }
  }

  function render() {
    if (!ctx) return;
    ctx.clearRect(0, 0, viewW, viewH);

    var i, p;

    /* ---- Crisp color-true filaments first (normal blend) so additive glow layers on top ---- */
    ctx.save();
    ctx.lineCap = 'round';
    for (i = 0; i < parts.length; i++) {
      p = parts[i];
      if (p.kind !== 'streak' || p.delay > 0) continue;
      var fsr = p.life / p.maxLife;
      var fsa = fsr < 0.42 ? fsr / 0.42 : 1;
      if (fsa <= 0.01) continue;
      var ftk = p.trailK || 0.5;
      var fdx = p.x - p.ox;
      var fdy = p.y - p.oy;
      var ftailX = p.ox + fdx * (1 - ftk);
      var ftailY = p.oy + fdy * (1 - ftk);
      var fbend = p.bend || 0;
      var fcf = (1 - ftk) + ftk * 0.62;
      var fmx = fdx * fcf;
      var fmy = fdy * fcf;
      var fcs = Math.cos(fbend);
      var fsn = Math.sin(fbend);
      var fctrlX = p.ox + fmx * fcs - fmy * fsn;
      var fctrlY = p.oy + fmx * fsn + fmy * fcs;
      ctx.globalAlpha = fsa * 0.52;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = Math.max(1.0, p.size * 1.02);
      ctx.beginPath();
      ctx.moveTo(ftailX, ftailY);
      ctx.quadraticCurveTo(fctrlX, fctrlY, p.x, p.y);
      ctx.stroke();
    }
    ctx.restore();

    /* ---- Night luminous pass (additive, transparent-safe) ---- */
    var hasLuminous = shells.length > 0;
    if (!hasLuminous) {
      for (i = 0; i < parts.length; i++) {
        var k = parts[i].kind;
        if (k === 'halo' || k === 'spark' || k === 'streak') { hasLuminous = true; break; }
      }
    }

    if (hasLuminous) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';

      for (i = 0; i < parts.length; i++) {
        p = parts[i];
        if (p.kind === 'halo') {
          var hr = p.life / p.maxLife;
          if (hr <= 0) continue;
          ctx.globalAlpha = Math.pow(hr, 1.7) * (p.strength == null ? 0.46 : p.strength);
          var hs = haloSprite(p.color);
          var hrad = p.radius * 1.35;
          ctx.drawImage(hs, p.x - hrad, p.y - hrad, hrad * 2, hrad * 2);
        } else if (p.kind === 'streak') {
          if (p.delay > 0) continue;
          var sr = p.life / p.maxLife;
          var sa = sr < 0.42 ? sr / 0.42 : 1;
          if (sa <= 0) continue;
          var tk = p.trailK || 0.5;
          var mdx = p.x - p.ox;
          var mdy = p.y - p.oy;
          var tailX = p.ox + mdx * (1 - tk);
          var tailY = p.oy + mdy * (1 - tk);
          var mbend = p.bend || 0;
          var mcf = (1 - tk) + tk * 0.62;
          var mmx = mdx * mcf;
          var mmy = mdy * mcf;
          var mcs = Math.cos(mbend);
          var msn = Math.sin(mbend);
          var mctrlX = p.ox + mmx * mcs - mmy * msn;
          var mctrlY = p.oy + mmx * msn + mmy * mcs;
          ctx.strokeStyle = p.color;
          /* soft luminous bloom: wide airy halo + tighter bright core stroke */
          ctx.beginPath();
          ctx.moveTo(tailX, tailY);
          ctx.quadraticCurveTo(mctrlX, mctrlY, p.x, p.y);
          ctx.globalAlpha = sa * 0.2;
          ctx.lineWidth = p.size * 4.4 + 1.4;
          ctx.stroke();
          ctx.globalAlpha = sa * 0.46;
          ctx.lineWidth = p.size * 1.9 + 0.4;
          ctx.stroke();
          var sp2 = glowSprite(p.color);
          var r2 = p.size * 2.5;
          ctx.globalAlpha = sa * 0.68;
          ctx.drawImage(sp2, p.x - r2, p.y - r2, r2 * 2, r2 * 2);
        } else if (p.kind === 'spark') {
          if (p.delay > 0) continue;
          var pr2 = p.life / p.maxLife;
          var pa = pr2 < 0.4 ? pr2 / 0.4 : 1;
          if (pa <= 0) continue;
          if (p.twinkle) {
            pa *= 1 - p.twinkle * 0.38 * (0.5 + 0.5 * Math.sin(p.phase + p.age * 9));
          }
          if (pa <= 0.01) continue;
          var gs = glowSprite(p.color);
          var rad = p.size * 2.9;
          ctx.globalAlpha = pa * 0.74;
          ctx.drawImage(gs, p.x - rad, p.y - rad, rad * 2, rad * 2);
        }
      }

      /* shells: comet trails */
      for (i = 0; i < shells.length; i++) {
        var s = shells[i];
        var tr = s.trail;
        if (tr.length > 1) {
          for (var j = 1; j < tr.length; j++) {
            var seg = j / tr.length;
            ctx.globalAlpha = seg * 0.68;
            ctx.strokeStyle = s.color;
            ctx.lineWidth = 0.85 + seg * 1.7;
            ctx.beginPath();
            ctx.moveTo(tr[j - 1][0], tr[j - 1][1]);
            ctx.lineTo(tr[j][0], tr[j][1]);
            ctx.stroke();
          }
        }
        var spr = glowSprite(s.color);
        var headR = 11;
        ctx.globalAlpha = 0.9;
        ctx.drawImage(spr, s.x - headR, s.y - headR, headR * 2, headR * 2);
        ctx.globalAlpha = 0.85;
        ctx.drawImage(glowSprite('#FFFDF7'), s.x - 4, s.y - 4, 8, 8);
      }

      ctx.restore();
    }

    /* ---- Vector pass (confetti, persimmons, ingots, stars) ---- */
    for (i = 0; i < parts.length; i++) {
      p = parts[i];
      if (p.kind === 'halo' || p.kind === 'spark' || p.kind === 'streak') continue;
      if (p.delay > 0) continue;
      var ratio = p.life / p.maxLife;
      if (ratio <= 0) continue;
      var alpha = ratio < 0.28 ? ratio / 0.28 : 1;
      if (p.rain) {
        var edge = Math.min(1, Math.max(0, (viewH + 34 - p.y) / 90));
        alpha *= edge;
        if (alpha <= 0) continue;
      }
      if (p.kind === 'strip') {
        drawStripShape(ctx, p, alpha);
      } else if (p.kind === 'star') {
        var sa2 = alpha;
        if (p.twinkle) sa2 *= 0.55 + 0.45 * Math.sin(p.phase + p.age * 8);
        if (sa2 <= 0.02) continue;
        drawStarShape(ctx, p.x, p.y, p.size, p.rot, p.color, sa2);
      } else if (p.kind === 'persimmon') {
        drawPersimmon(ctx, p, alpha);
      } else if (p.kind === 'ingot') {
        drawIngot(ctx, p, alpha);
      }
    }
  }

  function shouldRun() {
    if (paused) return false;
    if (parts.length > 0 || shells.length > 0 || pending.length > 0) return true;
    if (theme === 'fireworks' && autoShow && !reduced) return true;
    return false;
  }

  var inFrame = false;

  function ensureLoop() {
    if (paused || inFrame || raf != null || !ctx) return;
    if (!shouldRun()) return;
    last = performance.now();
    raf = window.requestAnimationFrame(frame);
  }

  function frame(now) {
    raf = null;
    if (paused || !ctx) return;
    inFrame = true;
    var dt = Math.min(0.034, Math.max(0.001, (now - last) / 1000));
    last = now;
    update(dt);
    render();
    inFrame = false;
    if (shouldRun()) {
      raf = window.requestAnimationFrame(frame);
    } else {
      ctx.clearRect(0, 0, viewW, viewH);
    }
  }

  function resize() {
    if (!canvas) return;
    viewW = Math.max(1, window.innerWidth || 1280);
    viewH = Math.max(1, window.innerHeight || 800);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(viewW * dpr);
    canvas.height = Math.round(viewH * dpr);
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function init(el) {
    canvas = el || document.getElementById('fx-canvas');
    if (!canvas) return;
    ctx = canvas.getContext('2d');
    if (!ctx) return;
    resize();
    window.addEventListener('resize', resize);
  }

  function clear() {
    parts.length = 0;
    shells.length = 0;
    pending.length = 0;
    if (ctx) ctx.clearRect(0, 0, viewW, viewH);
  }

  function setTheme(name) {
    theme = name === 'fireworks' ? 'fireworks' : 'morning';
    pending.length = 0;
    shells.length = 0;
    if (theme === 'fireworks') {
      autoTimer = 0.4;
      ensureLoop();
    }
  }

  function setAutoShow(on) {
    autoShow = !!on;
    if (autoShow && theme === 'fireworks' && !reduced) {
      if (autoTimer <= 0 || autoTimer > 2) autoTimer = 0.45;
      ensureLoop();
    }
  }

  function setReduced(on) {
    reduced = !!on;
    if (reduced) {
      pending.length = 0;
      autoTimer = 0;
    } else if (theme === 'fireworks') {
      autoTimer = 0.5;
    }
    ensureLoop();
  }

  function setPaused(on) {
    paused = !!on;
    if (paused) {
      if (raf != null) {
        window.cancelAnimationFrame(raf);
        raf = null;
      }
    } else {
      ensureLoop();
    }
  }

  /* manual volley into the open upper sky */
  function volley() {
    if (viewW < 40 || viewH < 40) return;
    var i = autoIndex;
    autoIndex += 1;
    var slot = skySlot(i);
    spawnShell(slot.x, slot.y, NIGHT_COLORS[i % 4], {
      kind: AUTO_KINDS[(i + 1) % AUTO_KINDS.length]
    });
    if (Math.random() < 0.38) {
      pending.push({
        t: rand(0.36, 0.58),
        tx: Math.min(slot.maxX, Math.max(slot.minX, slot.x + rand(-72, 72))),
        ty: Math.min(slot.maxY, Math.max(slot.minY, slot.y + rand(-42, 42))),
        color: NIGHT_COLORS[(i + 1) % 4],
        kind: AUTO_KINDS[(i + 2) % AUTO_KINDS.length],
        size: 1
      });
    }
    ensureLoop();
  }

  /* manual firework launched to a specific sky point */
  function fireworkAt(x, y) {
    if (viewW < 40 || viewH < 40) return;
    autoIndex += 1;
    var tx = Math.min(viewW - 24, Math.max(24, x));
    var ty = Math.min(viewH * 0.72, Math.max(viewH * 0.13, y));
    spawnShell(tx, ty, NIGHT_COLORS[autoIndex % 4], { kind: pickKind(), size: 1 });
  }

  SF.fireworks = {
    init: init,
    resize: resize,
    setTheme: setTheme,
    setAutoShow: setAutoShow,
    setReduced: setReduced,
    setPaused: setPaused,
    clear: clear,
    confettiBurst: confettiBurst,
    fireworkAt: fireworkAt,
    volley: volley,
    sheepRain: sheepRain,
    goldSparkle: goldSparkle,
    getAutoShow: function () { return autoShow; },
    getActiveCount: function () { return parts.length + shells.length; }
  };
})();
