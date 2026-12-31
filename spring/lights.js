/* Hearth Lantern v3 — ambient lights:
   top scalloped Festivitas-style fairy bulbs (fireworks night),
   soft pastel 4-point sparkles (morning), twinkling twilight stars. */
(function () {
  'use strict';

  var SF = window.SF = window.SF || {};
  var SVG_NS = 'http://www.w3.org/2000/svg';

  var sparkles = [
    { x: 8, y: 16, s: 9, c: '#E8B86A', dur: 5.6, delay: 0.2 },
    { x: 18, y: 42, s: 7, c: '#F2AFA0', dur: 6.8, delay: 1.4 },
    { x: 30, y: 12, s: 11, c: '#E8B86A', dur: 6.2, delay: 2.6 },
    { x: 37, y: 72, s: 8, c: '#F2AFA0', dur: 5.2, delay: 0.8 },
    { x: 46, y: 28, s: 6, c: '#E8B86A', dur: 7.2, delay: 3.1 },
    { x: 54, y: 58, s: 9, c: '#F2AFA0', dur: 5.9, delay: 1.9 },
    { x: 63, y: 14, s: 8, c: '#E8B86A', dur: 6.6, delay: 0.5 },
    { x: 68, y: 82, s: 7, c: '#E8B86A', dur: 5.4, delay: 2.2 },
    { x: 78, y: 34, s: 10, c: '#F2AFA0', dur: 6.9, delay: 3.6 },
    { x: 88, y: 62, s: 8, c: '#E8B86A', dur: 5.8, delay: 1.1 },
    { x: 93, y: 22, s: 7, c: '#F2AFA0', dur: 7.4, delay: 2.9 },
    { x: 24, y: 88, s: 6, c: '#E8B86A', dur: 6.4, delay: 4.2 },
    { x: 42, y: 46, s: 5, c: '#F2AFA0', dur: 7.8, delay: 4.8 },
    { x: 72, y: 48, s: 6, c: '#E8B86A', dur: 7.0, delay: 0.9 }
  ];

  /* Scalloped swags in a 1440 x 112 reference box. */
  var SWAGS = [
    { p0: { x: 0, y: 8 }, c: { x: 144, y: 68 }, p1: { x: 288, y: 10 }, count: 5 },
    { p0: { x: 288, y: 10 }, c: { x: 432, y: 62 }, p1: { x: 576, y: 8 }, count: 5 },
    { p0: { x: 576, y: 8 }, c: { x: 720, y: 70 }, p1: { x: 864, y: 10 }, count: 5 },
    { p0: { x: 864, y: 10 }, c: { x: 1008, y: 62 }, p1: { x: 1152, y: 8 }, count: 5 },
    { p0: { x: 1152, y: 8 }, c: { x: 1296, y: 68 }, p1: { x: 1440, y: 10 }, count: 5 }
  ];

  var bulbTimers = {};

  function svgEl(name, attrs) {
    var el = document.createElementNS(SVG_NS, name);
    if (attrs) {
      for (var k in attrs) {
        if (Object.prototype.hasOwnProperty.call(attrs, k)) el.setAttribute(k, String(attrs[k]));
      }
    }
    return el;
  }

  function quadPoint(p0, c, p1, t) {
    var mt = 1 - t;
    return {
      x: mt * mt * p0.x + 2 * mt * t * c.x + t * t * p1.x,
      y: mt * mt * p0.y + 2 * mt * t * c.y + t * t * p1.y
    };
  }

  function buildFairyLights() {
    var host = document.getElementById('fairy-lights');
    if (!host) return 0;

    var svg = svgEl('svg', {
      class: 'fairy-cords-svg',
      viewBox: '0 0 1440 112',
      preserveAspectRatio: 'none',
      'aria-hidden': 'true',
      focusable: 'false'
    });

    var bulbsWrap = document.createElement('div');
    bulbsWrap.className = 'fairy-bulbs';

    var bulbIndex = 0;

    for (var i = 0; i < SWAGS.length; i++) {
      var sw = SWAGS[i];
      var d = 'M ' + sw.p0.x + ' ' + sw.p0.y + ' Q ' + sw.c.x + ' ' + sw.c.y + ' ' + sw.p1.x + ' ' + sw.p1.y;
      svg.appendChild(svgEl('path', { d: d, class: 'fairy-cord-soft' }));
      svg.appendChild(svgEl('path', { d: d, class: 'fairy-cord' }));

      for (var b = 0; b < sw.count; b++) {
        var t = (b + 0.5) / sw.count;
        var pt = quadPoint(sw.p0, sw.c, sw.p1, t);
        var bx = pt.x;
        var by = pt.y + 8;

        var bulb = document.createElement('button');
        bulb.type = 'button';
        bulb.className = 'fairy-bulb';
        bulb.setAttribute('aria-label', '小彩灯');
        bulb.setAttribute('data-bulb', String(bulbIndex));
        bulb.style.left = ((bx / 1440) * 100).toFixed(3) + '%';
        bulb.style.top = ((by / 112) * 100).toFixed(3) + '%';
        bulb.style.setProperty('--delay', ((bulbIndex * 0.27) % 5.4).toFixed(2) + 's');
        bulbsWrap.appendChild(bulb);
        bulbIndex += 1;
      }
    }

    host.appendChild(svg);
    host.appendChild(bulbsWrap);

    var bulbs = bulbsWrap.querySelectorAll('.fairy-bulb');
    for (var n = 0; n < bulbs.length; n++) {
      (function (bulb, idx) {
        function bounce(ev) {
          if (ev && ev.stopPropagation) ev.stopPropagation();
          bulb.classList.add('is-lit');
          bulb.classList.remove('is-bouncy');
          void bulb.offsetWidth;
          bulb.classList.add('is-bouncy');
          if (SF.audio && SF.audio.chime) SF.audio.chime(idx);
          if (bulbTimers[idx]) window.clearTimeout(bulbTimers[idx]);
          bulbTimers[idx] = window.setTimeout(function () {
            bulb.classList.remove('is-bouncy');
            if (!bulb.matches(':hover')) bulb.classList.remove('is-lit');
          }, 640);
        }
        bulb.addEventListener('mouseenter', bounce);
        bulb.addEventListener('click', bounce);
        bulb.addEventListener('mouseleave', function () {
          window.setTimeout(function () {
            if (!bulb.classList.contains('is-bouncy')) bulb.classList.remove('is-lit');
          }, 160);
        });
      })(bulbs[n], n);
    }

    return bulbIndex;
  }

  function buildSparkles() {
    var host = document.getElementById('morning-sparkles');
    if (!host) return;
    for (var i = 0; i < sparkles.length; i++) {
      var s = sparkles[i];
      var el = document.createElement('span');
      el.className = 'spark';
      el.style.left = s.x + '%';
      el.style.top = s.y + '%';
      el.style.setProperty('--s', s.s + 'px');
      el.style.setProperty('--c', s.c);
      el.style.setProperty('--dur', s.dur + 's');
      el.style.setProperty('--delay', s.delay + 's');
      host.appendChild(el);
    }
  }

  function seeded(seed) {
    var s = seed >>> 0;
    return function () {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function buildStars() {
    var host = document.getElementById('night-stars');
    if (!host) return;
    var rnd = seeded(20270131);
    var count = 92;
    for (var i = 0; i < count; i++) {
      var el = document.createElement('span');
      var isGlint = i % 11 === 0;
      el.className = isGlint ? 'star glint' : 'star';
      el.style.left = (rnd() * 98 + 1).toFixed(2) + '%';
      el.style.top = (rnd() * 72 + 2).toFixed(2) + '%';
      if (isGlint) {
        el.style.setProperty('--s', (rnd() * 6 + 7).toFixed(1) + 'px');
        el.style.setProperty('--c', rnd() < 0.55 ? '#FFFDF7' : '#FFE082');
      } else {
        el.style.setProperty('--s', (rnd() * 1.8 + 1.1).toFixed(2) + 'px');
      }
      el.style.setProperty('--dur', (rnd() * 3.4 + 3.2).toFixed(2) + 's');
      el.style.setProperty('--delay', (rnd() * 5).toFixed(2) + 's');
      host.appendChild(el);
    }
  }

  function setPaused(paused) {
    document.documentElement.classList.toggle('is-paused', !!paused);
  }

  var api = {
    lightCount: 0,
    SWAGS: SWAGS,
    sparkles: sparkles,
    init: function () {
      buildFairyLights();
      buildSparkles();
      buildStars();
      this.lightCount = document.querySelectorAll('#fairy-lights .fairy-bulb').length;
      return this.lightCount;
    },
    setPaused: setPaused
  };

  SF.lights = api;
})();
