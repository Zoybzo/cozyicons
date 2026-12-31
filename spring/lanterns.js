/* ============================================================================
   檐下灯笼 · Silk & Xuan-Paper Lanterns
   v2 “檐下春声 · 留白器物学” — asymmetric hanging wires (no garland cord),
   luminous hand-crafted silk bodies, matte walnut caps, fine silk tassels,
   damped pendulum physics, brush breeze, drag / click / shockwave sway.
   ========================================================================== */
(function () {
  'use strict';

  const SF = (window.SF = window.SF || {});

  const COUNTS = [4, 6, 8];
  const STYLES = ['palace', 'round', 'persimmon', 'carousel'];
  const STYLE_NAMES = {
    palace: '宫灯',
    round: '团灯',
    persimmon: '柿灯',
    carousel: '走马灯',
  };
  const STYLE_CYCLE = ['palace', 'round', 'palace', 'persimmon', 'palace', 'carousel', 'round', 'palace'];
  const TASSEL_Y = 156;

  /* Asymmetric clusters framing the corners; centre sky stays open.
     drop = hanging wire length in px; s = depth scale (0.82 far .. 1.06 near). */
  const LAYOUTS = {
    4: [
      { x: 9.5, drop: 64, s: 0.85 },
      { x: 20.2, drop: 34, s: 1.04 },
      { x: 79.8, drop: 40, s: 1.02 },
      { x: 90.5, drop: 70, s: 0.84 },
    ],
    6: [
      { x: 8.0, drop: 72, s: 0.84 },
      { x: 15.4, drop: 38, s: 1.05 },
      { x: 22.8, drop: 56, s: 0.94 },
      { x: 77.2, drop: 50, s: 0.96 },
      { x: 84.6, drop: 80, s: 0.82 },
      { x: 92.0, drop: 40, s: 1.06 },
    ],
    8: [
      { x: 5.6, drop: 64, s: 0.86 },
      { x: 11.4, drop: 94, s: 0.82 },
      { x: 17.4, drop: 38, s: 1.04 },
      { x: 23.2, drop: 70, s: 0.92 },
      { x: 76.8, drop: 68, s: 0.94 },
      { x: 82.6, drop: 36, s: 1.06 },
      { x: 88.6, drop: 88, s: 0.84 },
      { x: 94.4, drop: 58, s: 0.88 },
    ],
  };

  /* --------------------------- shared SVG defs -------------------------- */

  function silkGradient(id, stops) {
    let s = '<radialGradient id="' + id + '" cx="50%" cy="46%" r="62%">';
    stops.forEach(function (st) {
      s += '<stop offset="' + st[0] + '" stop-color="' + st[1] + '"/>';
    });
    return s + '</radialGradient>';
  }

  const DEFS = (function () {
    const warm = [
      ['0%', '#FFF7D6'],
      ['22%', '#FFE3A0'],
      ['50%', '#F3A450'],
      ['78%', '#D05F2D'],
      ['100%', '#8E2418'],
    ];
    const persimmon = [
      ['0%', '#FFF3CE'],
      ['24%', '#FFD68A'],
      ['52%', '#F39A45'],
      ['80%', '#CC5E24'],
      ['100%', '#8E3218'],
    ];
    const amber = [
      ['0%', '#FFF8DC'],
      ['24%', '#FFE6A8'],
      ['52%', '#F0B45C'],
      ['80%', '#C67830'],
      ['100%', '#7E3A18'],
    ];
    return (
      '<defs>' +
        silkGradient('l-silk-palace', warm) +
        silkGradient('l-silk-round', warm) +
        silkGradient('l-silk-carousel', amber) +
        silkGradient('l-silk-persimmon', persimmon) +
        '<linearGradient id="l-wood-v" x1="0" y1="0" x2="0" y2="1">' +
          '<stop offset="0%" stop-color="#6A4835"/><stop offset="45%" stop-color="#4A3022"/><stop offset="100%" stop-color="#2C1B13"/>' +
        '</linearGradient>' +
        '<linearGradient id="l-wood-h" x1="0" y1="0" x2="0" y2="1">' +
          '<stop offset="0%" stop-color="#6E4B37"/><stop offset="45%" stop-color="#4C3224"/><stop offset="100%" stop-color="#2B1A12"/>' +
        '</linearGradient>' +
        '<linearGradient id="l-wood-horiz" x1="0" y1="0" x2="1" y2="0">' +
          '<stop offset="0%" stop-color="#2C1B13"/><stop offset="45%" stop-color="#5E3E2C"/><stop offset="100%" stop-color="#2C1B13"/>' +
        '</linearGradient>' +
        '<linearGradient id="l-gold" x1="0" y1="0" x2="0" y2="1">' +
          '<stop offset="0%" stop-color="#F5E3B4"/><stop offset="48%" stop-color="#C9A45A"/><stop offset="100%" stop-color="#8B6A34"/>' +
        '</linearGradient>' +
        '<linearGradient id="l-brass" x1="0" y1="0" x2="1" y2="0">' +
          '<stop offset="0%" stop-color="#E8CC8E"/><stop offset="50%" stop-color="#B08A44"/><stop offset="100%" stop-color="#7C5F2E"/>' +
        '</linearGradient>' +
        '<radialGradient id="l-bead" cx="36%" cy="32%" r="70%">' +
          '<stop offset="0%" stop-color="#FFFDF3"/><stop offset="45%" stop-color="#DCE7D6"/><stop offset="100%" stop-color="#7C9E86"/>' +
        '</radialGradient>' +
        '<filter id="l-blur" x="-60%" y="-60%" width="220%" height="220%">' +
          '<feGaussianBlur stdDeviation="7"/>' +
        '</filter>' +
        '<filter id="l-blur-sm" x="-60%" y="-60%" width="220%" height="220%">' +
          '<feGaussianBlur stdDeviation="2.2"/>' +
        '</filter>' +
        '<clipPath id="l-clip-round"><path d="M 60 30 C 30 30 17 55 17 88 C 17 122 35 146 60 146 C 85 146 103 122 103 88 C 103 55 90 30 60 30 Z"/></clipPath>' +
        '<clipPath id="l-clip-carousel"><rect x="33" y="50" width="54" height="86" rx="3"/></clipPath>' +
        '<clipPath id="l-clip-palace"><path d="M 35 43.5 C 30 62 28 82 29 104 C 30 124 35 140 40 146 L 80 146 C 85 140 90 124 91 104 C 92 82 90 62 85 43.5 Z"/></clipPath>' +
        '<clipPath id="l-clip-persimmon"><path d="M 60 34 C 28 34 15 62 15 92 C 15 127 35 148 60 148 C 85 148 105 127 105 92 C 105 62 92 34 60 34 Z"/></clipPath>' +
      '</defs>'
    );
  })();

  /* --------------------------- SVG craft parts -------------------------- */

  function hookSvg() {
    return (
      '<circle cx="60" cy="7" r="4.2" fill="none" stroke="#A8853F" stroke-width="1.1"/>' +
      '<line x1="60" y1="11.2" x2="60" y2="21" stroke="#8F7340" stroke-width="1.1"/>'
    );
  }

  function tasselSvg() {
    let s = '<g class="tassel-group">';
    /* tiny gold link + jade bead + matte gold cap */
    s += '<line x1="60" y1="146" x2="60" y2="' + (TASSEL_Y - 5) + '" stroke="#A8853F" stroke-width="1"/>';
    s += '<circle cx="60" cy="' + (TASSEL_Y - 1) + '" r="4.2" fill="url(#l-bead)" stroke="#7C5F2E" stroke-width="0.6"/>';
    s += '<rect x="55.4" y="' + (TASSEL_Y + 3.2) + '" width="9.2" height="4.2" rx="1.5" fill="url(#l-gold)" stroke="#7C5F2E" stroke-width="0.4"/>';
    /* 13 flowing silk strands, alternating champagne gold / cinnabar */
    const n = 13;
    for (let i = 0; i < n; i++) {
      const t = (i / (n - 1)) * 2 - 1;
      const dx = t * 4.7;
      const endY = TASSEL_Y + 56 - Math.abs(t) * 6 - ((i * 7) % 5) * 1.4;
      const col = i % 3 === 1 ? '#B5382A' : (i % 3 === 2 ? '#E4C684' : '#C9A45A');
      s += '<path d="M ' + (60 + dx * 0.5).toFixed(2) + ' ' + (TASSEL_Y + 7.4).toFixed(2) +
        ' Q ' + (60 + dx * 1.9).toFixed(2) + ' ' + (TASSEL_Y + 30).toFixed(2) +
        ' ' + (60 + dx * 2.15).toFixed(2) + ' ' + endY.toFixed(2) +
        '" fill="none" stroke="' + col + '" stroke-width="0.75" stroke-linecap="round" opacity="0.86"/>';
    }
    s += '</g>';
    return s;
  }

  function medallion(cx, cy, r) {
    let s = '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="rgba(142,36,24,0.82)" stroke="url(#l-brass)" stroke-width="0.8"/>';
    s += '<circle cx="' + cx + '" cy="' + cy + '" r="' + (r * 0.82).toFixed(2) + '" fill="none" stroke="#F4DFAA" stroke-width="0.5" opacity="0.75"/>';
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      s += '<circle cx="' + (cx + Math.cos(a) * r * 0.66).toFixed(2) + '" cy="' + (cy + Math.sin(a) * r * 0.66).toFixed(2) + '" r="0.55" fill="#F4DFAA" opacity="0.7"/>';
    }
    s += '<text x="' + cx + '" y="' + (cy + r * 0.31).toFixed(2) + '" text-anchor="middle" font-family="&quot;LXGW WenKai&quot;, &quot;Kaiti SC&quot;, &quot;STKaiti&quot;, &quot;Songti SC&quot;, serif" font-size="' + (r * 0.82).toFixed(1) + '" font-weight="700" fill="#F6E3B8">福</text>';
    return s;
  }

  function palaceSvg() {
    return (
      hookSvg() +
      '<circle cx="60" cy="23" r="2.4" fill="url(#l-gold)"/>' +
      /* roof eave — matte walnut with brass rim */
      '<path d="M 27 37 Q 42 32 47 25 L 73 25 Q 78 32 93 37 L 87 43.5 L 33 43.5 Z" fill="url(#l-wood-horiz)"/>' +
      '<path d="M 31 35.6 Q 42 31.5 47 25" fill="none" stroke="rgba(255,238,205,0.32)" stroke-width="0.7"/>' +
      '<path d="M 33 43.5 H 87" stroke="url(#l-brass)" stroke-width="1.1"/>' +
      '<circle cx="29" cy="35.4" r="1.7" fill="url(#l-gold)"/>' +
      '<circle cx="91" cy="35.4" r="1.7" fill="url(#l-gold)"/>' +
      /* silk body */
      '<path d="M 35 43.5 C 30 62 28 82 29 104 C 30 124 35 140 40 146 L 80 146 C 85 140 90 124 91 104 C 92 82 90 62 85 43.5 Z" fill="url(#l-silk-palace)" stroke="url(#l-brass)" stroke-width="1.15"/>' +
      '<g clip-path="url(#l-clip-palace)">' +
        '<ellipse cx="60" cy="96" rx="17" ry="37" fill="#FFF6D8" opacity="0.42" filter="url(#l-blur)"/>' +
        /* dark lacquer side silk panels */
        '<path d="M 36 44 L 44 44 L 42 145 L 39 144 C 34 127 32 108 33 88 Z" fill="#8E2418" opacity="0.82"/>' +
        '<path d="M 84 44 L 76 44 L 78 145 L 81 144 C 86 127 88 108 87 88 Z" fill="#8E2418" opacity="0.82"/>' +
        /* fine bamboo ribs */
        '<path d="M 52 44 C 49 78 49 112 52 145" fill="none" stroke="rgba(58,16,10,0.28)" stroke-width="0.75"/>' +
        '<path d="M 68 44 C 71 78 71 112 68 145" fill="none" stroke="rgba(58,16,10,0.28)" stroke-width="0.75"/>' +
        '<path d="M 44 53 H 76" stroke="rgba(244,223,170,0.32)" stroke-width="0.6"/>' +
        '<path d="M 43 136 H 77" stroke="rgba(244,223,170,0.28)" stroke-width="0.6"/>' +
      '</g>' +
      /* timber stiles */
      '<path d="M 34.5 44 C 29.8 66 28 86 29 104 C 30 124 35 140 40 146" fill="none" stroke="url(#l-wood-v)" stroke-width="2.2"/>' +
      '<path d="M 85.5 44 C 90.2 66 92 86 91 104 C 90 124 85 140 80 146" fill="none" stroke="url(#l-wood-v)" stroke-width="2.2"/>' +
      '<path d="M 44 44 V 145 M 76 44 V 145" fill="none" stroke="url(#l-brass)" stroke-width="0.9" opacity="0.82"/>' +
      medallion(60, 94, 14) +
      /* bottom timber cap */
      '<path d="M 38 146 L 82 146 L 87 153.5 Q 60 158.5 33 153.5 Z" fill="url(#l-wood-horiz)"/>' +
      '<path d="M 35.5 153.2 Q 60 158 84.5 153.2" fill="none" stroke="url(#l-brass)" stroke-width="0.9"/>' +
      tasselSvg()
    );
  }

  function roundSvg() {
    let ribs = '';
    [8, 17, 26, 35].forEach(function (rx) {
      ribs += '<ellipse cx="60" cy="88" rx="' + rx + '" ry="58" fill="none" stroke="rgba(58,16,10,0.26)" stroke-width="0.75"/>';
    });
    return (
      hookSvg() +
      /* top walnut cap */
      '<rect x="43.5" y="21.5" width="33" height="9.5" rx="3.2" fill="url(#l-wood-horiz)"/>' +
      '<path d="M 46 31 H 74" stroke="url(#l-brass)" stroke-width="0.9"/>' +
      '<path d="M 49 24.5 H 71" stroke="rgba(255,238,205,0.28)" stroke-width="0.6"/>' +
      /* silk globe */
      '<path d="M 60 30 C 30 30 17 55 17 88 C 17 122 35 146 60 146 C 85 146 103 122 103 88 C 103 55 90 30 60 30 Z" fill="url(#l-silk-round)" stroke="url(#l-brass)" stroke-width="1.15"/>' +
      '<g clip-path="url(#l-clip-round)">' +
        '<ellipse cx="60" cy="92" rx="22" ry="35" fill="#FFF6D8" opacity="0.42" filter="url(#l-blur)"/>' +
        ribs +
        '<path d="M 21 52 Q 60 65 99 52" fill="none" stroke="rgba(244,223,170,0.36)" stroke-width="0.6"/>' +
        '<path d="M 21 124 Q 60 137 99 124" fill="none" stroke="rgba(244,223,170,0.32)" stroke-width="0.6"/>' +
      '</g>' +
      medallion(60, 88, 13) +
      /* bottom walnut cap */
      '<rect x="44.5" y="143.5" width="31" height="9.5" rx="3.2" fill="url(#l-wood-horiz)"/>' +
      '<path d="M 47 153 H 73" stroke="url(#l-brass)" stroke-width="0.9"/>' +
      tasselSvg()
    );
  }

  function persimmonSvg() {
    return (
      hookSvg() +
      /* body — squat persimmon silk, warm amber-persimmon core */
      '<path d="M 60 34 C 28 34 15 62 15 92 C 15 127 35 148 60 148 C 85 148 105 127 105 92 C 105 62 92 34 60 34 Z" fill="url(#l-silk-persimmon)" stroke="rgba(244,223,170,0.55)" stroke-width="0.9"/>' +
      '<g clip-path="url(#l-clip-persimmon)">' +
        '<ellipse cx="60" cy="98" rx="22" ry="30" fill="#FFF2C8" opacity="0.36" filter="url(#l-blur)"/>' +
        '<ellipse cx="43" cy="65" rx="15" ry="19" fill="#FFF6D8" opacity="0.16" filter="url(#l-blur)"/>' +
        '<path d="M 60 36 C 40 50 30 92 36 138" fill="none" stroke="rgba(58,16,10,0.28)" stroke-width="0.75"/>' +
        '<path d="M 60 36 C 48 54 46 108 52 146" fill="none" stroke="rgba(58,16,10,0.28)" stroke-width="0.75"/>' +
        '<path d="M 60 36 C 80 50 90 92 84 138" fill="none" stroke="rgba(58,16,10,0.28)" stroke-width="0.75"/>' +
        '<path d="M 60 36 C 72 54 74 108 68 146" fill="none" stroke="rgba(58,16,10,0.28)" stroke-width="0.75"/>' +
        '<path d="M 60 36 V 44" stroke="rgba(58,16,10,0.32)" stroke-width="0.75"/>' +
      '</g>' +
      /* calyx leaves */
      '<path d="M 60 36 C 44 28 31 31 23 41 C 37 47 52 45 60 41 Z" fill="#3F5E4C" stroke="#2A4034" stroke-width="0.8"/>' +
      '<path d="M 60 36 C 76 28 89 31 97 41 C 83 47 68 45 60 41 Z" fill="#3F5E4C" stroke="#2A4034" stroke-width="0.8"/>' +
      '<path d="M 58 33 C 48 23 38 21 30 23 C 38 33 48 37 58 37 Z" fill="#466753" stroke="#2A4034" stroke-width="0.8"/>' +
      '<path d="M 62 33 C 72 23 82 21 90 23 C 82 33 72 37 62 37 Z" fill="#466753" stroke="#2A4034" stroke-width="0.8"/>' +
      '<path d="M 60 34 C 52 27 44 24 36 24 M 60 34 C 68 27 76 24 84 24" fill="none" stroke="rgba(244,223,170,0.35)" stroke-width="0.5"/>' +
      '<ellipse cx="60" cy="33" rx="4.2" ry="2.3" fill="#2A4034"/>' +
      '<path d="M 60 14 Q 61.5 22 59.6 31" fill="none" stroke="#4A3022" stroke-width="1.7" stroke-linecap="round"/>' +
      /* bottom walnut knob */
      '<ellipse cx="60" cy="146.5" rx="9" ry="3.8" fill="url(#l-wood-horiz)"/>' +
      '<path d="M 52 147.6 Q 60 151 68 147.6" fill="none" stroke="url(#l-brass)" stroke-width="0.8"/>' +
      tasselSvg()
    );
  }

  function carouselSceneUnit(offset) {
    return (
      '<g transform="translate(' + offset + ' 0)">' +
        '<path d="M 6 112 L 6 103 L 2 103 L 10 94 L 18 103 L 14 103 L 14 112 Z" fill="#3A1B10"/>' +
        '<path d="M 21 112 L 21 105 L 18 105 L 24 99 L 30 105 L 27 105 L 27 112 Z" fill="#3A1B10"/>' +
        '<circle cx="36" cy="102" r="2.5" fill="#3A1B10"/>' +
        '<path d="M 33 105 L 40 105 L 39 112 L 34 112 Z" fill="#3A1B10"/>' +
        '<path d="M 42 112 L 42 107 L 41 103 L 45 101 L 50 101 L 52 104 L 51 112 L 49 112 L 49 106 L 45 106 L 45 112 Z" fill="#3A1B10"/>' +
        '<path d="M 44 101 L 42 96 L 45 98 Z" fill="#3A1B10"/>' +
      '</g>'
    );
  }

  function carouselSvg(idx) {
    let lattice = '';
    [42, 60, 78].forEach(function (x) {
      lattice += '<path d="M ' + x + ' 54 L ' + (x + 6) + ' 60 L ' + x + ' 66 L ' + (x - 6) + ' 60 Z" fill="none" stroke="rgba(139,106,52,0.55)" stroke-width="0.6"/>';
      lattice += '<path d="M ' + x + ' 120 L ' + (x + 6) + ' 126 L ' + x + ' 132 L ' + (x - 6) + ' 126 Z" fill="none" stroke="rgba(139,106,52,0.55)" stroke-width="0.6"/>';
    });
    return (
      hookSvg() +
      '<circle cx="60" cy="15" r="2.3" fill="url(#l-gold)"/>' +
      /* pagoda roof — matte walnut */
      '<path d="M 19 42 Q 36 34 44 23.5 L 76 23.5 Q 84 34 101 42 L 93 46.5 L 27 46.5 Z" fill="url(#l-wood-horiz)"/>' +
      '<path d="M 25 40.5 Q 37 33.5 44 24" fill="none" stroke="rgba(255,238,205,0.30)" stroke-width="0.7"/>' +
      '<path d="M 27 46.5 H 93" stroke="url(#l-brass)" stroke-width="1.05"/>' +
      '<circle cx="21" cy="40.5" r="1.6" fill="url(#l-gold)"/>' +
      '<circle cx="99" cy="40.5" r="1.6" fill="url(#l-gold)"/>' +
      /* timber drum frame */
      '<rect x="30" y="46" width="60" height="96" rx="5" fill="url(#l-wood-horiz)"/>' +
      '<rect x="33" y="50" width="54" height="86" rx="3" fill="url(#l-silk-carousel)" stroke="url(#l-brass)" stroke-width="0.9"/>' +
      '<g clip-path="url(#l-clip-carousel)">' +
        '<ellipse cx="60" cy="94" rx="20" ry="34" fill="#FFF6D8" opacity="0.36" filter="url(#l-blur)"/>' +
        /* warm shadow band + rotating layered-paper scene */
        '<rect x="33" y="88" width="54" height="28" fill="rgba(84,30,14,0.16)"/>' +
        '<g class="carousel-scene" fill="#3A1B10" opacity="0.42">' +
          carouselSceneUnit(0) + carouselSceneUnit(54) + carouselSceneUnit(108) +
        '</g>' +
        lattice +
        '<path d="M 33 70 H 87 M 33 116 H 87" stroke="rgba(139,106,52,0.45)" stroke-width="0.55"/>' +
      '</g>' +
      '<path d="M 35 50 V 136 M 85 50 V 136" stroke="url(#l-brass)" stroke-width="0.9" opacity="0.75"/>' +
      /* bottom walnut cap */
      '<rect x="36" y="140" width="48" height="9.5" rx="3.2" fill="url(#l-wood-horiz)"/>' +
      '<path d="M 39 149.5 H 81" stroke="url(#l-brass)" stroke-width="0.9"/>' +
      tasselSvg()
    );
  }

  const SVG_BUILDERS = {
    palace: palaceSvg,
    round: roundSvg,
    persimmon: persimmonSvg,
    carousel: carouselSvg,
  };

  /* ------------------------------ state --------------------------------- */

  let layer = null;
  let state = null;
  let onChange = null;
  let lanterns = [];
  let paused = false;
  let reduced = false;
  let raf = 0;
  let lastT = 0;
  let staggerTimers = [];
  let started = false;
  let timeOrigin = 0;

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function normalizeCount(n) {
    n = Number(n);
    if (COUNTS.indexOf(n) >= 0) return n;
    return 6;
  }

  function defaultStyles(count) {
    const out = [];
    for (let i = 0; i < count; i++) out.push(STYLE_CYCLE[i % STYLE_CYCLE.length]);
    return out;
  }

  function normalizeState(raw) {
    raw = raw || {};
    const count = normalizeCount(raw.count);
    const styles = defaultStyles(count);
    if (Array.isArray(raw.styles)) {
      for (let i = 0; i < count; i++) {
        if (STYLES.indexOf(raw.styles[i]) >= 0) styles[i] = raw.styles[i];
      }
    }
    const lit = [];
    for (let i = 0; i < count; i++) {
      lit.push(Array.isArray(raw.lit) ? raw.lit[i] !== false : true);
    }
    const wind = typeof raw.wind === 'number' && isFinite(raw.wind) ? clamp(raw.wind, 0, 1) : 0.35;
    return { count: count, wind: wind, styles: styles, lit: lit };
  }

  function emit() {
    if (typeof onChange === 'function') {
      try { onChange(getState()); } catch (err) { /* keep alive */ }
    }
  }

  /* ------------------------------ DOM build ----------------------------- */

  function svgMarkup(style, idx) {
    const build = SVG_BUILDERS[style] || SVG_BUILDERS.palace;
    return build(idx);
  }

  const SVG_NS = 'http' + '://www.w3.org/2000/svg';

  function buildLanterns() {
    while (lanterns.length) {
      const old = lanterns.pop();
      if (old.el && old.el.parentNode) old.el.parentNode.removeChild(old.el);
      if (old.wrap && old.wrap.parentNode) old.wrap.parentNode.removeChild(old.wrap);
    }
    /* keep defs + pin layer, remove others */
    Array.prototype.slice.call(layer.querySelectorAll('.lantern')).forEach(function (n) { n.remove(); });
    if (!layer.querySelector('.lantern-defs')) {
      const defs = document.createElementNS(SVG_NS, 'svg');
      defs.setAttribute('class', 'lantern-defs');
      defs.setAttribute('aria-hidden', 'true');
      defs.setAttribute('focusable', 'false');
      defs.setAttribute('width', '0');
      defs.setAttribute('height', '0');
      defs.innerHTML = DEFS;
      layer.insertBefore(defs, layer.firstChild);
    }

    const layout = LAYOUTS[state.count] || LAYOUTS[6];
    state.styles.forEach(function (style, i) {
      const pos = layout[i] || layout[layout.length - 1];
      const el = document.createElement('div');
      el.className = 'lantern' + (state.lit[i] ? ' lit is-lit' : ' is-dim');
      el.dataset.idx = String(i);
      el.dataset.style = style;
      el.style.left = pos.x + '%';
      el.style.setProperty('--drop', pos.drop + 'px');
      el.style.setProperty('--ls', String(pos.s));
      el.setAttribute('role', 'button');
      el.setAttribute('tabindex', '0');
      el.setAttribute('aria-label', STYLE_NAMES[style] + '，点击点亮或熄灭，可拖动轻摇');
      el.setAttribute('aria-pressed', state.lit[i] ? 'true' : 'false');
      el.innerHTML =
        '<div class="lantern-wire" aria-hidden="true"></div>' +
        '<div class="lantern-swing">' +
          '<div class="lantern-halo" aria-hidden="true"></div>' +
          '<svg class="lantern-art lantern-svg" viewBox="0 0 120 228" aria-hidden="true" focusable="false">' +
            svgMarkup(style, i) +
          '</svg>' +
        '</div>';
      layer.appendChild(el);

      const seed = i % 2 === 0 ? 1 : -1;
      const l = {
        idx: i,
        el: el,
        swing: el.querySelector('.lantern-swing'),
        tassel: el.querySelector('.tassel-group'),
        style: style,
        xPct: pos.x,
        drop: pos.drop,
        scale: pos.s,
        angle: seed * 0.028 + (i - state.count / 2) * 0.003,
        vel: 0,
        tw: 0,
        tv: 0,
        lit: state.lit[i],
        dragging: false,
        pointerId: -1,
        lastAng: 0,
        lastT: 0,
        dragStartX: 0,
        dragStartY: 0,
        moved: false,
      };
      l.tw = l.angle * 0.25;
      lanterns.push(l);
      bindLantern(l);
      applyTransforms(l);
    });
  }

  function applyLit(l) {
    l.el.classList.toggle('lit', l.lit);
    l.el.classList.toggle('is-lit', l.lit);
    l.el.classList.toggle('is-dim', !l.lit);
    l.el.setAttribute('aria-pressed', l.lit ? 'true' : 'false');
  }

  function applyLitAll() {
    lanterns.forEach(function (l) {
      l.lit = !!state.lit[l.idx];
      applyLit(l);
    });
  }

  /* ----------------------------- physics -------------------------------- */

  function applyTransforms(l) {
    const deg = l.angle * 57.29578;
    l.swing.style.transform = 'rotate(' + deg.toFixed(2) + 'deg)';
    if (l.tassel) {
      const rel = clamp(l.tw - l.angle, -0.62, 0.62) * 57.29578;
      l.tassel.style.transform = 'rotate(' + rel.toFixed(2) + 'deg)';
    }
  }

  function step(dt, t) {
    const wind = state.wind;
    let changed = false;
    for (let i = 0; i < lanterns.length; i++) {
      const l = lanterns[i];
      if (!l.dragging) {
        const gust =
          wind * (0.55 + 0.45 * Math.sin(t * 0.83 + i * 1.7)) * (0.7 + 0.3 * Math.sin(t * 0.37 + i * 0.9)) +
          0.035 * Math.sin(t * 0.7 + i * 1.3);
        const acc = -3.1 * Math.sin(l.angle) - 0.6 * l.vel + gust * 1.05;
        l.vel += acc * dt;
        l.vel = clamp(l.vel, -4.5, 4.5);
        l.angle += l.vel * dt;
        if (l.angle > 0.62) {
          l.angle = 0.62;
          l.vel *= -0.36;
        } else if (l.angle < -0.62) {
          l.angle = -0.62;
          l.vel *= -0.36;
        }
      } else {
        l.vel *= Math.pow(0.08, dt);
      }
      /* secondary tassel: hangs toward world vertical, lags the swing */
      const tacc = -24 * l.tw - 3.0 * l.tv - l.vel * 5.2;
      l.tv += tacc * dt;
      l.tw += l.tv * dt;
      l.tw = clamp(l.tw, -0.7, 0.7);
      applyTransforms(l);
      changed = true;
    }
    return changed;
  }

  function frame(now) {
    raf = 0;
    if (paused) return;
    if (reduced) {
      applyAll(0);
      return;
    }
    const dt = clamp((now - lastT) / 1000 || 0.016, 0.001, 0.033);
    lastT = now;
    step(dt, (now - timeOrigin) / 1000);
    raf = window.requestAnimationFrame(frame);
  }

  function ensureLoop() {
    if (raf || paused || reduced || !lanterns.length) return;
    lastT = window.performance && performance.now ? performance.now() : Date.now();
    raf = window.requestAnimationFrame(frame);
  }

  function applyAll(reset) {
    lanterns.forEach(function (l) {
      if (reset) {
        l.angle = 0;
        l.vel = 0;
        l.tw = 0;
        l.tv = 0;
      }
      applyTransforms(l);
    });
  }

  /* --------------------------- interaction ------------------------------ */

  function updateDrag(l, e) {
    const anchorX = (window.innerWidth * l.xPct) / 100;
    const dx = e.clientX - anchorX;
    const dy = Math.max(60, e.clientY);
    const ang = clamp(Math.atan2(dx, dy), -0.72, 0.72);
    const now = window.performance && performance.now ? performance.now() : Date.now();
    const dt = (now - l.lastT) / 1000;
    if (dt > 0.004) {
      l.vel = clamp(((ang - l.lastAng) / dt) * 0.7, -5, 5);
      l.lastAng = ang;
      l.lastT = now;
    }
    l.angle = ang;
    const dist = Math.hypot(e.clientX - l.dragStartX, e.clientY - l.dragStartY);
    if (dist > 5) l.moved = true;
  }

  function bindLantern(l) {
    const el = l.el;

    el.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      l.dragging = true;
      l.pointerId = e.pointerId;
      l.dragStartX = e.clientX;
      l.dragStartY = e.clientY;
      l.moved = false;
      l.lastAng = l.angle;
      l.lastT = window.performance && performance.now ? performance.now() : Date.now();
      el.classList.add('dragging');
      try { el.setPointerCapture(e.pointerId); } catch (err) { /* ok */ }
      updateDrag(l, e);
      ensureLoop();
    });

    el.addEventListener('pointermove', function (e) {
      if (l.dragging && e.pointerId === l.pointerId) {
        updateDrag(l, e);
        return;
      }
      if (l.dragging || reduced) return;
      /* mouse brush: a passing cursor breathes a gentle breeze */
      if (e.pointerType === 'mouse' && typeof e.movementX === 'number' && Math.abs(e.movementX) < 70) {
        l.vel = clamp(l.vel + e.movementX * 0.00055, -1.6, 1.6);
        ensureLoop();
      }
    });

    const finishDrag = function (e) {
      if (!l.dragging) return;
      if (e && e.pointerId !== undefined && e.pointerId !== l.pointerId) return;
      l.dragging = false;
      l.pointerId = -1;
      el.classList.remove('dragging');
      try { el.releasePointerCapture(e.pointerId); } catch (err) { /* ok */ }
      if (!l.moved && e && e.type === 'pointerup') {
        toggleOne(l.idx);
      }
      ensureLoop();
    };
    el.addEventListener('pointerup', finishDrag);
    el.addEventListener('pointercancel', finishDrag);

    el.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        e.stopPropagation();
        toggleOne(l.idx);
      }
    });
  }

  function toggleOne(idx) {
    if (!lanterns[idx]) return;
    state.lit[idx] = !state.lit[idx];
    lanterns[idx].lit = state.lit[idx];
    /* little nudge so the lantern responds physically */
    lanterns[idx].vel += lanterns[idx].angle >= 0 ? 0.22 : -0.22;
    applyLit(lanterns[idx]);
    const cel = lanterns[idx].el;
    cel.classList.remove('just-toggled');
    void cel.offsetWidth;
    cel.classList.add('just-toggled');
    window.setTimeout(function () { cel.classList.remove('just-toggled'); }, 520);
    if (SF.audio && typeof SF.audio.chime === 'function') {
      SF.audio.chime(state.lit[idx] ? 620 + idx * 36 : 392, 0.45);
    }
    ensureLoop();
    emit();
  }

  function setLit(idx, on) {
    if (!lanterns[idx]) return;
    state.lit[idx] = !!on;
    lanterns[idx].lit = !!on;
    applyLit(lanterns[idx]);
  }

  function setAllLit(on) {
    state.lit = state.lit.map(function () { return !!on; });
    applyLitAll();
    emit();
  }

  function dimAll() {
    setAllLit(false);
    if (SF.audio && typeof SF.audio.paperTap === 'function') SF.audio.paperTap();
  }

  function lightAll() {
    setAllLit(true);
    if (SF.audio && typeof SF.audio.chime === 'function') SF.audio.chime(784, 0.5);
  }

  function staggerLight() {
    staggerTimers.forEach(function (t) { window.clearTimeout(t); });
    staggerTimers = [];
    const order = lanterns
      .map(function (l) { return l.idx; })
      .sort(function (a, b) { return lanterns[a].xPct - lanterns[b].xPct; });
    let k = 0;
    order.forEach(function (idx) {
      if (state.lit[idx]) return;
      const delay = 120 + k * 135;
      k++;
      const timer = window.setTimeout(function () {
        setLit(idx, true);
        const l = lanterns[idx];
        if (l) l.vel += l.xPct < 50 ? 0.16 : -0.16;
        if (SF.audio && typeof SF.audio.chime === 'function') SF.audio.chime(587 + k * 34, 0.5);
        ensureLoop();
        emit();
      }, delay);
      staggerTimers.push(timer);
    });
    if (k === 0) {
      /* all already lit — a soft ripple across the lanterns */
      order.forEach(function (idx, n) {
        const timer = window.setTimeout(function () {
          const l = lanterns[idx];
          if (l) {
            l.vel += l.xPct < 50 ? -0.3 : 0.3;
            ensureLoop();
          }
        }, n * 90);
        staggerTimers.push(timer);
      });
    }
  }

  function anyLit() {
    return lanterns.some(function (l) { return l.lit; });
  }

  function areAllLit() {
    return lanterns.length > 0 && lanterns.every(function (l) { return l.lit; });
  }

  function nudge(x, y, power) {
    if (reduced) return;
    power = typeof power === 'number' && isFinite(power) ? clamp(power, 0, 2) : 0.6;
    lanterns.forEach(function (l) {
      let cx = (window.innerWidth * l.xPct) / 100;
      let cy = 180;
      try {
        const r = l.el.getBoundingClientRect();
        if (r.width > 4) {
          cx = r.left + r.width / 2;
          cy = r.top + r.height / 2;
        }
      } catch (err) { /* use estimates */ }
      const dx = cx - x;
      const dy = cy - y;
      const dist = Math.hypot(dx, dy);
      const radius = Math.max(360, window.innerWidth * 0.42);
      if (dist > radius) return;
      const falloff = Math.pow(1 - dist / radius, 1.4);
      const hdir = dx / Math.max(80, Math.abs(dx) + Math.abs(dy) * 0.4);
      const impulse = clamp(power * falloff * 2.1, 0, 1.8) * hdir;
      l.vel = clamp(l.vel + impulse, -4.2, 4.2);
      l.tv += -impulse * 1.6;
    });
    ensureLoop();
  }

  /* ------------------------------- public API --------------------------- */

  function getState() {
    return {
      count: state.count,
      wind: state.wind,
      styles: state.styles.slice(),
      lit: state.lit.slice(),
    };
  }

  function getPoses() {
    return lanterns.map(function (l) {
      return {
        idx: l.idx,
        xPct: l.xPct,
        drop: l.drop,
        scale: l.scale,
        style: l.style,
        lit: l.lit,
        theta: l.angle,
        tassel: clamp(l.tw - l.angle, -0.62, 0.62),
      };
    });
  }

  function getAnchors() {
    return lanterns.map(function (l) {
      return { idx: l.idx, xPct: l.xPct, drop: l.drop, scale: l.scale };
    });
  }

  function setWind(v) {
    state.wind = clamp(Number(v) || 0, 0, 1);
    ensureLoop();
    emit();
  }

  function rebuild() {
    buildLanterns();
    applyLitAll();
    ensureLoop();
  }

  function setCount(n) {
    n = normalizeCount(n);
    if (n === state.count) return;
    const oldStyles = state.styles.slice();
    const oldLit = state.lit.slice();
    state.count = n;
    state.styles = defaultStyles(n);
    state.lit = [];
    for (let i = 0; i < n; i++) {
      if (i < oldStyles.length) state.styles[i] = oldStyles[i];
      state.lit.push(i < oldLit.length ? oldLit[i] : true);
    }
    rebuild();
    emit();
  }

  function setAllStyle(style) {
    if (STYLES.indexOf(style) < 0) return;
    state.styles = state.styles.map(function () { return style; });
    rebuild();
    emit();
  }

  function setReduced(on) {
    reduced = !!on;
    layer.classList.toggle('reduced-motion', reduced);
    if (reduced) {
      applyAll(0);
    } else {
      ensureLoop();
    }
  }

  function setPaused(on) {
    paused = !!on;
    if (paused) {
      if (raf) {
        window.cancelAnimationFrame(raf);
        raf = 0;
      }
    } else {
      ensureLoop();
    }
  }

  function resetDefaults() {
    state = normalizeState(null);
    rebuild();
    emit();
  }

  function init(opts) {
    opts = opts || {};
    layer = document.getElementById('lantern-layer');
    if (!layer) return;
    state = normalizeState({
      count: opts.count,
      wind: opts.wind,
      styles: opts.styles,
      lit: opts.lit,
    });
    reduced = !!opts.reducedMotion;
    onChange = opts.onChange || null;
    layer.classList.toggle('reduced-motion', reduced);
    layer.innerHTML = '';
    lanterns = [];
    timeOrigin = window.performance && performance.now ? performance.now() : Date.now();
    buildLanterns();
    applyLitAll();
    if (!started) {
      started = true;
      document.addEventListener('visibilitychange', function () {
        setPaused(document.hidden);
      });
    }
    if (document.hidden) paused = true;
    ensureLoop();
  }

  /* keep public surface intentionally compatible + extended */
  SF.lanterns = {
    COUNTS: COUNTS,
    STYLES: STYLES,
    STYLE_NAMES: STYLE_NAMES,
    defaultStyles: defaultStyles,
    init: init,
    getState: getState,
    getPoses: getPoses,
    getAnchors: getAnchors,
    anyLit: anyLit,
    areAllLit: areAllLit,
    dimAll: dimAll,
    lightAll: lightAll,
    staggerLight: staggerLight,
    setAllStyle: setAllStyle,
    setWind: setWind,
    setCount: setCount,
    toggleOne: toggleOne,
    nudge: nudge,
    setReduced: setReduced,
    setPaused: setPaused,
    resetDefaults: resetDefaults,
  };
})();
