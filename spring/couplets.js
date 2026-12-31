/* ============================================================================
   春联与窗花 · Spring Couplets & Window Flowers
   v2 “檐下春声 · 留白器物学” — procedural irregular gold-leaf Xuan paper,
   slim cardstock strips, fine-line geometric medallions, drag / snap / Fu flip.
   Orientation: 上联 hangs on the viewer's RIGHT (traditional right → left).
   ========================================================================== */
(function () {
  'use strict';

  const SF = (window.SF = window.SF || {});

  const PRESETS = [
    {
      name: '温暖治愈',
      lintel: '春宵暖灯',
      upper: '灯火可亲岁岁安',
      lower: '山河无恙年年暖',
      fu: '福',
    },
    {
      name: '独立开发者',
      lintel: 'Bug清零',
      upper: '代码无错上线稳',
      lower: '需求靠谱收款顺',
      fu: '顺',
    },
    {
      name: '2027 丁未羊年',
      lintel: '三阳开泰',
      upper: '瑞雪轻拂辞旧岁',
      lower: '吉羊含春启新程',
      fu: '春',
    },
    {
      name: '经典雅致',
      lintel: '万象更新',
      upper: '爆竹声中一岁除',
      lower: '春风送暖入屠苏',
      fu: '福',
    },
    {
      name: '慢节奏生活',
      lintel: '平安喜乐',
      upper: '三餐烟火暖四季',
      lower: '万物温柔顺我意',
      fu: '安',
    },
    {
      name: '发财好运',
      lintel: '鸿运当头',
      upper: '门迎百福财源广',
      lower: '户纳千祥喜事多',
      fu: '财',
    },
  ];

  const DEFAULTS = {
    preset: 0,
    lintel: PRESETS[0].lintel,
    upper: PRESETS[0].upper,
    lower: PRESETS[0].lower,
    fu: '福',
    palette: 'vermilion',
    ink: 'gold',
    visible: true,
    fuInverted: false,
    pos: null,
  };

  /* Home positions — generous centre breathing space, asym corners quiet */
  const SLOTS = {
    lintel: { x: 50, y: 9.8 },
    upper: { x: 68.4, y: 45.5 },
    lower: { x: 31.6, y: 45.5 },
    fu: { x: 50, y: 39.5 },
    flowerL: { x: 21.5, y: 20.5 },
    flowerR: { x: 78.5, y: 20.5 },
  };

  const PIECE_IDS = ['lintel', 'upper', 'lower', 'fu', 'flowerL', 'flowerR'];
  const TEXT_IDS = ['lintel', 'upper', 'lower', 'fu'];
  const SNAP_RADIUS = 112;
  const PALETTES = ['vermilion', 'crimson', 'cream'];
  const INKS = ['gold', 'ink'];

  let layer = null;
  let state = null;
  let onChange = null;
  let pieces = {};      // id -> element
  let drag = null;
  let texCache = new Map();
  let resizeTimer = 0;
  let started = false;
  let flipTimer = 0;

  /* ------------------------------ helpers ------------------------------ */

  function cloneState(s) {
    return {
      preset: s.preset,
      lintel: s.lintel,
      upper: s.upper,
      lower: s.lower,
      fu: s.fu,
      palette: s.palette,
      ink: s.ink,
      visible: !!s.visible,
      fuInverted: !!s.fuInverted,
      pos: clonePos(s.pos),
    };
  }

  function clonePos(pos) {
    const out = {};
    PIECE_IDS.forEach(function (id) {
      const p = pos && pos[id] ? pos[id] : SLOTS[id];
      out[id] = { x: num(p.x, SLOTS[id].x), y: num(p.y, SLOTS[id].y) };
    });
    return out;
  }

  function num(v, fallback) {
    const n = Number(v);
    return isFinite(n) ? n : fallback;
  }

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function homePos() {
    const pos = {};
    PIECE_IDS.forEach(function (id) { pos[id] = { x: SLOTS[id].x, y: SLOTS[id].y }; });
    return pos;
  }

  function normalizeState(raw) {
    const s = {
      preset: typeof DEFAULTS.preset === 'number' ? DEFAULTS.preset : 0,
      lintel: DEFAULTS.lintel,
      upper: DEFAULTS.upper,
      lower: DEFAULTS.lower,
      fu: DEFAULTS.fu,
      palette: DEFAULTS.palette,
      ink: DEFAULTS.ink,
      visible: true,
      fuInverted: false,
      pos: homePos(),
    };
    if (!raw || typeof raw !== 'object') return s;
    if (typeof raw.lintel === 'string') s.lintel = raw.lintel;
    if (typeof raw.upper === 'string') s.upper = raw.upper;
    if (typeof raw.lower === 'string') s.lower = raw.lower;
    if (typeof raw.fu === 'string' && raw.fu.trim()) s.fu = Array.from(raw.fu.trim())[0];
    if (PALETTES.indexOf(raw.palette) >= 0) s.palette = raw.palette;
    if (INKS.indexOf(raw.ink) >= 0) s.ink = raw.ink;
    if (typeof raw.visible === 'boolean') s.visible = raw.visible;
    if (typeof raw.fuInverted === 'boolean') s.fuInverted = raw.fuInverted;
    if (raw.pos && typeof raw.pos === 'object') {
      PIECE_IDS.forEach(function (id) {
        const p = raw.pos[id];
        if (p && typeof p === 'object') {
          s.pos[id] = { x: clamp(num(p.x, SLOTS[id].x), 2, 98), y: clamp(num(p.y, SLOTS[id].y), 3, 97) };
        }
      });
    }
    if (typeof raw.preset === 'number') s.preset = raw.preset;
    return s;
  }

  function emit() {
    if (typeof onChange === 'function') {
      try { onChange(cloneState(state)); } catch (err) { /* keep UI alive */ }
    }
  }

  /* ------------------------- procedural textures ------------------------ */

  function hashStr(str) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* Layered Xuan paper fibres + irregular polygonal gold-leaf shards. */
  function buildLeafTexture(id, w, h, palette) {
    const cream = palette === 'cream';
    const key = id + '|' + palette + '|' + Math.round(w) + 'x' + Math.round(h);
    if (texCache.has(key)) return texCache.get(key);

    const dpr = 2;
    const cw = Math.max(8, Math.round(w * dpr));
    const ch = Math.max(8, Math.round(h * dpr));
    const cvs = document.createElement('canvas');
    cvs.width = cw;
    cvs.height = ch;
    const ctx = cvs.getContext('2d');
    if (!ctx) return null;
    ctx.scale(dpr, dpr);

    const seed = hashStr(id + '|' + palette + '|' + Math.round(w) + 'x' + Math.round(h));
    const rnd = mulberry32(seed);

    /* subtle Xuan paper fibres */
    const fibreCount = Math.min(260, Math.max(36, Math.round((w * h) / 150)));
    for (let i = 0; i < fibreCount; i++) {
      const x0 = rnd() * w;
      const y0 = rnd() * h;
      const len = 5 + rnd() * 16;
      const ang = rnd() * Math.PI;
      const bend = (rnd() - 0.5) * 5;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(
        x0 + Math.cos(ang) * len * 0.5 + bend,
        y0 + Math.sin(ang) * len * 0.5 - bend,
        x0 + Math.cos(ang) * len,
        y0 + Math.sin(ang) * len
      );
      ctx.strokeStyle = cream ? 'rgba(118, 84, 46, 0.055)' : 'rgba(255, 228, 190, 0.055)';
      ctx.lineWidth = 0.55;
      ctx.stroke();
    }

    /* irregular gold-leaf flecks: 50-90 per piece */
    const fleckCount = clamp(Math.round((w * h) / 300), 50, 90);
    const golds = cream
      ? ['#C79A4B', '#E0C077', '#B88A3B']
      : ['#D9B66B', '#F0D48C', '#E8C77F'];

    for (let i = 0; i < fleckCount; i++) {
      const cx = 2 + rnd() * Math.max(1, w - 4);
      const cy = 2 + rnd() * Math.max(1, h - 4);
      const r = 1 + rnd() * 3.4;
      const squash = 0.55 + rnd() * 0.45;
      const rot = rnd() * Math.PI * 2;
      const sides = 4 + Math.floor(rnd() * 3); // 4-6 vertices
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);
      ctx.beginPath();
      for (let k = 0; k < sides; k++) {
        const a = (k / sides) * Math.PI * 2;
        const rr = r * (0.62 + rnd() * 0.55);
        const px = Math.cos(a) * rr;
        const py = Math.sin(a) * rr * squash;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = golds[Math.floor(rnd() * golds.length)];
      ctx.globalAlpha = 0.22 + rnd() * 0.5; // 0.22-0.72
      ctx.fill();
      ctx.restore();
    }

    /* a few slightly larger, softer leaf flakes for depth */
    const bigCount = cream ? 4 : 5;
    for (let i = 0; i < bigCount; i++) {
      const cx = 6 + rnd() * Math.max(1, w - 12);
      const cy = 4 + rnd() * Math.max(1, h - 8);
      const r = 3.4 + rnd() * 1.1;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rnd() * Math.PI * 2);
      ctx.beginPath();
      ctx.moveTo(-r, 0);
      ctx.lineTo(-r * 0.2, -r * 0.62);
      ctx.lineTo(r * 1.05, -r * 0.08);
      ctx.lineTo(r * 0.24, r * 0.58);
      ctx.closePath();
      ctx.fillStyle = golds[Math.floor(rnd() * golds.length)];
      ctx.globalAlpha = 0.35 + rnd() * 0.28;
      ctx.fill();
      ctx.restore();
    }

    let url = '';
    try { url = cvs.toDataURL('image/png'); } catch (err) { url = ''; }
    const out = { url: url };
    texCache.set(key, out);
    return out;
  }

  function fitCalli(id, text) {
    if (TEXT_IDS.indexOf(id) < 0) return;
    const el = pieces[id];
    if (!el) return;
    const chars = Array.from(text || '');
    const n = Math.max(1, chars.length);
    if (id === 'fu') {
      const size = el.clientWidth || 84;
      const span = el.querySelector('.fu-char');
      if (span) span.style.setProperty('--fs', Math.round(size * 0.44) + 'px');
      return;
    }
    const w = el.clientWidth;
    const h = el.clientHeight;
    if (!w || !h) return;
    let fs;
    if (id === 'lintel') {
      fs = Math.min(h * 0.52, (w * 0.84) / (n * 1.18), 34);
    } else {
      fs = Math.min(w * 0.62, (h * 0.86) / (n * 1.4), 36);
    }
    fs = Math.max(10, fs);
    const span = el.querySelector('.calli');
    if (span) span.style.setProperty('--fs', fs.toFixed(2) + 'px');
  }

  function applyLeafTexture(id) {
    const el = pieces[id];
    if (!el || id === 'flowerL' || id === 'flowerR') return;
    const w = el.clientWidth;
    const h = el.clientHeight;
    if (!w || !h) return;
    const tex = buildLeafTexture(id, w, h, state.palette);
    if (tex && tex.url) el.style.setProperty('--gold-leaf', 'url("' + tex.url + '")');
    else el.style.setProperty('--gold-leaf', 'none');
  }

  function applyAllTextures() {
    TEXT_IDS.forEach(applyLeafTexture);
    TEXT_IDS.forEach(function (id) { fitCalli(id, state[id]); });
  }

  /* ---------------------- fine-line window flowers ---------------------- */

  function windowFlowerSvg(variant) {
    const reps = (count, offset) => {
      let out = '';
      for (let i = 0; i < count; i++) {
        const a = offset + (360 / count) * i;
        out += '<g transform="rotate(' + a.toFixed(2) + ' 60 60)">';
        if (variant === 0) {
          out += '<path d="M60 9 C 67.5 25, 67.5 38, 60 48 C 52.5 38, 52.5 25, 60 9 Z"/>';
          out += '<path d="M60 19 L63.4 27.5 L60 35 L56.6 27.5 Z"/>';
          out += '<circle cx="60" cy="53" r="1.2" fill="currentColor" stroke="none"/>';
        } else {
          out += '<path d="M60 13 C 69 29, 68 42, 60 51 C 52 42, 51 29, 60 13 Z"/>';
          out += '<path d="M60 23 C 64.5 32, 64 40, 60 46 C 56 40, 55.5 32, 60 23 Z"/>';
          out += '<line x1="60" y1="6" x2="60" y2="13"/>';
        }
        out += '</g>';
      }
      return out;
    };
    const ticks = (() => {
      let t = '';
      const count = variant === 0 ? 16 : 24;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        const r1 = variant === 0 ? 46.5 : 45.5;
        const r2 = 50;
        t += '<line x1="' + (60 + Math.cos(a) * r1).toFixed(2) + '" y1="' + (60 + Math.sin(a) * r1).toFixed(2) +
          '" x2="' + (60 + Math.cos(a) * r2).toFixed(2) + '" y2="' + (60 + Math.sin(a) * r2).toFixed(2) + '"/>';
      }
      return t;
    })();

    let inner = '';
    if (variant === 0) {
      inner =
        '<circle cx="60" cy="60" r="19"/>' +
        '<rect x="49" y="49" width="22" height="22" transform="rotate(45 60 60)"/>' +
        '<circle cx="60" cy="60" r="3.2" fill="currentColor" stroke="none"/>' +
        '<circle cx="60" cy="60" r="7.5"/>' +
        reps(8, 0) + reps(8, 22.5);
    } else {
      inner =
        '<circle cx="60" cy="60" r="20"/>' +
        '<rect x="32" y="32" width="56" height="56"/>' +
        '<rect x="32" y="32" width="56" height="56" transform="rotate(45 60 60)"/>' +
        '<circle cx="60" cy="60" r="9"/>' +
        '<rect x="56" y="56" width="8" height="8" transform="rotate(45 60 60)" fill="currentColor" stroke="none"/>' +
        reps(8, 0) + reps(8, 22.5);
    }

    return (
      '<svg class="flower-svg" viewBox="0 0 120 120" aria-hidden="true" focusable="false">' +
        '<g fill="none" stroke="currentColor" stroke-width="0.9" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke">' +
          '<circle cx="60" cy="60" r="55"/>' +
          '<circle cx="60" cy="60" r="50.4"/>' +
          '<circle cx="60" cy="60" r="51.6" stroke-width="0.5" stroke-dasharray="1 4.2"/>' +
          ticks +
          inner +
        '</g>' +
      '</svg>'
    );
  }

  /* ------------------------------ DOM build ------------------------------ */

  function cornersHtml() {
    return (
      '<i class="paper-corner c-tl"></i>' +
      '<i class="paper-corner c-tr"></i>' +
      '<i class="paper-corner c-bl"></i>' +
      '<i class="paper-corner c-br"></i>'
    );
  }

  function buildPieces() {
    layer.innerHTML = '';
    pieces = {};

    /* window-flower watermarks first */
    ['flowerL', 'flowerR'].forEach(function (id, i) {
      const el = document.createElement('div');
      el.className = 'couplet-piece piece-' + id;
      el.dataset.piece = id;
      el.setAttribute('role', 'button');
      el.setAttribute('tabindex', '0');
      el.setAttribute('aria-label', '窗花 · 细线团花，可拖动');
      el.innerHTML = '<div class="flower-wrap">' + windowFlowerSvg(i) + '</div>';
      layer.appendChild(el);
      pieces[id] = el;
      bindPiece(el, id);
    });

    /* vertical couplets */
    ['upper', 'lower'].forEach(function (id) {
      const el = document.createElement('div');
      el.className = 'couplet-piece piece-' + id;
      el.dataset.piece = id;
      el.setAttribute('role', 'button');
      el.setAttribute('tabindex', '0');
      el.setAttribute('aria-label', (id === 'upper' ? '上联' : '下联') + '，可拖动摆放');
      el.innerHTML =
        '<div class="paper-surface">' +
          '<i class="paper-grain"></i>' +
          cornersHtml() +
          '<span class="calli calli-v"></span>' +
        '</div>';
      layer.appendChild(el);
      pieces[id] = el;
      bindPiece(el, id);
    });

    /* horizontal lintel */
    (function () {
      const el = document.createElement('div');
      el.className = 'couplet-piece piece-lintel';
      el.dataset.piece = 'lintel';
      el.setAttribute('role', 'button');
      el.setAttribute('tabindex', '0');
      el.setAttribute('aria-label', '横批，可拖动摆放');
      el.innerHTML =
        '<div class="paper-surface">' +
          '<i class="paper-grain"></i>' +
          cornersHtml() +
          '<span class="calli calli-h"></span>' +
        '</div>';
      layer.appendChild(el);
      pieces.lintel = el;
      bindPiece(el, 'lintel');
    })();

    /* diamond Fu */
    (function () {
      const el = document.createElement('div');
      el.className = 'couplet-piece piece-fu';
      el.dataset.piece = 'fu';
      el.setAttribute('role', 'button');
      el.setAttribute('tabindex', '0');
      el.setAttribute('aria-label', '福字，可拖动；双击翻面');
      el.innerHTML =
        '<div class="fu-diamond">' +
          '<i class="fu-mark tl"></i><i class="fu-mark tr"></i>' +
          '<i class="fu-mark bl"></i><i class="fu-mark br"></i>' +
        '</div>' +
        '<span class="fu-char"></span>';
      layer.appendChild(el);
      pieces.fu = el;
      bindPiece(el, 'fu');
      el.addEventListener('dblclick', function (e) {
        e.preventDefault();
        e.stopPropagation();
        toggleFuInverted(true);
      });
    })();
  }

  function applyStateToDom() {
    layer.dataset.palette = state.palette;
    layer.dataset.ink = state.ink;

    TEXT_IDS.forEach(function (id) {
      const el = pieces[id];
      if (!el) return;
      const text = state[id] || '';
      if (id === 'fu') {
        const span = el.querySelector('.fu-char');
        if (span) span.textContent = text || DEFAULTS.fu;
        el.classList.toggle('inverted', !!state.fuInverted);
      } else {
        const span = el.querySelector('.calli');
        if (span) span.textContent = text;
      }
    });

    PIECE_IDS.forEach(function (id) {
      const el = pieces[id];
      if (!el) return;
      const p = state.pos[id] || SLOTS[id];
      el.style.left = p.x + '%';
      el.style.top = p.y + '%';
      el.classList.toggle('is-hidden', !state.visible);
      el.setAttribute('aria-hidden', state.visible ? 'false' : 'true');
      el.setAttribute('tabindex', state.visible ? '0' : '-1');
    });

    TEXT_IDS.forEach(function (id) { fitCalli(id, state[id]); });
    applyAllTextures();
  }

  /* ---------------------------- interactions ---------------------------- */

  function bindPiece(el, id) {
    el.addEventListener('pointerdown', function (e) {
      if (!state.visible) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      drag = {
        id: id,
        el: el,
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        startPos: { x: state.pos[id].x, y: state.pos[id].y },
        moved: false,
        snapped: false,
      };
      el.classList.add('dragging');
      el.classList.remove('snap-settle');
      try { el.setPointerCapture(e.pointerId); } catch (err) { /* ok */ }
      e.preventDefault();
    });

    el.addEventListener('pointermove', function (e) {
      if (!drag || drag.id !== id || drag.pointerId !== e.pointerId) return;
      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;
      if (!drag.moved && Math.abs(dx) + Math.abs(dy) > 4) drag.moved = true;
      if (!drag.moved) return;
      const nx = clamp(drag.startPos.x + (dx / window.innerWidth) * 100, 2, 98);
      const ny = clamp(drag.startPos.y + (dy / window.innerHeight) * 100, 3, 97);
      state.pos[id].x = nx;
      state.pos[id].y = ny;
      el.style.left = nx + '%';
      el.style.top = ny + '%';
      const home = SLOTS[id];
      const distPx = Math.hypot(((nx - home.x) / 100) * window.innerWidth, ((ny - home.y) / 100) * window.innerHeight);
      el.classList.toggle('snap-ready', distPx < SNAP_RADIUS);
    });

    const endDrag = function (e) {
      if (!drag || drag.id !== id) return;
      if (e && drag.pointerId !== undefined && e.pointerId !== undefined && e.pointerId !== drag.pointerId) return;
      const d = drag;
      drag = null;
      el.classList.remove('dragging', 'snap-ready');
      try { el.releasePointerCapture(d.pointerId); } catch (err) { /* ok */ }
      if (!d.moved) return;

      const home = SLOTS[id];
      const nx = state.pos[id].x;
      const ny = state.pos[id].y;
      const distPx = Math.hypot(((nx - home.x) / 100) * window.innerWidth, ((ny - home.y) / 100) * window.innerHeight);
      if (distPx < SNAP_RADIUS) {
        state.pos[id] = { x: home.x, y: home.y };
        el.classList.add('snap-settle');
        el.style.left = home.x + '%';
        el.style.top = home.y + '%';
        window.setTimeout(function () { el.classList.remove('snap-settle'); }, 280);
      }
      if (SF.audio && typeof SF.audio.paperTap === 'function') SF.audio.paperTap();
      emit();
    };

    el.addEventListener('pointerup', endDrag);
    el.addEventListener('pointercancel', endDrag);

    el.addEventListener('keydown', function (e) {
      if (!state.visible) return;
      if (id === 'fu' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        e.stopPropagation();
        toggleFuInverted(true);
      }
    });
  }

  function toggleFuInverted(withAnim) {
    if (!state) return;
    state.fuInverted = !state.fuInverted;
    const el = pieces.fu;
    if (el) {
      el.classList.toggle('inverted', state.fuInverted);
      if (withAnim) {
        el.classList.remove('fu-flip');
        /* restart animation */
        void el.offsetWidth;
        el.classList.add('fu-flip');
        window.clearTimeout(flipTimer);
        flipTimer = window.setTimeout(function () { el.classList.remove('fu-flip'); }, 520);
      }
    }
    if (SF.audio && typeof SF.audio.paperTap === 'function') SF.audio.paperTap();
    emit();
  }

  /* ------------------------------- public API --------------------------- */

  function setPreset(index) {
    const p = PRESETS[index];
    if (!p) return;
    state.preset = index;
    state.lintel = p.lintel;
    state.upper = p.upper;
    state.lower = p.lower;
    state.fu = p.fu || DEFAULTS.fu;
    state.fuInverted = false;
    state.pos = homePos();
    state.visible = true;
    if (pieces.lintel) pieces.lintel.classList.remove('snap-settle');
    applyStateToDom();
    emit();
  }

  function updateText(field, value) {
    if (TEXT_IDS.indexOf(field) < 0) return;
    let v = value == null ? '' : String(value);
    if (field === 'fu') {
      v = v.trim();
      if (!v) v = DEFAULTS.fu;
      v = Array.from(v)[0];
    }
    state[field] = v;
    const p = PRESETS[state.preset];
    if (!p || p[field] !== v) state.preset = -1;
    if (field === 'fu') {
      const span = pieces.fu && pieces.fu.querySelector('.fu-char');
      if (span) span.textContent = v;
      fitCalli('fu', v);
    } else {
      const span = pieces[field] && pieces[field].querySelector('.calli');
      if (span) span.textContent = v;
      fitCalli(field, v);
    }
    emit();
  }

  function getState() {
    return cloneState(state);
  }

  function setVisible(v) {
    state.visible = !!v;
    PIECE_IDS.forEach(function (id) {
      const el = pieces[id];
      if (!el) return;
      el.classList.toggle('is-hidden', !state.visible);
      el.setAttribute('aria-hidden', state.visible ? 'false' : 'true');
      el.setAttribute('tabindex', state.visible ? '0' : '-1');
    });
    emit();
  }

  function toggleVisible() {
    setVisible(!state.visible);
  }

  function isVisible() {
    return !!state.visible;
  }

  function snapAll() {
    state.pos = homePos();
    PIECE_IDS.forEach(function (id) {
      const el = pieces[id];
      if (!el) return;
      const home = SLOTS[id];
      el.classList.add('snap-settle');
      el.style.left = home.x + '%';
      el.style.top = home.y + '%';
      window.setTimeout(function () { el.classList.remove('snap-settle'); }, 300);
    });
    emit();
  }

  function setPalette(p) {
    if (PALETTES.indexOf(p) < 0) return;
    state.palette = p;
    layer.dataset.palette = p;
    texCache = new Map();
    applyAllTextures();
    emit();
  }

  function setInk(i) {
    if (INKS.indexOf(i) < 0) return;
    state.ink = i;
    layer.dataset.ink = i;
    emit();
  }

  function isFuInverted() {
    return !!state.fuInverted;
  }

  function reset() {
    state = normalizeState(null);
    state.pos = homePos();
    texCache = new Map();
    applyStateToDom();
    emit();
  }

  function onResize() {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(function () {
      if (!layer) return;
      texCache = new Map();
      applyStateToDom();
    }, 140);
  }

  function init(opts) {
    opts = opts || {};
    layer = document.getElementById('couplet-layer');
    if (!layer) return;
    state = normalizeState(opts.state);
    onChange = opts.onChange || null;
    layer.innerHTML = '';
    pieces = {};
    buildPieces();
    applyStateToDom();
    if (!started) {
      started = true;
      window.addEventListener('resize', onResize);
    }
    emit();
  }

  SF.couplets = {
    PRESETS: PRESETS,
    DEFAULTS: DEFAULTS,
    SLOTS: SLOTS,
    init: init,
    setPreset: setPreset,
    updateText: updateText,
    getState: getState,
    isVisible: isVisible,
    setVisible: setVisible,
    toggleVisible: toggleVisible,
    snapAll: snapAll,
    toggleFuInverted: toggleFuInverted,
    isFuInverted: isFuInverted,
    setPalette: setPalette,
    setInk: setInk,
    reset: reset,
  };
})();
