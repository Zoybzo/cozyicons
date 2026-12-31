/* 春宵暖灯 · Interactive couplets (春联) composition.
 * 横批 + 上联(right) + 下联(left) + 倒福 + two radial paper-cut window flowers.
 * Drag anything freely, release near its canonical slot to snap with a tactile
 * settle bounce + paper tap; double-click 福 to flip it upside-down (福到了).
 * 6 curated presets, live custom text editor, paper/ink palettes, visibility
 * and one-click reset, persisted by the orchestrator.
 */
(function () {
  'use strict';

  const SF = (window.SF = window.SF || {});

  const PRESETS = [
    { name: '温暖治愈', lintel: '春宵暖灯', upper: '灯火可亲岁岁安', lower: '山河无恙年年暖', fu: '福' },
    { name: '独立开发者', lintel: 'Bug清零', upper: '代码无错上线稳', lower: '需求靠谱收款顺', fu: '顺' },
    { name: '2027 丁未羊年', lintel: '三阳开泰', upper: '瑞雪轻拂辞旧岁', lower: '吉羊含春启新程', fu: '春' },
    { name: '经典雅致', lintel: '万象更新', upper: '爆竹声中一岁除', lower: '春风送暖入屠苏', fu: '福' },
    { name: '慢节奏生活', lintel: '平安喜乐', upper: '三餐烟火暖四季', lower: '万物温柔顺我意', fu: '安' },
    { name: '发财好运', lintel: '鸿运当头', upper: '门迎百福财源广', lower: '户纳千祥喜事多', fu: '财' },
  ];

  const PALETTES = [
    { id: 'vermilion', name: '朱砂红' },
    { id: 'crimson', name: '洒金绛红' },
    { id: 'cream', name: '暖白宣纸' },
  ];
  const INKS = [
    { id: 'gold', name: '哑光香槟金' },
    { id: 'ink', name: '松烟浓墨' },
  ];

  // Canonical slots as percentage of the viewport (piece centers).
  // Traditional right-to-left reading: 上联 hangs on the viewer's RIGHT,
  // 下联 on the viewer's LEFT.
  const SLOTS = {
    lintel: { x: 50, y: 10.8 },
    upper: { x: 62.6, y: 44.5 },
    lower: { x: 37.4, y: 44.5 },
    fu: { x: 50, y: 36.5 },
    flowerL: { x: 27.5, y: 26.5 },
    flowerR: { x: 72.5, y: 26.5 },
  };
  const KEYS = ['lintel', 'upper', 'lower', 'fu', 'flowerL', 'flowerR'];
  const PIECE_LABELS = {
    lintel: '横批',
    upper: '上联',
    lower: '下联',
    fu: '福字',
    flowerL: '窗花',
    flowerR: '窗花',
  };
  const SNAP_RADIUS = 112;

  let opts = {};
  let layerEl = null;
  let state = null;
  let pieceEls = {};
  let drag = null;
  let timers = [];
  let initialized = false;

  // ---------------------------------------------------------------- helpers
  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }
  function play(fn, a, b) {
    const audio = SF.audio;
    if (!audio || typeof audio[fn] !== 'function') return;
    try {
      audio[fn](a, b);
    } catch (err) {}
  }
  function notify() {
    if (typeof opts.onChange === 'function') {
      try {
        opts.onChange(getState());
      } catch (err) {}
    }
  }
  function clearTimers() {
    for (let i = 0; i < timers.length; i++) clearTimeout(timers[i]);
    timers = [];
  }
  function cleanText(v, max) {
    const raw = String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f<>]/g, '').trim();
    return Array.from(raw).slice(0, max).join('');
  }
  function defaultState() {
    const pieces = {};
    KEYS.forEach(function (k) {
      pieces[k] = { x: SLOTS[k].x, y: SLOTS[k].y, snapped: true };
    });
    return {
      preset: 0,
      lintel: PRESETS[0].lintel,
      upper: PRESETS[0].upper,
      lower: PRESETS[0].lower,
      fu: PRESETS[0].fu,
      fuInverted: true,
      palette: 'vermilion',
      ink: 'gold',
      visible: true,
      pieces: pieces,
    };
  }
  function normalize(input) {
    const s = defaultState();
    if (!input || typeof input !== 'object') return s;
    if (PRESETS[Number(input.preset)]) s.preset = Number(input.preset);
    else if (input.preset === -1) s.preset = -1;
    else s.preset = 0;
    if (typeof input.lintel === 'string') s.lintel = cleanText(input.lintel, 12);
    if (typeof input.upper === 'string') s.upper = cleanText(input.upper, 16);
    if (typeof input.lower === 'string') s.lower = cleanText(input.lower, 16);
    if (typeof input.fu === 'string') s.fu = cleanText(input.fu, 1) || '福';
    if (typeof input.fuInverted === 'boolean') s.fuInverted = input.fuInverted;
    if (PALETTES.some(function (p) { return p.id === input.palette; })) s.palette = input.palette;
    if (INKS.some(function (p) { return p.id === input.ink; })) s.ink = input.ink;
    if (typeof input.visible === 'boolean') s.visible = input.visible;
    if (input.pieces && typeof input.pieces === 'object') {
      KEYS.forEach(function (k) {
        const p = input.pieces[k];
        if (!p || typeof p !== 'object') return;
        const x = Number(p.x);
        const y = Number(p.y);
        if (isFinite(x) && isFinite(y)) {
          s.pieces[k] = {
            x: clamp(x, 3, 97),
            y: clamp(y, 4, 96),
            snapped: p.snapped !== false,
          };
        }
      });
    }
    return s;
  }
  function copyState() {
    const out = JSON.parse(JSON.stringify(state));
    return out;
  }

  // ---------------------------------------------------------------- window flowers
  function windowFlowerSvg(variant) {
    const outerAngles = [0, 45, 90, 135, 180, 225, 270, 315];
    let petals = '';
    for (let i = 0; i < outerAngles.length; i++) {
      const a = outerAngles[i];
      petals +=
        '<path d="M60 8 C 71 19, 71 31, 60 40 C 49 31, 49 19, 60 8 Z" transform="rotate(' + a + ' 60 60)" fill="#B83B2E" opacity="0.94"/>';
      petals +=
        '<path d="M60 30 C 67 37, 67 45, 60 52 C 53 45, 53 37, 60 30 Z" transform="rotate(' + (a + 22.5) + ' 60 60)" fill="#D96A32" opacity="0.88"/>';
      petals +=
        '<circle cx="60" cy="17" r="2.2" transform="rotate(' + (a + 22.5) + ' 60 60)" fill="#F6EFE2" opacity="0.85"/>';
    }
    let arcs = '';
    for (let i = 0; i < 8; i++) {
      const a = i * 45;
      arcs +=
        '<path d="M60 42 C 68 43, 74 48, 77 55" transform="rotate(' + a + ' 60 60)" fill="none" stroke="#9E2B22" stroke-width="2.6" stroke-linecap="round"/>';
      arcs +=
        '<path d="M60 42 C 52 43, 46 48, 43 55" transform="rotate(' + (a + 45) + ' 60 60)" fill="none" stroke="#9E2B22" stroke-width="2.6" stroke-linecap="round"/>';
    }
    const ch = variant === 0 ? '春' : '福';
    return (
      '<svg viewBox="0 0 120 120" class="flower-svg" aria-hidden="true" focusable="false">' +
        '<circle cx="60" cy="60" r="54" fill="none" stroke="#9E2B22" stroke-width="2.4" stroke-dasharray="3 5" opacity="0.7"/>' +
        petals +
        arcs +
        '<circle cx="60" cy="60" r="19.5" fill="#FAF5EA"/>' +
        '<circle cx="60" cy="60" r="19.5" fill="none" stroke="#9E2B22" stroke-width="3.4"/>' +
        '<circle cx="60" cy="60" r="16" fill="none" stroke="#D96A32" stroke-width="1.2" stroke-dasharray="2.5 3"/>' +
        '<text x="60" y="68.5" text-anchor="middle" font-size="22" font-family="Kaiti SC, STKaiti, Songti SC, STSong, serif" font-weight="700" fill="#9E2B22">' + ch + '</text>' +
      '</svg>'
    );
  }

  // ---------------------------------------------------------------- DOM
  function pieceInner(key) {
    if (key === 'lintel') {
      return (
        '<div class="paper-surface lintel-surface">' +
          '<span class="paper-grain"></span>' +
          '<i class="paper-corner c-tl"></i><i class="paper-corner c-tr"></i>' +
          '<i class="paper-corner c-bl"></i><i class="paper-corner c-br"></i>' +
          '<span class="calli calli-h" data-text="lintel"></span>' +
        '</div>'
      );
    }
    if (key === 'upper' || key === 'lower') {
      return (
        '<div class="paper-surface scroll-surface">' +
          '<span class="paper-grain"></span>' +
          '<i class="scroll-rod rod-top"></i><i class="scroll-rod rod-bottom"></i>' +
          '<span class="calli calli-v" data-text="' + key + '"></span>' +
        '</div>'
      );
    }
    if (key === 'fu') {
      return (
        '<div class="fu-diamond"><span class="paper-grain"></span></div>' +
        '<span class="calli fu-char" data-text="fu"></span>'
      );
    }
    return '<div class="flower-wrap">' + windowFlowerSvg(key === 'flowerL' ? 0 : 1) + '</div>';
  }

  function ariaFor(key) {
    if (key === 'fu') {
      return '倒福：' + state.fu + '，双击翻' + (state.fuInverted ? '正' : '倒');
    }
    if (key === 'flowerL' || key === 'flowerR') return '窗花剪纸，可拖动';
    return PIECE_LABELS[key] + '：' + state[key] + '，可拖动';
  }

  function buildPieces() {
    layerEl.innerHTML = '';
    pieceEls = {};
    KEYS.forEach(function (key) {
      const el = document.createElement('div');
      el.className = 'couplet-piece piece-' + key;
      el.dataset.piece = key;
      el.style.zIndex = key === 'fu' ? '6' : key.indexOf('flower') === 0 ? '4' : '5';
      el.innerHTML = pieceInner(key);
      el.addEventListener('pointerdown', function (ev) {
        onPointerDown(ev, key, el);
      });
      if (key === 'fu') {
        el.setAttribute('role', 'button');
        el.setAttribute('tabindex', '0');
        el.addEventListener('dblclick', function (ev) {
          ev.preventDefault();
          toggleFuInverted();
        });
        el.addEventListener('keydown', function (ev) {
          if (ev.key === 'Enter' || ev.key === ' ') {
            ev.preventDefault();
            toggleFuInverted();
          }
        });
      }
      layerEl.appendChild(el);
      pieceEls[key] = el;
    });
  }

  function fitCalli(el, key, text) {
    const node = el.querySelector('[data-text]');
    if (!node) return;
    const n = Math.max(1, Array.from(String(text || '')).length);
    const w = el.clientWidth || 0;
    const h = el.clientHeight || 0;
    if (!w || !h) return;
    if (key === 'lintel') {
      const fs = Math.min(h * 0.56, (w * 0.84) / (n * 1.16), 54);
      node.style.fontSize = Math.max(14, fs).toFixed(1) + 'px';
    } else if (key === 'upper' || key === 'lower') {
      const fs = Math.min(w * 0.66, (h * 0.82) / (n * 1.18), 42);
      node.style.fontSize = Math.max(12, fs).toFixed(1) + 'px';
    } else if (key === 'fu') {
      node.style.fontSize = Math.max(28, w * 0.44).toFixed(1) + 'px';
    }
  }

  function syncTexts() {
    KEYS.forEach(function (key) {
      const el = pieceEls[key];
      if (!el) return;
      const node = el.querySelector('[data-text]');
      if (node) node.textContent = state[key] || '';
      el.setAttribute('aria-label', ariaFor(key));
      if (key === 'fu') el.classList.toggle('inverted', state.fuInverted);
      fitCalli(el, key, state[key]);
    });
  }

  function syncPositions() {
    KEYS.forEach(function (key) {
      const el = pieceEls[key];
      const p = state.pieces[key];
      if (!el || !p) return;
      el.style.left = p.x + '%';
      el.style.top = p.y + '%';
      el.classList.toggle('is-snapped', !!p.snapped);
    });
  }

  function syncPalette() {
    layerEl.dataset.palette = state.palette;
    layerEl.dataset.ink = state.ink;
  }

  function syncVisible() {
    layerEl.classList.toggle('couplets-hidden', !state.visible);
    layerEl.setAttribute('aria-hidden', state.visible ? 'false' : 'true');
  }

  function syncAll() {
    syncTexts();
    syncPositions();
    syncPalette();
    syncVisible();
  }

  // ---------------------------------------------------------------- drag & snap
  function onPointerDown(ev, key, el) {
    if (ev.button !== undefined && ev.button !== 0) return;
    ev.preventDefault();
    const rect = el.getBoundingClientRect();
    drag = {
      key: key,
      el: el,
      pointerId: ev.pointerId,
      startX: ev.clientX,
      startY: ev.clientY,
      origX: state.pieces[key].x,
      origY: state.pieces[key].y,
      offsetX: ev.clientX - rect.left,
      offsetY: ev.clientY - rect.top,
      t0: performance.now(),
      moved: false,
      lastX: ev.clientX,
      lastT: performance.now(),
      tilt: 0,
    };
    el.classList.remove('snap-settle', 'snap-ready');
    el.classList.add('dragging');
    try {
      el.setPointerCapture(ev.pointerId);
    } catch (err) {}
  }

  function moveDrag(ev) {
    if (!drag) return;
    if (ev.pointerId !== undefined && ev.pointerId !== drag.pointerId) return;
    const W = Math.max(1, window.innerWidth);
    const H = Math.max(1, window.innerHeight);
    if (Math.hypot(ev.clientX - drag.startX, ev.clientY - drag.startY) > 4) drag.moved = true;
    // Center-following drag feels direct and keeps the grab offset natural.
    const layerRect = layerEl.getBoundingClientRect();
    const cx = ev.clientX + (drag.el.offsetWidth / 2 - drag.offsetX);
    const cy = ev.clientY + (drag.el.offsetHeight / 2 - drag.offsetY);
    const xPct = clamp(((cx - layerRect.left) / W) * 100, 3, 97);
    const yPct = clamp(((cy - layerRect.top) / H) * 100, 4, 96);
    drag.el.style.left = xPct.toFixed(3) + '%';
    drag.el.style.top = yPct.toFixed(3) + '%';
    state.pieces[drag.key].x = xPct;
    state.pieces[drag.key].y = yPct;

    const now = performance.now();
    const dt = Math.max(0.008, (now - drag.lastT) / 1000);
    const vx = (ev.clientX - drag.lastX) / dt;
    drag.lastX = ev.clientX;
    drag.lastT = now;
    drag.tilt = clamp(vx * 0.008, -6.5, 6.5);
    drag.el.style.setProperty('--tilt', drag.tilt.toFixed(2) + 'deg');

    // Gentle magnetic highlight when close to the canonical slot.
    const slot = SLOTS[drag.key];
    const dpx = Math.hypot(((xPct - slot.x) / 100) * W, ((yPct - slot.y) / 100) * H);
    drag.el.classList.toggle('snap-ready', dpx < SNAP_RADIUS);
    if (ev.cancelable) ev.preventDefault();
  }

  function addSettleClass(el) {
    el.classList.remove('snap-settle');
    void el.offsetWidth;
    el.classList.add('snap-settle');
    const t = window.setTimeout(function () {
      el.classList.remove('snap-settle');
    }, 560);
    timers.push(t);
  }

  function endDrag(ev) {
    if (!drag) return;
    if (ev && ev.pointerId !== undefined && ev.pointerId !== drag.pointerId) return;
    const key = drag.key;
    const el = drag.el;
    const moved = drag.moved;
    try {
      el.releasePointerCapture(drag.pointerId);
    } catch (err) {}
    el.classList.remove('dragging', 'snap-ready');
    el.style.setProperty('--tilt', '0deg');

    if (!moved) {
      drag = null;
      return; // plain click: nothing (Fu flips on double-click per spec)
    }
    const W = Math.max(1, window.innerWidth);
    const H = Math.max(1, window.innerHeight);
    const p = state.pieces[key];
    const slot = SLOTS[key];
    const dpx = Math.hypot(((p.x - slot.x) / 100) * W, ((p.y - slot.y) / 100) * H);
    if (dpx < SNAP_RADIUS) {
      p.x = slot.x;
      p.y = slot.y;
      p.snapped = true;
      el.style.left = slot.x + '%';
      el.style.top = slot.y + '%';
      addSettleClass(el);
      play('paperTap');
    } else {
      p.snapped = false;
    }
    el.classList.toggle('is-snapped', !!p.snapped);
    drag = null;
    notify();
  }

  // ---------------------------------------------------------------- actions
  function setPreset(index) {
    const preset = PRESETS[Number(index)];
    if (!preset) return false;
    state.preset = Number(index);
    state.lintel = preset.lintel;
    state.upper = preset.upper;
    state.lower = preset.lower;
    state.fu = preset.fu;
    syncTexts();
    KEYS.forEach(function (key) {
      if (key === 'flowerL' || key === 'flowerR') return;
      const el = pieceEls[key];
      if (!el) return;
      el.classList.remove('text-swap');
      void el.offsetWidth;
      el.classList.add('text-swap');
    });
    play('paperTap');
    notify();
    return true;
  }

  function updateText(field, value) {
    if (field !== 'lintel' && field !== 'upper' && field !== 'lower' && field !== 'fu') return;
    if (field === 'fu') {
      const v = cleanText(value, 1) || '福';
      state.fu = v;
    } else {
      const max = field === 'lintel' ? 12 : 16;
      state[field] = cleanText(value, max);
    }
    state.preset = -1;
    const el = pieceEls[field];
    const node = el ? el.querySelector('[data-text]') : null;
    if (node) node.textContent = state[field] || '';
    if (el) el.setAttribute('aria-label', ariaFor(field));
    notify();
  }

  function setPalette(palette) {
    if (!PALETTES.some(function (p) { return p.id === palette; })) return;
    state.palette = palette;
    syncPalette();
    notify();
  }

  function setInk(ink) {
    if (!INKS.some(function (p) { return p.id === ink; })) return;
    state.ink = ink;
    syncPalette();
    notify();
  }

  function setFuInverted(v) {
    state.fuInverted = !!v;
    const el = pieceEls.fu;
    if (el) {
      el.classList.toggle('inverted', state.fuInverted);
      el.setAttribute('aria-label', ariaFor('fu'));
      el.classList.remove('fu-flip');
      void el.offsetWidth;
      el.classList.add('fu-flip');
    }
    play('chime', state.fuInverted ? 659.25 : 523.25);
    notify();
    return state.fuInverted;
  }

  function toggleFuInverted() {
    return setFuInverted(!state.fuInverted);
  }

  function setVisible(v) {
    state.visible = !!v;
    syncVisible();
    notify();
    return state.visible;
  }

  function toggleVisible() {
    return setVisible(!state.visible);
  }

  function snapAll(silent) {
    clearTimers();
    KEYS.forEach(function (k) {
      if (pieceEls[k]) pieceEls[k].classList.remove('snap-settle', 'snap-ready');
    });
    const order = ['upper', 'lower', 'lintel', 'fu', 'flowerL', 'flowerR'];
    order.forEach(function (key, step) {
      const id = window.setTimeout(function () {
        const p = state.pieces[key];
        const slot = SLOTS[key];
        const el = pieceEls[key];
        p.x = slot.x;
        p.y = slot.y;
        p.snapped = true;
        if (el) {
          el.style.left = slot.x + '%';
          el.style.top = slot.y + '%';
          el.classList.add('is-snapped');
          addSettleClass(el);
        }
        if (!silent) play('paperTap');
        if (step === order.length - 1) notify();
      }, step * 55);
      timers.push(id);
    });
  }

  function reset() {
    clearTimers();
    KEYS.forEach(function (k) {
      if (pieceEls[k]) pieceEls[k].classList.remove('snap-settle', 'snap-ready', 'text-swap', 'fu-flip');
    });
    state = defaultState();
    syncAll();
    notify();
  }

  function getState() {
    return copyState();
  }

  function setAllState(next) {
    state = normalize(next);
    syncAll();
  }

  function init(options) {
    opts = options || {};
    layerEl = document.getElementById('couplet-layer');
    if (!layerEl) return;
    buildPieces();
    state = normalize(opts.state);
    syncAll();
    window.addEventListener('pointermove', moveDrag, { passive: false });
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);
    window.addEventListener('resize', function () {
      if (state) syncTexts();
    });
    initialized = true;
  }

  SF.couplets = {
    PRESETS: PRESETS,
    PALETTES: PALETTES,
    INKS: INKS,
    SLOTS: SLOTS,
    init: init,
    isReady: function () {
      return initialized;
    },
    setPreset: setPreset,
    updateText: updateText,
    setPalette: setPalette,
    setInk: setInk,
    setFuInverted: setFuInverted,
    toggleFuInverted: toggleFuInverted,
    isFuInverted: function () {
      return !!(state && state.fuInverted);
    },
    setVisible: setVisible,
    toggleVisible: toggleVisible,
    isVisible: function () {
      return !!(state && state.visible);
    },
    snapAll: snapAll,
    reset: reset,
    getState: getState,
    setState: function (next) {
      state = normalize(next);
      syncAll();
    },
    getSlotPx: function (key) {
      const slot = SLOTS[key];
      if (!slot) return null;
      return { x: (slot.x / 100) * window.innerWidth, y: (slot.y / 100) * window.innerHeight };
    },
    getNode: function (key) {
      return pieceEls[key] || null;
    },
  };
})();
