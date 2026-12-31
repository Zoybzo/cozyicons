/* Hearth Lantern v3 — optional modern rounded stationery stickers.
   Default OFF. Cream note chips, draggable anywhere, click to cycle accent + tilt. */
(function () {
  'use strict';

  var SF = window.SF = window.SF || {};

  var TEXTS = [
    '2027 羊羊得意',
    'Bug 清零',
    '好事发生',
    '平安喜乐',
    '暴富 +1',
    '柿柿如意'
  ];

  var ACCENTS = ['#E6A94C', '#FF9F91', '#9CD4C6', '#F2CA6B', '#FF8A80', '#A8CFB0'];

  /* fractional placement inside the open center breathing space */
  var PLACES = [
    { x: 0.255, y: 0.17, rot: -4 },
    { x: 0.395, y: 0.325, rot: 3 },
    { x: 0.295, y: 0.545, rot: 2.5 },
    { x: 0.54, y: 0.175, rot: 4 },
    { x: 0.5, y: 0.465, rot: -3 },
    { x: 0.385, y: 0.68, rot: -2 }
  ];

  var enabled = false;
  var built = false;
  var layer = null;
  var items = [];
  var activeDrag = null;

  function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }

  function makeSticker(index) {
    var place = PLACES[index % PLACES.length];
    var el = document.createElement('button');
    el.type = 'button';
    el.className = 'sticker';
    el.setAttribute('data-sticker', String(index));
    el.style.setProperty('--rot', place.rot + 'deg');
    el.style.setProperty('--c', ACCENTS[index % ACCENTS.length]);
    el.textContent = TEXTS[index % TEXTS.length];
    el.setAttribute('aria-label', '小贴纸：' + TEXTS[index % TEXTS.length] + '（可拖动，点按换色）');
    el.style.left = Math.round(place.x * window.innerWidth) + 'px';
    el.style.top = Math.round(place.y * window.innerHeight) + 'px';

    var item = { el: el, index: index, accent: index % ACCENTS.length, rot: place.rot, moved: false };

    el.addEventListener('pointerdown', function (ev) {
      ev.stopPropagation();
      ev.preventDefault();
      if (ev.button != null && ev.button !== 0) return;
      item.moved = false;
      activeDrag = {
        item: item,
        pointerId: ev.pointerId,
        startX: ev.clientX,
        startY: ev.clientY,
        left: parseFloat(el.style.left) || 0,
        top: parseFloat(el.style.top) || 0
      };
      el.classList.add('is-dragging');
      try { el.setPointerCapture(ev.pointerId); } catch (e) { /* ignore */ }
    });

    el.addEventListener('pointermove', function (ev) {
      if (!activeDrag || activeDrag.item !== item || activeDrag.pointerId !== ev.pointerId) return;
      ev.stopPropagation();
      var dx = ev.clientX - activeDrag.startX;
      var dy = ev.clientY - activeDrag.startY;
      if (Math.abs(dx) > 4 || Math.abs(dy) > 4) item.moved = true;
      if (!item.moved) return;
      var rect = el.getBoundingClientRect();
      var maxX = Math.max(4, window.innerWidth - rect.width - 6);
      var maxY = Math.max(4, window.innerHeight - rect.height - 6);
      el.style.left = Math.round(clamp(activeDrag.left + dx, 6, maxX)) + 'px';
      el.style.top = Math.round(clamp(activeDrag.top + dy, 6, maxY)) + 'px';
    });

    function endDrag(ev) {
      if (!activeDrag || activeDrag.item !== item || activeDrag.pointerId !== ev.pointerId) return;
      ev.stopPropagation();
      el.classList.remove('is-dragging');
      try { el.releasePointerCapture(ev.pointerId); } catch (e) { /* ignore */ }
      var moved = item.moved;
      activeDrag = null;
      if (!moved && ev.type === 'pointerup') {
        cycle(item);
      }
    }

    el.addEventListener('pointerup', endDrag);
    el.addEventListener('pointercancel', endDrag);
    el.addEventListener('click', function (ev) {
      ev.stopPropagation();
    });
    el.addEventListener('dblclick', function (ev) {
      ev.stopPropagation();
    });

    return item;
  }

  function cycle(item) {
    item.accent = (item.accent + 1) % ACCENTS.length;
    item.rot += 5;
    if (item.rot > 8) item.rot = -8;
    item.el.style.setProperty('--c', ACCENTS[item.accent]);
    item.el.style.setProperty('--rot', item.rot + 'deg');
    item.el.classList.remove('is-cycled');
    void item.el.offsetWidth;
    item.el.classList.add('is-cycled');
    if (SF.audio && SF.audio.paperTap) SF.audio.paperTap();
  }

  function build() {
    if (built) return;
    layer = document.getElementById('sticker-layer');
    if (!layer) return;
    for (var i = 0; i < TEXTS.length; i++) {
      var item = makeSticker(i);
      items.push(item);
      layer.appendChild(item.el);
    }
    built = true;
  }

  function applyEnabled() {
    document.body.classList.toggle('stickers-on', enabled);
    if (layer) layer.setAttribute('aria-hidden', enabled ? 'false' : 'true');
  }

  function setEnabled(on) {
    build();
    enabled = !!on;
    applyEnabled();
  }

  function clampAll() {
    if (!built) return;
    for (var i = 0; i < items.length; i++) {
      var el = items[i].el;
      var rect = el.getBoundingClientRect();
      var maxX = Math.max(4, window.innerWidth - rect.width - 6);
      var maxY = Math.max(4, window.innerHeight - rect.height - 6);
      el.style.left = Math.round(clamp(parseFloat(el.style.left) || 0, 6, maxX)) + 'px';
      el.style.top = Math.round(clamp(parseFloat(el.style.top) || 0, 6, maxY)) + 'px';
    }
  }

  SF.stickers = {
    init: function () {
      build();
      applyEnabled();
      window.addEventListener('resize', clampAll);
      return items.length;
    },
    setEnabled: setEnabled,
    isEnabled: function () { return enabled; },
    clampAll: clampAll,
    getCount: function () { return items.length; }
  };
})();
