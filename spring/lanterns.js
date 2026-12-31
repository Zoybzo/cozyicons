/* 春宵暖灯 · Interactive hanging lanterns.
 * 4 handcrafted SVG styles (palace / round / persimmon / carousel), real
 * damped pendulum physics driven by wind + mouse brush + firework shockwaves,
 * drag & release, click to toggle lit / dimmed, crisp warm halo flicker and a
 * secondary-phase silk tassel. Zero dependencies.
 */
(function () {
  'use strict';

  const SF = (window.SF = window.SF || {});
  const STYLES = ['palace', 'round', 'persimmon', 'carousel'];
  const STYLE_NAMES = { palace: '宫灯', round: '圆灯', persimmon: '柿柿如意', carousel: '走马灯' };
  const VALID_COUNTS = [4, 6, 8];
  const ANCHORS = {
    4: [10, 18, 82, 90],
    6: [5.2, 11.5, 17.8, 82.2, 88.5, 94.8],
    8: [4.5, 9.5, 14.5, 19.5, 80.5, 85.5, 90.5, 95.5],
  };
  const DEFAULT_STYLES = {
    4: ['round', 'palace', 'palace', 'round'],
    6: ['round', 'palace', 'persimmon', 'persimmon', 'palace', 'round'],
    8: ['round', 'palace', 'persimmon', 'carousel', 'carousel', 'persimmon', 'palace', 'round'],
  };
  const CHIME_NOTES = [523.25, 587.33, 659.25, 783.99, 880.0, 739.99, 659.25, 587.33];
  const G_OVER_L = 16.8;

  let opts = {};
  let layerEl = null;
  let cordSvg = null;
  let cordPath = null;
  let cordShadow = null;
  let cordThread = null;
  let lanterns = [];
  let count = 6;
  let wind = 0.5;
  let reduced = false;
  let paused = false;
  let initialized = false;
  let rafId = 0;
  let lastTs = 0;
  let simT = 0;
  let drag = null;
  let lastPointer = null;
  let lightTimers = [];

  // ---------------------------------------------------------------- helpers
  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }
  function getW() {
    return Math.max(1, window.innerWidth);
  }
  function cordY(xPx, W) {
    const t = clamp((xPx + 20) / (W + 40), 0, 1);
    return 4 + 124 * t * (1 - t);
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
  function clearLightTimers() {
    for (let i = 0; i < lightTimers.length; i++) clearTimeout(lightTimers[i]);
    lightTimers = [];
  }

  // ---------------------------------------------------------------- SVG art
  function tasselSvg(p, color, light) {
    const g = 'url(#' + p + '-gold)';
    return (
      '<g class="tassel-group">' +
        '<line x1="60" y1="146" x2="60" y2="163" stroke="' + g + '" stroke-width="2.4"/>' +
        '<circle cx="60" cy="160" r="5" fill="' + g + '" stroke="#7B5A22" stroke-width="0.9"/>' +
        '<rect x="54.5" y="167" width="11" height="5.4" rx="2.7" fill="' + g + '" stroke="#7B5A22" stroke-width="0.7"/>' +
        '<path d="M57 172 C 53 186, 52 204, 53.5 221" stroke="' + color + '" stroke-width="2.6" fill="none" stroke-linecap="round"/>' +
        '<path d="M59.2 172 C 58 188, 57 206, 58 224" stroke="' + light + '" stroke-width="2.2" fill="none" stroke-linecap="round"/>' +
        '<path d="M60.8 172 C 62 188, 63 206, 62 224" stroke="' + light + '" stroke-width="2.2" fill="none" stroke-linecap="round"/>' +
        '<path d="M63 172 C 67 186, 68 204, 66.5 221" stroke="' + color + '" stroke-width="2.6" fill="none" stroke-linecap="round"/>' +
        '<path d="M58 175 C 55.5 188, 54.5 204, 55.5 218" stroke="' + color + '" stroke-width="1" fill="none" stroke-linecap="round" opacity="0.7"/>' +
        '<path d="M62 175 C 64.5 188, 65.5 204, 64.5 218" stroke="' + color + '" stroke-width="1" fill="none" stroke-linecap="round" opacity="0.7"/>' +
      '</g>'
    );
  }

  function goldDef(p) {
    return (
      '<linearGradient id="' + p + '-gold" x1="0" y1="0" x2="0" y2="1">' +
        '<stop offset="0" stop-color="#F7E6B8"/>' +
        '<stop offset=".45" stop-color="#D4A853"/>' +
        '<stop offset="1" stop-color="#A97C32"/>' +
      '</linearGradient>'
    );
  }

  function palaceSvg(p) {
    const g = 'url(#' + p + '-gold)';
    return (
      '<defs>' + goldDef(p) +
        '<linearGradient id="' + p + '-silk" x1="0" y1="0" x2="0" y2="1">' +
          '<stop offset="0" stop-color="#FDF6E4"/><stop offset=".55" stop-color="#F1DCB0"/><stop offset="1" stop-color="#E2BE83"/>' +
        '</linearGradient>' +
        '<linearGradient id="' + p + '-red" x1="0" y1="0" x2="0" y2="1">' +
          '<stop offset="0" stop-color="#D9583F"/><stop offset=".5" stop-color="#B83B2E"/><stop offset="1" stop-color="#8A221B"/>' +
        '</linearGradient>' +
      '</defs>' +
      '<circle cx="60" cy="5" r="3.4" fill="' + g + '" stroke="#6B4A1B" stroke-width="0.8"/>' +
      '<line x1="60" y1="8" x2="60" y2="34" stroke="' + g + '" stroke-width="2.6"/>' +
      // top eave
      '<path d="M23 47 L60 30 L97 47 L91 53 L29 53 Z" fill="#352823" stroke="' + g + '" stroke-width="1.6" stroke-linejoin="round"/>' +
      '<circle cx="60" cy="27" r="4" fill="' + g + '" stroke="#7B5A22" stroke-width="0.7"/>' +
      '<path d="M28 50 L92 50" stroke="' + g + '" stroke-width="1.2" opacity="0.9"/>' +
      // carved walnut frame + silk panels
      '<path d="M34 53 L86 53 L91 62 L91 134 L86 143 L34 143 L29 134 L29 62 Z" fill="#3A281F" stroke="' + g + '" stroke-width="1.9" stroke-linejoin="round"/>' +
      '<path d="M33 62 L45 56 L45 139 L33 134 Z" fill="url(#' + p + '-red)"/>' +
      '<path d="M87 62 L75 56 L75 139 L87 134 Z" fill="url(#' + p + '-red)"/>' +
      '<rect x="45" y="56" width="30" height="83" fill="url(#' + p + '-silk)"/>' +
      '<rect x="45" y="56" width="30" height="83" fill="none" stroke="' + g + '" stroke-width="1.5"/>' +
      // carved gold medallion + ruyi lines
      '<ellipse cx="60" cy="82" rx="9.5" ry="13" fill="none" stroke="#BE9245" stroke-width="1.6"/>' +
      '<ellipse cx="60" cy="82" rx="4.6" ry="6.6" fill="#B83B2E" opacity="0.85"/>' +
      '<path d="M49 108 q11 -8 22 0 M49 116 q11 8 22 0" stroke="#BE9245" stroke-width="1.4" fill="none"/>' +
      '<path d="M51 128 q9 -6 18 0" stroke="#BE9245" stroke-width="1.2" fill="none"/>' +
      '<path d="M45 64 h30" stroke="' + g + '" stroke-width="1.2" opacity="0.8"/>' +
      // gold ribs
      '<line x1="35" y1="61" x2="35" y2="135" stroke="' + g + '" stroke-width="2"/>' +
      '<line x1="45.6" y1="55" x2="45.6" y2="140" stroke="' + g + '" stroke-width="2.4"/>' +
      '<line x1="74.4" y1="55" x2="74.4" y2="140" stroke="' + g + '" stroke-width="2.4"/>' +
      '<line x1="85" y1="61" x2="85" y2="135" stroke="' + g + '" stroke-width="2"/>' +
      // bottom eave
      '<path d="M29 143 L91 143 L96 150 L60 157 L24 150 Z" fill="#352823" stroke="' + g + '" stroke-width="1.6" stroke-linejoin="round"/>' +
      '<path d="M36 148 L84 148" stroke="' + g + '" stroke-width="1.1" opacity="0.85"/>' +
      tasselSvg(p, '#D4A853', '#F4DFAA') +
      '</svg>'
    );
  }

  function roundSvg(p) {
    const g = 'url(#' + p + '-gold)';
    return (
      '<defs>' + goldDef(p) +
        '<linearGradient id="' + p + '-red" x1="0" y1="0" x2="0" y2="1">' +
          '<stop offset="0" stop-color="#E26546"/><stop offset=".48" stop-color="#B83B2E"/><stop offset="1" stop-color="#7B1F1A"/>' +
        '</linearGradient>' +
        '<radialGradient id="' + p + '-glow" cx=".42" cy=".38" r=".7">' +
          '<stop offset="0" stop-color="#FFD9A8" stop-opacity=".55"/><stop offset=".55" stop-color="#FFB86C" stop-opacity=".12"/><stop offset="1" stop-color="#000" stop-opacity="0"/>' +
        '</radialGradient>' +
      '</defs>' +
      '<circle cx="60" cy="5" r="3.4" fill="' + g + '" stroke="#6B4A1B" stroke-width="0.8"/>' +
      '<line x1="60" y1="8" x2="60" y2="34" stroke="' + g + '" stroke-width="2.6"/>' +
      '<rect x="47" y="33" width="26" height="11" rx="4" fill="' + g + '" stroke="#7B5A22" stroke-width="1"/>' +
      '<rect x="52" y="30" width="16" height="5" rx="2.5" fill="' + g + '" stroke="#7B5A22" stroke-width="0.7"/>' +
      '<ellipse cx="60" cy="94" rx="36" ry="47" fill="url(#' + p + '-red)" stroke="#6E1B16" stroke-width="1.1"/>' +
      '<ellipse cx="60" cy="94" rx="34" ry="45" fill="url(#' + p + '-glow)"/>' +
      '<path d="M60 47 C 35 60, 35 128, 60 141" fill="none" stroke="#7B1F1A" stroke-width="1.6" opacity="0.55"/>' +
      '<path d="M60 47 C 85 60, 85 128, 60 141" fill="none" stroke="#7B1F1A" stroke-width="1.6" opacity="0.55"/>' +
      '<path d="M60 47 C 46 61, 46 127, 60 141" fill="none" stroke="#7B1F1A" stroke-width="1.1" opacity="0.38"/>' +
      '<path d="M60 47 C 74 61, 74 127, 60 141" fill="none" stroke="#7B1F1A" stroke-width="1.1" opacity="0.38"/>' +
      '<ellipse cx="60" cy="53" rx="25" ry="5.6" fill="none" stroke="' + g + '" stroke-width="1.9" opacity="0.95"/>' +
      '<ellipse cx="60" cy="135" rx="25" ry="5.6" fill="none" stroke="' + g + '" stroke-width="1.9" opacity="0.95"/>' +
      '<ellipse cx="47" cy="80" rx="8.5" ry="15" fill="#FFE2C2" opacity="0.16"/>' +
      '<circle cx="60" cy="94" r="13.5" fill="#8A221B" opacity="0.55"/>' +
      '<circle cx="60" cy="94" r="13.5" fill="none" stroke="' + g + '" stroke-width="1.8"/>' +
      '<path d="M60 84.5 L69 94 L60 103.5 L51 94 Z" fill="none" stroke="' + g + '" stroke-width="1.5"/>' +
      '<circle cx="60" cy="94" r="2.7" fill="' + g + '"/>' +
      '<rect x="48" y="140" width="24" height="8" rx="3.2" fill="' + g + '" stroke="#7B5A22" stroke-width="0.9"/>' +
      '<rect x="53" y="147" width="14" height="4.5" rx="2.2" fill="#B8863B"/>' +
      tasselSvg(p, '#B83B2E', '#F0A070') +
      '</svg>'
    );
  }

  function persimmonSvg(p) {
    const g = 'url(#' + p + '-gold)';
    return (
      '<defs>' + goldDef(p) +
        '<linearGradient id="' + p + '-orange" x1="0" y1="0" x2="0" y2="1">' +
          '<stop offset="0" stop-color="#F9AD64"/><stop offset=".5" stop-color="#D96A32"/><stop offset="1" stop-color="#A8431C"/>' +
        '</linearGradient>' +
        '<radialGradient id="' + p + '-glow" cx=".4" cy=".36" r=".72">' +
          '<stop offset="0" stop-color="#FFE6BC" stop-opacity=".5"/><stop offset=".55" stop-color="#FFC07A" stop-opacity=".12"/><stop offset="1" stop-color="#000" stop-opacity="0"/>' +
        '</radialGradient>' +
      '</defs>' +
      '<circle cx="60" cy="5" r="3.4" fill="' + g + '" stroke="#6B4A1B" stroke-width="0.8"/>' +
      '<line x1="60" y1="8" x2="60" y2="30" stroke="' + g + '" stroke-width="2.6"/>' +
      // plump persimmon body
      '<path d="M60 45 C 93 45, 103 73, 99 100 C 95 128, 79 146, 60 146 C 41 146, 25 128, 21 100 C 17 73, 27 45, 60 45 Z" fill="url(#' + p + '-orange)" stroke="#8F3B18" stroke-width="1.1"/>' +
      '<path d="M60 45 C 93 45, 103 73, 99 100 C 95 128, 79 146, 60 146 C 41 146, 25 128, 21 100 C 17 73, 27 45, 60 45 Z" fill="url(#' + p + '-glow)"/>' +
      // ribs
      '<path d="M60 49 C 40 63, 34 98, 43 132" fill="none" stroke="#B04A20" stroke-width="1.7" opacity="0.55"/>' +
      '<path d="M60 49 C 80 63, 86 98, 77 132" fill="none" stroke="#B04A20" stroke-width="1.7" opacity="0.55"/>' +
      '<path d="M60 49 C 51 65, 48 102, 52 140" fill="none" stroke="#B04A20" stroke-width="1.1" opacity="0.4"/>' +
      '<path d="M60 49 C 69 65, 72 102, 68 140" fill="none" stroke="#B04A20" stroke-width="1.1" opacity="0.4"/>' +
      '<ellipse cx="44" cy="82" rx="8" ry="15" fill="#FFE8C8" opacity="0.2" transform="rotate(-18 44 82)"/>' +
      // jade calyx leaves + stem
      '<path d="M60 48 C 48 33, 29 34, 19 45 C 34 53, 50 53, 60 48 Z" fill="#4F7B6C" stroke="#2F4F45" stroke-width="0.9"/>' +
      '<path d="M60 48 C 72 33, 91 34, 101 45 C 86 53, 70 53, 60 48 Z" fill="#4F7B6C" stroke="#2F4F45" stroke-width="0.9"/>' +
      '<path d="M60 47 C 51 32, 43 27, 33 25 C 41 36, 52 44, 60 47 Z" fill="#679E8B" stroke="#2F4F45" stroke-width="0.8"/>' +
      '<path d="M60 47 C 69 32, 77 27, 87 25 C 79 36, 68 44, 60 47 Z" fill="#679E8B" stroke="#2F4F45" stroke-width="0.8"/>' +
      '<path d="M60 49 L52 40 M60 49 L68 40 M60 49 L59 39" stroke="#2F4F45" stroke-width="0.8" opacity="0.55" fill="none"/>' +
      '<rect x="57.2" y="23" width="5.6" height="21" rx="2.6" fill="#352823"/>' +
      '<circle cx="60" cy="22" r="3.2" fill="' + g + '" stroke="#7B5A22" stroke-width="0.7"/>' +
      // tiny gold charm + bottom calyx nub
      '<circle cx="60" cy="146" r="4" fill="' + g + '" stroke="#7B5A22" stroke-width="0.8"/>' +
      tasselSvg(p, '#D96A32', '#F5B680') +
      '</svg>'
    );
  }

  function carouselTile(base) {
    const c = '#4A2712';
    return (
      '<g transform="translate(' + base + ' 0)">' +
        // miniature lantern
        '<g transform="translate(4 84)">' +
          '<line x1="8" y1="0" x2="8" y2="6" stroke="' + c + '" stroke-width="1.3"/>' +
          '<rect x="4" y="6" width="8" height="2.2" rx="1" fill="' + c + '"/>' +
          '<ellipse cx="8" cy="17" rx="6.5" ry="9" fill="' + c + '"/>' +
          '<rect x="5" y="26" width="6" height="2.2" rx="1" fill="' + c + '"/>' +
          '<line x1="8" y1="28" x2="8" y2="36" stroke="' + c + '" stroke-width="1.3"/>' +
        '</g>' +
        // auspicious cloud
        '<g transform="translate(0 0)">' +
          '<path d="M28 109 a4.5 4.5 0 0 1 4 -6 a6 6 0 0 1 11 1 a5 5 0 0 1 2 9.5 h-14 a4.5 4.5 0 0 1 -3 -4.5 z" fill="' + c + '"/>' +
          '<path d="M27 115 h22" stroke="' + c + '" stroke-width="1.4" stroke-linecap="round"/>' +
        '</g>' +
        // tiered pagoda
        '<g transform="translate(0 0)">' +
          '<path d="M52 83 L43 94 L61 94 Z" fill="' + c + '"/>' +
          '<rect x="46" y="94" width="12" height="5" fill="' + c + '"/>' +
          '<path d="M52 96 L40 107 L64 107 Z" fill="' + c + '"/>' +
          '<rect x="44" y="107" width="16" height="5" fill="' + c + '"/>' +
          '<path d="M52 108 L38 119 L66 119 Z" fill="' + c + '"/>' +
          '<rect x="43" y="119" width="18" height="4.5" fill="' + c + '"/>' +
        '</g>' +
        // pine tree
        '<g transform="translate(0 0)">' +
          '<path d="M76 83 L67 99 L85 99 Z M76 91 L65 109 L87 109 Z M76 100 L63 118 L89 118 Z" fill="' + c + '"/>' +
          '<rect x="74.8" y="118" width="2.4" height="8" fill="' + c + '"/>' +
        '</g>' +
      '</g>'
    );
  }

  function carouselSvg(p) {
    const g = 'url(#' + p + '-gold)';
    return (
      '<defs>' + goldDef(p) +
        '<linearGradient id="' + p + '-amber" x1="0" y1="0" x2="0" y2="1">' +
          '<stop offset="0" stop-color="#FBE3A8"/><stop offset=".5" stop-color="#EDB35D"/><stop offset="1" stop-color="#C87332"/>' +
        '</linearGradient>' +
        '<clipPath id="' + p + '-clip"><rect x="38" y="69" width="44" height="62" rx="2"/></clipPath>' +
      '</defs>' +
      '<circle cx="60" cy="5" r="3.4" fill="' + g + '" stroke="#6B4A1B" stroke-width="0.8"/>' +
      '<line x1="60" y1="8" x2="60" y2="34" stroke="' + g + '" stroke-width="2.6"/>' +
      // wooden pagoda roof
      '<path d="M25 50 L60 31 L95 50 L89 56 L31 56 Z" fill="#352823" stroke="' + g + '" stroke-width="1.6" stroke-linejoin="round"/>' +
      '<circle cx="60" cy="28" r="4" fill="' + g + '" stroke="#7B5A22" stroke-width="0.7"/>' +
      '<path d="M30 53 L90 53" stroke="' + g + '" stroke-width="1.1" opacity="0.9"/>' +
      // amber paper drum
      '<rect x="31" y="56" width="58" height="84" rx="8" fill="url(#' + p + '-amber)" stroke="#6B3A1B" stroke-width="1.4"/>' +
      '<rect x="36" y="68" width="48" height="64" rx="2" fill="#9C5A25" opacity="0.3"/>' +
      // rotating cutout shadow band
      '<g clip-path="url(#' + p + '-clip)">' +
        '<g class="carousel-shadow" transform="translate(0 0)">' +
          carouselTile(-88) + carouselTile(0) + carouselTile(88) +
        '</g>' +
      '</g>' +
      // paper highlight + gold bands + side posts
      '<rect x="40" y="60" width="7" height="72" fill="#FFF1D0" opacity="0.22" rx="3"/>' +
      '<rect x="31" y="56" width="58" height="8" fill="' + g + '" opacity="0.95"/>' +
      '<rect x="31" y="132" width="58" height="8" fill="' + g + '" opacity="0.95"/>' +
      '<line x1="31" y1="60" x2="89" y2="60" stroke="#8A6326" stroke-width="0.9" opacity="0.7"/>' +
      '<line x1="31" y1="136" x2="89" y2="136" stroke="#8A6326" stroke-width="0.9" opacity="0.7"/>' +
      '<rect x="34" y="60" width="3.4" height="76" rx="1.7" fill="' + g + '"/>' +
      '<rect x="82.6" y="60" width="3.4" height="76" rx="1.7" fill="' + g + '"/>' +
      '<path d="M37 69 h46" stroke="' + g + '" stroke-width="1.3"/>' +
      '<path d="M37 131 h46" stroke="' + g + '" stroke-width="1.3"/>' +
      '<rect x="42" y="139" width="36" height="8" rx="3" fill="' + g + '" stroke="#7B5A22" stroke-width="0.9"/>' +
      '<rect x="51" y="146" width="18" height="4.5" rx="2.2" fill="#B8863B"/>' +
      tasselSvg(p, '#D4A853', '#F4DFAA') +
      '</svg>'
    );
  }

  function svgFor(style, idx) {
    const p = 'lf-' + idx;
    let inner;
    if (style === 'palace') inner = palaceSvg(p);
    else if (style === 'persimmon') inner = persimmonSvg(p);
    else if (style === 'carousel') inner = carouselSvg(p);
    else inner = roundSvg(p);
    return '<svg class="lantern-svg" viewBox="0 0 120 232" aria-hidden="true" focusable="false">' + inner;
  }

  function ariaFor(l) {
    return STYLE_NAMES[l.style] + '，' + (l.lit ? '已点亮' : '已熄灭') + '，点击切换明暗，拖动可摇晃';
  }

  // ---------------------------------------------------------------- DOM
  function createLantern(i, xPct, style, lit) {
    const el = document.createElement('div');
    el.className = 'lantern' + (lit ? ' lit' : '');
    el.dataset.idx = String(i);
    el.dataset.style = style;
    el.style.left = xPct + '%';
    el.innerHTML =
      '<div class="lantern-swing">' +
        '<div class="lantern-halo" aria-hidden="true"></div>' +
        '<div class="lantern-art" role="button" tabindex="0">' + svgFor(style, i) + '</div>' +
      '</div>';
    const L = {
      idx: i,
      xPct: xPct,
      anchorX: 0,
      anchorY: 0,
      theta: 0,
      omega: 0,
      lit: lit,
      style: style,
      phase: i * 1.73 + (xPct < 50 ? 0.0 : 1.1),
      tassel: 0,
      tasselVel: 0,
      dragging: false,
      el: el,
      swingEl: el.querySelector('.lantern-swing'),
      haloEl: el.querySelector('.lantern-halo'),
      artEl: el.querySelector('.lantern-art'),
      tasselEl: el.querySelector('.tassel-group'),
      carouselEl: el.querySelector('.carousel-shadow'),
    };
    L.artEl.setAttribute('aria-label', ariaFor(L));
    L.artEl.addEventListener('pointerdown', function (ev) {
      onPointerDown(ev, L);
    });
    L.artEl.addEventListener('dblclick', function (ev) {
      ev.preventDefault();
      cycleStyle(L.idx);
    });
    L.artEl.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter' || ev.key === ' ') {
        ev.preventDefault();
        toggleLit(L.idx);
      }
    });
    layerEl.appendChild(el);
    return L;
  }

  function rebuild(styles, lits) {
    clearLightTimers();
    drag = null;
    if (layerEl) layerEl.innerHTML = '';
    lanterns = [];
    const anchors = ANCHORS[count];
    const defStyles = DEFAULT_STYLES[count];
    for (let i = 0; i < count; i++) {
      const style = styles && STYLES.indexOf(styles[i]) >= 0 ? styles[i] : defStyles[i];
      const lit = lits && typeof lits[i] === 'boolean' ? lits[i] : true;
      lanterns.push(createLantern(i, anchors[i], style, lit));
    }
    relayout();
  }

  function relayout() {
    if (!cordSvg) return;
    const W = getW();
    const H = 120;
    cordSvg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    cordSvg.setAttribute('width', W);
    cordSvg.setAttribute('height', H);
    const d = 'M -20 4 Q ' + (W / 2).toFixed(1) + ' 66 ' + (W + 20).toFixed(1) + ' 4';
    if (cordPath) cordPath.setAttribute('d', d);
    if (cordShadow) cordShadow.setAttribute('d', d);
    if (cordThread) cordThread.setAttribute('d', d);
    for (let i = 0; i < lanterns.length; i++) {
      const l = lanterns[i];
      const xPx = (l.xPct / 100) * W;
      const y = cordY(xPx, W);
      l.anchorX = xPx;
      l.anchorY = y;
      l.el.style.top = y.toFixed(2) + 'px';
    }
  }

  // ---------------------------------------------------------------- lit state
  function setLitInternal(l, lit) {
    l.lit = !!lit;
    l.el.classList.toggle('lit', l.lit);
    l.artEl.setAttribute('aria-label', ariaFor(l));
  }

  function setLit(idx, lit) {
    const l = lanterns[idx];
    if (!l) return false;
    const changed = l.lit !== !!lit;
    setLitInternal(l, lit);
    if (changed && l.lit) play('chime', CHIME_NOTES[idx % CHIME_NOTES.length]);
    notify();
    return l.lit;
  }

  function toggleLit(idx) {
    const l = lanterns[idx];
    if (!l) return false;
    const next = !l.lit;
    setLitInternal(l, next);
    l.el.classList.remove('just-toggled');
    void l.el.offsetWidth;
    l.el.classList.add('just-toggled');
    if (next) {
      play('chime', CHIME_NOTES[idx % CHIME_NOTES.length]);
      if (opts.onToggle) {
        try {
          opts.onToggle(idx, next);
        } catch (err) {}
      }
    } else {
      play('chime', CHIME_NOTES[0] * 0.75);
      if (opts.onToggle) {
        try {
          opts.onToggle(idx, next);
        } catch (err) {}
      }
    }
    notify();
    return next;
  }

  function lightAll() {
    clearLightTimers();
    for (let i = 0; i < lanterns.length; i++) setLitInternal(lanterns[i], true);
    play('chime', 783.99);
    notify();
  }

  function dimAll() {
    clearLightTimers();
    for (let i = 0; i < lanterns.length; i++) setLitInternal(lanterns[i], false);
    notify();
  }

  function staggerLight() {
    clearLightTimers();
    for (let i = 0; i < lanterns.length; i++) setLitInternal(lanterns[i], false);
    const order = [];
    const n = lanterns.length;
    for (let i = 0; i < Math.ceil(n / 2); i++) {
      order.push(i);
      if (n - 1 - i !== i) order.push(n - 1 - i);
    }
    order.forEach(function (idx, step) {
      const id = window.setTimeout(function () {
        const l = lanterns[idx];
        if (!l) return;
        setLitInternal(l, true);
        l.theta += (idx < n / 2 ? 1 : -1) * 0.22;
        play('chime', CHIME_NOTES[idx % CHIME_NOTES.length]);
        if (step === order.length - 1) notify();
      }, 150 + step * 150);
      lightTimers.push(id);
    });
  }

  function areAllLit() {
    return lanterns.length > 0 && lanterns.every(function (l) {
      return l.lit;
    });
  }

  function anyLit() {
    return lanterns.some(function (l) {
      return l.lit;
    });
  }

  // ---------------------------------------------------------------- styles
  function applyStyle(l, style) {
    l.style = style;
    l.el.dataset.style = style;
    l.artEl.innerHTML = svgFor(style, l.idx);
    l.haloEl = l.el.querySelector('.lantern-halo');
    l.tasselEl = l.el.querySelector('.tassel-group');
    l.carouselEl = l.el.querySelector('.carousel-shadow');
    l.artEl.setAttribute('aria-label', ariaFor(l));
  }

  function setStyle(idx, style) {
    const l = lanterns[idx];
    if (!l || STYLES.indexOf(style) < 0) return;
    applyStyle(l, style);
    notify();
  }

  function cycleStyle(idx) {
    const l = lanterns[idx];
    if (!l) return;
    const next = STYLES[(STYLES.indexOf(l.style) + 1) % STYLES.length];
    applyStyle(l, next);
    play('chime', CHIME_NOTES[(idx + 2) % CHIME_NOTES.length]);
    notify();
  }

  function setAllStyle(style) {
    if (STYLES.indexOf(style) < 0) return;
    for (let i = 0; i < lanterns.length; i++) applyStyle(lanterns[i], style);
    notify();
  }

  function setCount(n) {
    n = Number(n);
    if (VALID_COUNTS.indexOf(n) < 0 || n === count) return;
    const prev = lanterns;
    const styles = [];
    const lits = [];
    for (let i = 0; i < n; i++) {
      if (prev[i]) {
        styles.push(prev[i].style);
        lits.push(prev[i].lit);
      }
    }
    count = n;
    rebuild(styles, lits);
    notify();
  }

  function resetDefaults() {
    clearLightTimers();
    drag = null;
    count = 6;
    wind = 0.5;
    rebuild(null, null);
    notify();
  }

  // ---------------------------------------------------------------- interaction
  function onPointerDown(ev, l) {
    if (ev.button !== undefined && ev.button !== 0) return;
    if (ev.pointerType === 'mouse' && ev.button !== 0) return;
    ev.preventDefault();
    const rect = l.artEl.getBoundingClientRect();
    drag = {
      l: l,
      pointerId: ev.pointerId,
      anchorX: rect.left + rect.width / 2,
      arm: Math.max(70, rect.height * 0.56),
      startX: ev.clientX,
      startY: ev.clientY,
      t0: performance.now(),
      lastMoveT: performance.now(),
      moved: false,
    };
    l.dragging = true;
    l.omega = 0;
    l.el.classList.add('dragging');
    try {
      l.artEl.setPointerCapture(ev.pointerId);
    } catch (err) {}
  }

  function onPointerMove(ev) {
    if (drag && drag.l) {
      if (ev.pointerId !== drag.pointerId) return;
      const l = drag.l;
      const dx = ev.clientX - drag.anchorX;
      const theta = clamp(Math.atan2(dx, drag.arm) * 1.12, -1.2, 1.2);
      const now = performance.now();
      const dt = Math.max(0.008, (now - drag.lastMoveT) / 1000);
      const dTheta = theta - l.theta;
      l.theta = theta;
      l.omega = clamp((dTheta / dt) * 0.58, -4.4, 4.4);
      drag.lastMoveT = now;
      if (Math.hypot(ev.clientX - drag.startX, ev.clientY - drag.startY) > 6) drag.moved = true;
      if (ev.cancelable) ev.preventDefault();
      return;
    }

    // Gentle brush: sweep the cursor past a hanging lantern to sway it.
    const now = performance.now();
    if (lastPointer && ev.pointerType !== 'touch') {
      const dt = (now - lastPointer.t) / 1000;
      if (dt > 0.001 && dt < 0.12) {
        const vx = (ev.clientX - lastPointer.x) / dt;
        if (Math.abs(vx) > 150) {
          for (let i = 0; i < lanterns.length; i++) {
            const l = lanterns[i];
            if (l.dragging) continue;
            const rect = l.artEl.getBoundingClientRect();
            if (
              ev.clientX > rect.left - 28 &&
              ev.clientX < rect.right + 28 &&
              ev.clientY > rect.top - 16 &&
              ev.clientY < rect.bottom + 8
            ) {
              const reach = reduced ? 0.45 : 1;
              l.omega = clamp(l.omega + clamp(vx * dt * 2.6, -0.26, 0.26) * reach, -3.6, 3.6);
            }
          }
        }
      }
    }
    lastPointer = { x: ev.clientX, y: ev.clientY, t: now };
  }

  function onPointerUp(ev) {
    if (!drag) return;
    const l = drag.l;
    if (ev && ev.pointerId !== undefined && ev.pointerId !== drag.pointerId) return;
    const duration = performance.now() - drag.t0;
    const moved = drag.moved;
    const wasClick = !moved && duration < 450;
    l.dragging = false;
    l.el.classList.remove('dragging');
    try {
      l.artEl.releasePointerCapture(drag.pointerId);
    } catch (err) {}
    if (wasClick) {
      l.omega = 0;
      drag = null;
      toggleLit(l.idx);
      return;
    }
    l.omega = clamp(l.omega * 1.15, -3.8, 3.8);
    drag = null;
  }

  // ---------------------------------------------------------------- physics
  function nudge(x, y, power) {
    if (!initialized || !lanterns.length) return;
    const H = Math.max(1, window.innerHeight);
    if (y > H * 0.64) return;
    power = power || 1;
    const reach = 540;
    for (let i = 0; i < lanterns.length; i++) {
      const l = lanterns[i];
      if (l.dragging) continue;
      const lx = l.anchorX;
      const ly = l.anchorY + 100;
      const dx = lx - x;
      const dy = ly - y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < reach) {
        const str = (1 - dist / reach) * (0.45 + 0.72 * power);
        const dir = dx >= 0 ? 1 : -1;
        const jitter = 0.78 + Math.random() * 0.44;
        l.omega = clamp(l.omega + dir * str * 1.85 * jitter, -3.8, 3.8);
      }
    }
  }

  function step(dt) {
    const damping = reduced ? 1.3 : 0.52;
    const windAmp = (reduced ? 0.32 : 1) * wind;
    for (let i = 0; i < lanterns.length; i++) {
      const l = lanterns[i];
      if (!l.dragging) {
        const h = dt / 2;
        for (let s = 0; s < 2; s++) {
          const t = simT + s * h;
          const gust =
            0.62 * Math.sin(t * 0.85 + l.phase) +
            0.28 * Math.sin(t * 1.93 + l.phase * 1.9) +
            0.12 * Math.sin(t * 3.7 + l.phase * 0.6);
          const alpha = -G_OVER_L * Math.sin(l.theta) - damping * l.omega + windAmp * gust * 2.25;
          l.omega += alpha * h;
          l.theta += l.omega * h;
        }
        if (l.theta > 1.2) {
          l.theta = 1.2;
          if (l.omega > 0) l.omega *= -0.32;
        } else if (l.theta < -1.2) {
          l.theta = -1.2;
          if (l.omega < 0) l.omega *= -0.32;
        }
        if (windAmp === 0 && Math.abs(l.theta) < 0.003 && Math.abs(l.omega) < 0.003) {
          l.theta = 0;
          l.omega = 0;
        }
      }
      // Tassel secondary phase lag (damped spring chasing the swing).
      const target = l.theta * 1.35;
      l.tasselVel += (target - l.tassel) * 26 * dt - l.tasselVel * 4.2 * dt;
      l.tassel += l.tasselVel * dt;
    }
  }

  function render() {
    const deg = 180 / Math.PI;
    for (let i = 0; i < lanterns.length; i++) {
      const l = lanterns[i];
      l.swingEl.style.transform = 'rotate(' + (l.theta * deg).toFixed(2) + 'deg)';
      if (l.tasselEl) {
        const extra = clamp((l.tassel - l.theta) * 38, -60, 60);
        l.tasselEl.setAttribute('transform', 'rotate(' + extra.toFixed(2) + ' 60 160)');
      }
      if (l.haloEl) {
        if (l.lit) {
          const f =
            0.74 +
            0.12 * Math.sin(simT * 3.1 + l.phase * 3) +
            0.07 * Math.sin(simT * 7.9 + l.phase);
          l.haloEl.style.opacity = f.toFixed(3);
          const sc = 1 + 0.035 * Math.sin(simT * 2.3 + l.phase);
          l.haloEl.style.transform = 'translate(-50%, -50%) scale(' + sc.toFixed(3) + ')';
        } else {
          l.haloEl.style.opacity = '0';
        }
      }
      if (l.carouselEl) {
        const speed = reduced ? 3 : 9;
        const off = -((simT * speed + l.phase * 12) % 88);
        l.carouselEl.setAttribute('transform', 'translate(' + off.toFixed(2) + ' 0)');
      }
    }
  }

  function tick(ts) {
    if (paused || !initialized) {
      rafId = 0;
      return;
    }
    rafId = window.requestAnimationFrame(tick);
    if (!lastTs) lastTs = ts;
    let dt = (ts - lastTs) / 1000;
    lastTs = ts;
    if (!(dt > 0)) dt = 0.016;
    if (dt > 0.05) dt = 0.033;
    simT += dt;
    step(dt);
    render();
  }

  function startLoop() {
    if (rafId || paused || !initialized) return;
    lastTs = 0;
    rafId = window.requestAnimationFrame(tick);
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
    }
  }

  // ---------------------------------------------------------------- API
  function setWind(v) {
    wind = clamp(Number(v) || 0, 0, 1);
    notify();
  }

  function getState() {
    return {
      count: count,
      wind: wind,
      styles: lanterns.map(function (l) {
        return l.style;
      }),
      lit: lanterns.map(function (l) {
        return l.lit;
      }),
    };
  }

  function setState(state) {
    if (!state) return;
    if (VALID_COUNTS.indexOf(Number(state.count)) >= 0) count = Number(state.count);
    if (typeof state.wind === 'number') wind = clamp(state.wind, 0, 1);
    rebuild(state.styles, state.lit);
  }

  function init(o) {
    opts = o || {};
    reduced = !!opts.reducedMotion;
    layerEl = document.getElementById('lantern-layer');
    cordSvg = document.getElementById('lantern-cord');
    if (!layerEl || !cordSvg) return;
    // Inline SVG in HTML needs no xmlns; parse via innerHTML for file:// safety.
    cordSvg.innerHTML =
      '<path class="cord-shadow" fill="none" stroke="#3B2A1A" stroke-width="3.6" opacity="0.7" stroke-linecap="round"/>' +
      '<path class="cord-gold" fill="none" stroke="#D4A853" stroke-width="1.8" stroke-dasharray="5 3" stroke-linecap="round"/>' +
      '<path class="cord-thread" fill="none" stroke="#F4DFAA" stroke-width="0.8" opacity="0.55"/>';
    cordShadow = cordSvg.querySelector('.cord-shadow');
    cordPath = cordSvg.querySelector('.cord-gold');
    cordThread = cordSvg.querySelector('.cord-thread');

    count = VALID_COUNTS.indexOf(Number(opts.count)) >= 0 ? Number(opts.count) : 6;
    wind = typeof opts.wind === 'number' ? clamp(opts.wind, 0, 1) : 0.5;

    window.addEventListener('resize', relayout);
    window.addEventListener('pointermove', onPointerMove, { passive: false });
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);

    rebuild(opts.styles, opts.lit);
    initialized = true;
    startLoop();
  }

  SF.lanterns = {
    STYLES: STYLES,
    STYLE_NAMES: STYLE_NAMES,
    COUNTS: VALID_COUNTS,
    init: init,
    relayout: relayout,
    setCount: setCount,
    getCount: function () {
      return count;
    },
    setStyle: setStyle,
    cycleStyle: cycleStyle,
    setAllStyle: setAllStyle,
    resetDefaults: resetDefaults,
    setLit: setLit,
    toggleLit: toggleLit,
    lightAll: lightAll,
    staggerLight: staggerLight,
    dimAll: dimAll,
    areAllLit: areAllLit,
    anyLit: anyLit,
    setWind: setWind,
    getWind: function () {
      return wind;
    },
    nudge: nudge,
    getState: getState,
    setState: setState,
    setPaused: setPaused,
    setReduced: function (v) {
      reduced = !!v;
    },
    getNode: function (i) {
      return lanterns[i] ? lanterns[i].el : null;
    },
    getPoses: function () {
      return lanterns.map(function (l) {
        return {
          idx: l.idx,
          xPct: l.xPct,
          style: l.style,
          lit: l.lit,
          theta: l.theta,
          tassel: l.tassel - l.theta,
        };
      });
    },
    getAnchors: function () {
      return ANCHORS[count] || ANCHORS[6];
    },
  };
})();
