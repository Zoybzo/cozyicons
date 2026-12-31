/* Hearth Lantern v3 — Cozyicons 初一暖阳桌搭 + 跨年烟花夜
   UI wiring: theme engine, 16 real 3D icons, Dock, easter eggs,
   bamboo trash sweep, modern stickers, overlay mode, PNG snapshot. */
(function () {
  'use strict';

  var SF = window.SF = window.SF || {};

  var ROSTER = {
    left: [
      { id: '01-folder-red-packet', label: '红包文件夹', egg: 'luck' },
      { id: '02-folder-lantern', label: '灯笼文件夹', egg: 'toast', tip: '灯笼文件夹：装满 2027 的好运' },
      { id: '05-notes-scroll', label: '卷轴笔记', egg: 'toast', tip: '卷轴已写下：好事发生' },
      { id: '11-photos-window', label: '花窗相册', egg: 'toast', tip: '花窗相册：窗里都是春天' }
    ],
    right: [
      { id: '16-luck-sheep-charm', label: '2027 小羊', egg: 'sheep', hero: true },
      { id: '15-downloads-persimmon', label: '柿柿下载', egg: 'persimmon' },
      { id: '13-calendar-lunar', label: '红历日程', egg: 'toast', tip: '红历日程：2027 开心优先' },
      { id: '14-clock-gong', label: '铜铃时钟', egg: 'toast', tip: '铜铃一响，好运到场' }
    ],
    dock: [
      { id: '06-browser-compass', label: '玉盘浏览器', egg: 'toast', tip: '玉盘浏览器：带你去有光的地方' },
      { id: '07-code-abacus', label: '算盘代码', egg: 'toast', tip: '算盘代码：0 warning · 0 error' },
      { id: '08-terminal-seal', label: '玉玺终端', egg: 'toast', tip: '玉玺终端：echo 好运' },
      { id: '09-music-pipa', label: '黑胶雅乐', egg: 'sound' },
      { id: '10-chat-lantern', label: '暖灯对话', egg: 'toast', tip: '暖灯对话：新年快乐呀' },
      { id: '12-video-shadow', label: '戏台影音', egg: 'toast', tip: '戏台影音：开年好戏登场' }
    ]
  };

  var FORTUNES = ['今年不加班', '羊羊得意', '发量浓密', '万事顺遂', 'Bug 清零', '财源滚滚', '暴富+1', '天天开心'];
  var LUCK_TITLES = ['好事发生', '柿柿如意', '羊羊得意', '平安喜乐', '得偿所愿', '万事顺遂'];
  var LUCK_SUBS = ['羊羊得意 · 柿柿如意 · 平安喜乐', '2027 · 每一天都有小确幸', '好运正在派送，请签收', '心有暖阳，日日好日'];

  var FONT = '"Avenir Next", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';

  var state = {
    theme: 'morning',
    sound: false,
    stickers: false,
    autoShow: true,
    trashFull: false,
    sheepClicks: 0,
    fortuneIndex: 0,
    luckIndex: 0,
    sweeping: false,
    reduced: false,
    overlay: false,
    popoverOpen: false
  };

  var els = {};
  var iconImgs = [];
  var toastTimer = null;
  var hintTimer = null;
  var sweepRaf = null;
  var reducedMq = null;
  var bulbCount = 0;

  function $(id) { return document.getElementById(id); }

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  function popAnim(el, cls, dur) {
    if (!el) return;
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
    window.setTimeout(function () { el.classList.remove(cls); }, dur || 650);
  }

  function toast(msg, ms) {
    if (!els.toast) return;
    els.toast.textContent = msg;
    els.toast.classList.add('is-visible');
    if (toastTimer) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () {
      els.toast.classList.remove('is-visible');
      toastTimer = null;
    }, ms || 1700);
  }

  function dismissHint() {
    if (hintTimer) { window.clearTimeout(hintTimer); hintTimer = null; }
    if (els.hint && !els.hint.classList.contains('is-gone')) els.hint.classList.add('is-gone');
  }

  /* ---------------------------------------------------------------- icons */

  function makeIconImg(id, label, cls, fallbackText) {
    var img = document.createElement('img');
    img.className = cls;
    img.alt = label;
    img.draggable = false;
    img.decoding = 'async';
    img.addEventListener('load', function () { img.dataset.loaded = '1'; });
    img.addEventListener('error', function () {
      img.dataset.loaded = '0';
      var fb = document.createElement('span');
      fb.className = 'icon-fallback' + (cls === 'dock-icon' ? ' dock-fallback' : '');
      fb.textContent = fallbackText || label.charAt(0);
      fb.setAttribute('aria-hidden', 'true');
      if (img.parentNode) img.parentNode.replaceChild(fb, img);
    });
    img.src = 'assets/icons/' + id + '.png';
    iconImgs.push(img);
    return img;
  }

  function makeIconButton(def, index) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'icon' + (def.hero ? ' hero' : '');
    btn.dataset.iconId = def.id;
    btn.dataset.label = def.label;
    btn.setAttribute('aria-label', def.label);
    btn.style.setProperty('--i', String(index));

    var art = document.createElement('span');
    art.className = 'icon-art';
    art.appendChild(makeIconImg(def.id, def.label, 'icon-img'));

    var label = document.createElement('span');
    label.className = 'icon-label';
    label.textContent = def.label;

    btn.appendChild(art);
    btn.appendChild(label);
    btn.addEventListener('click', function (ev) {
      ev.stopPropagation();
      onIconActivate(btn, def);
    });
    return btn;
  }

  function makeDockButton(def) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'dock-item';
    btn.dataset.iconId = def.id;
    btn.dataset.label = def.label;
    btn.setAttribute('aria-label', def.label);

    var art = document.createElement('span');
    art.className = 'icon-art';
    art.appendChild(makeIconImg(def.id, def.label, 'dock-icon'));

    btn.appendChild(art);
    btn.addEventListener('click', function (ev) {
      ev.stopPropagation();
      onIconActivate(btn, def);
    });
    return btn;
  }

  function makeTrashButton() {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'dock-item';
    btn.id = 'dock-trash';
    btn.dataset.state = 'empty';
    btn.dataset.label = '一键扫尘';
    btn.setAttribute('aria-label', '竹编垃圾桶，点击一键扫尘');

    var art = document.createElement('span');
    art.className = 'icon-art';

    var emptyFace = document.createElement('span');
    emptyFace.className = 'trash-face trash-empty';
    emptyFace.appendChild(makeIconImg('03-trash-empty', '空竹编垃圾桶', 'dock-icon', '篮'));

    var fullFace = document.createElement('span');
    fullFace.className = 'trash-face trash-full';
    fullFace.appendChild(makeIconImg('04-trash-full', '装满金元宝的竹编垃圾桶', 'dock-icon', '满'));

    art.appendChild(emptyFace);
    art.appendChild(fullFace);
    btn.appendChild(art);
    btn.addEventListener('click', function (ev) {
      ev.stopPropagation();
      dismissHint();
      toggleTrash();
    });
    return btn;
  }

  function buildDesktop() {
    var left = $('desktop-left');
    var right = $('desktop-right');
    var inner = $('dock-inner');
    if (!left || !right || !inner) return;

    ROSTER.left.forEach(function (def, i) { left.appendChild(makeIconButton(def, i)); });
    ROSTER.right.forEach(function (def, i) { right.appendChild(makeIconButton(def, i + 4)); });
    ROSTER.dock.forEach(function (def) { inner.appendChild(makeDockButton(def)); });

    var divider = document.createElement('span');
    divider.className = 'dock-divider';
    divider.setAttribute('aria-hidden', 'true');
    inner.appendChild(divider);

    els.trash = makeTrashButton();
    inner.appendChild(els.trash);
  }

  function loadedIconCount() {
    var loaded = 0;
    for (var i = 0; i < iconImgs.length; i++) {
      var img = iconImgs[i];
      if (img.isConnected && img.complete && img.naturalWidth > 0) loaded += 1;
    }
    return { loaded: loaded, total: iconImgs.length };
  }

  /* -------------------------------------------------------------- bubbles */

  function showBubble(anchor, text, extraClass, offset) {
    if (!els.floaty || !anchor) return;
    var old = els.floaty.querySelectorAll('.floaty-bubble');
    for (var i = 0; i < old.length; i++) {
      if (old[i]._anchor === anchor && old[i].parentNode) old[i].parentNode.removeChild(old[i]);
    }
    var r = anchor.getBoundingClientRect();
    var bubble = document.createElement('div');
    bubble.className = 'floaty-bubble' + (extraClass ? ' ' + extraClass : '');
    bubble.textContent = text;
    bubble._anchor = anchor;
    var half = Math.min(150, (text.length * 13 + 34) / 2 + 6);
    var cx = clamp(r.left + r.width / 2, half + 8, window.innerWidth - half - 8);
    bubble.style.left = Math.round(cx) + 'px';
    bubble.style.top = Math.round(Math.max(36, r.top - (offset == null ? 44 : offset))) + 'px';
    els.floaty.appendChild(bubble);

    var removed = false;
    function cleanup() {
      if (removed) return;
      removed = true;
      if (bubble.parentNode) bubble.parentNode.removeChild(bubble);
    }
    bubble.addEventListener('animationend', cleanup);
    window.setTimeout(cleanup, 3400);
  }

  /* ----------------------------------------------------------- easter eggs */

  function onIconActivate(btn, def) {
    dismissHint();
    if (state.overlay) return;
    if (def.egg === 'sheep') { sheepEgg(btn); return; }
    if (def.egg === 'luck') { luckEgg(btn); return; }
    if (def.egg === 'persimmon') { persimmonEgg(btn); return; }
    if (def.egg === 'sound') {
      toggleSound();
      popAnim(btn, 'is-popping', 500);
      return;
    }
    popAnim(btn, 'is-popping', 500);
    if (SF.audio && SF.audio.paperTap) SF.audio.paperTap();
    toast(def.tip || def.label, 1500);
  }

  function sheepEgg(btn) {
    popAnim(btn, 'is-hopping', 620);
    state.sheepClicks += 1;
    if (state.sheepClicks >= 5) {
      state.sheepClicks = 0;
      var r = btn.getBoundingClientRect();
      var cx = r.left + r.width / 2;
      var cy = r.top + r.height * 0.34;
      if (SF.fireworks) SF.fireworks.sheepRain(cx, cy);
      showBubble(btn, '小羊撒柿子元宝啦！', '', 48);
      toast('羊羊得意 · 2027 好运下满屏', 2200);
      return;
    }
    var txt = FORTUNES[state.fortuneIndex % FORTUNES.length];
    state.fortuneIndex = (state.fortuneIndex + 1) % FORTUNES.length;
    showBubble(btn, txt, '', 46);
    if (SF.audio && SF.audio.chime) SF.audio.chime(state.sheepClicks);
  }

  function luckEgg(btn) {
    popAnim(btn, 'is-popping', 500);
    var idx = state.luckIndex % LUCK_TITLES.length;
    state.luckIndex = (state.luckIndex + 1) % LUCK_TITLES.length;
    if (els.luckTitle) els.luckTitle.textContent = LUCK_TITLES[idx];
    if (els.luckSub) els.luckSub.textContent = LUCK_SUBS[idx % LUCK_SUBS.length];
    if (els.luckCard) els.luckCard.hidden = false;
    if (SF.audio && SF.audio.fortune) SF.audio.fortune();
  }

  function closeLuckCard() {
    if (els.luckCard && !els.luckCard.hidden) els.luckCard.hidden = true;
  }

  function persimmonEgg(btn) {
    popAnim(btn, 'is-popping', 500);
    showBubble(btn, '柿柿如意', 'is-pill', 44);
    if (SF.audio && SF.audio.chime) SF.audio.chime(3);
  }

  /* ---------------------------------------------------------------- sound */

  function syncSoundUI() {
    if (els.switchSound) els.switchSound.checked = state.sound;
    if (els.overlaySound) {
      els.overlaySound.classList.toggle('is-active', state.sound);
      els.overlaySound.setAttribute('aria-pressed', state.sound ? 'true' : 'false');
      els.overlaySound.textContent = state.sound ? '音效 开' : '音效';
    }
  }

  function setSound(on, opts) {
    opts = opts || {};
    state.sound = !!on;
    if (SF.audio && SF.audio.setEnabled) SF.audio.setEnabled(state.sound);
    syncSoundUI();
    if (!opts.silent) {
      if (state.sound) {
        if (SF.audio && SF.audio.chime) SF.audio.chime(0);
        toast('轻音效已开启 · 点哪都有小声音');
      } else {
        toast('轻音效已关闭');
      }
    }
  }

  function toggleSound() { setSound(!state.sound); }

  /* ------------------------------------------------------------- stickers */

  function syncStickerUI() {
    if (els.switchStickers) els.switchStickers.checked = state.stickers;
    if (els.overlayStickers) {
      els.overlayStickers.classList.toggle('is-active', state.stickers);
      els.overlayStickers.setAttribute('aria-pressed', state.stickers ? 'true' : 'false');
      els.overlayStickers.textContent = state.stickers ? '贴纸 开' : '贴纸';
    }
  }

  function setStickers(on, opts) {
    opts = opts || {};
    state.stickers = !!on;
    if (SF.stickers && SF.stickers.setEnabled) SF.stickers.setEnabled(state.stickers);
    syncStickerUI();
    if (!opts.silent) toast(state.stickers ? '圆角小贴纸已摆上' : '小贴纸已收起');
  }

  function toggleStickers() { setStickers(!state.stickers); }

  /* --------------------------------------------------------------- theme */

  function syncThemeUI() {
    var night = state.theme === 'fireworks';
    var groups = ['data-theme-btn', 'data-theme-pick', 'data-overlay-theme'];
    for (var g = 0; g < groups.length; g++) {
      var nodes = document.querySelectorAll('[' + groups[g] + ']');
      for (var i = 0; i < nodes.length; i++) {
        var on = nodes[i].getAttribute(groups[g]) === state.theme;
        nodes[i].classList.toggle('is-active', on);
        nodes[i].setAttribute('aria-pressed', on ? 'true' : 'false');
      }
    }
    if (els.rowAuto) els.rowAuto.hidden = !night;
    if (els.switchAuto) els.switchAuto.checked = state.autoShow;
  }

  function setAutoShow(on, manual) {
    state.autoShow = !!on;
    if (SF.fireworks && SF.fireworks.setAutoShow) SF.fireworks.setAutoShow(state.autoShow);
    if (els.switchAuto) els.switchAuto.checked = state.autoShow;
    if (manual) toast(state.autoShow ? '自动烟花秀已开启' : '自动烟花秀已暂停');
  }

  function setTheme(name, opts) {
    opts = opts || {};
    name = name === 'fireworks' ? 'fireworks' : 'morning';
    var prev = state.theme;
    state.theme = name;
    document.documentElement.setAttribute('data-theme', name);
    syncThemeUI();
    if (SF.fireworks) {
      if (SF.fireworks.clear) SF.fireworks.clear();
      if (SF.fireworks.setTheme) SF.fireworks.setTheme(name);
      if (SF.fireworks.setAutoShow) SF.fireworks.setAutoShow(state.autoShow && name === 'fireworks');
    }
    try { window.localStorage.setItem('sf-v3-theme', name); } catch (e) { /* ignore */ }
    if (opts.manual && prev !== name) {
      if (SF.audio && SF.audio.chime) SF.audio.chime(name === 'fireworks' ? 2 : 0);
      toast(name === 'fireworks' ? '跨年烟花夜 · 一起看烟花吧' : '初一暖阳 · 晒晒暖太阳', 1600);
    }
    if (prev !== name && !opts.initial) dismissHint();
  }

  /* --------------------------------------------------------------- trash */

  function setTrashState(full) {
    state.trashFull = !!full;
    if (!els.trash) return;
    els.trash.dataset.state = state.trashFull ? 'full' : 'empty';
    els.trash.dataset.label = state.trashFull ? '清空竹篮' : '一键扫尘';
    els.trash.setAttribute('aria-label', state.trashFull ? '竹编垃圾桶已装满元宝，点击清空' : '竹编垃圾桶，点击一键扫尘');
  }

  function toggleTrash() {
    if (state.overlay) return;
    if (state.sweeping) return;
    if (state.trashFull) {
      setTrashState(false);
      popAnim(els.trash, 'is-wiggling', 580);
      if (SF.audio && SF.audio.chime) SF.audio.chime(1);
      toast('竹篮已清空 · 2027 只装好事');
      return;
    }
    runSweep();
  }

  function finishSweep(tx, ty, instant) {
    if (els.worry) {
      els.worry.style.opacity = '0';
      els.worry.style.transform = 'translate(-200px, -200px) scale(0.8) rotate(0deg)';
    }
    state.sweeping = false;
    sweepRaf = null;
    setTrashState(true);
    popAnim(els.trash, 'is-wiggling', 620);
    if (SF.fireworks && SF.fireworks.goldSparkle) SF.fireworks.goldSparkle(tx, ty - 8);
    if (SF.audio && SF.audio.gong) SF.audio.gong();
    if (SF.audio && SF.audio.goldBurst) SF.audio.goldBurst();
    toast(instant ? '2026 烦恼已丢进竹篮' : '2026 烦恼已丢进竹篮 · 2027 只装好事', 2000);
  }

  function runSweep() {
    if (state.overlay || state.sweeping || state.trashFull) return;
    if (!els.trash || !els.worry) return;
    dismissHint();
    var targetRect = els.trash.getBoundingClientRect();
    var tx = targetRect.left + targetRect.width / 2;
    var ty = targetRect.top + targetRect.height * 0.56;

    if (state.reduced) {
      finishSweep(tx, ty, true);
      return;
    }

    state.sweeping = true;
    var w = window.innerWidth;
    var h = window.innerHeight;
    var sx = w * 0.42;
    var sy = Math.max(120, h * 0.2);
    var cxp = sx + (tx - sx) * 0.32;
    var cyp = Math.min(sy, ty) - Math.max(150, h * 0.22);
    var ball = els.worry;

    ball.style.opacity = '1';
    ball.style.transform = 'translate(' + (sx - 30) + 'px, ' + (sy - 30) + 'px) scale(1) rotate(0deg)';
    if (SF.audio && SF.audio.scrunch) SF.audio.scrunch();

    var start = performance.now();
    var dur = 880;

    function step(now) {
      var t = clamp((now - start) / dur, 0, 1);
      var e = t; /* quadratic bezier already gives a graceful parabola */
      var mt = 1 - e;
      var x = mt * mt * sx + 2 * mt * e * cxp + e * e * tx;
      var y = mt * mt * sy + 2 * mt * e * cyp + e * e * ty;
      var scale = 1 - 0.18 * e;
      var rot = e * 540;
      ball.style.transform = 'translate(' + (x - 30).toFixed(1) + 'px, ' + (y - 30).toFixed(1) + 'px) scale(' + scale.toFixed(3) + ') rotate(' + rot.toFixed(1) + 'deg)';
      if (t < 1) {
        sweepRaf = window.requestAnimationFrame(step);
      } else {
        finishSweep(tx, ty, false);
      }
    }
    sweepRaf = window.requestAnimationFrame(step);
  }

  /* ------------------------------------------------------------- popover */

  function openPopover() {
    if (state.overlay || !els.popover) return;
    els.popover.hidden = false;
    els.toysBtn.setAttribute('aria-expanded', 'true');
    state.popoverOpen = true;
  }

  function closePopover() {
    if (!els.popover) return;
    els.popover.hidden = true;
    if (els.toysBtn) els.toysBtn.setAttribute('aria-expanded', 'false');
    state.popoverOpen = false;
  }

  /* --------------------------------------------------------------- overlay */

  function closeOverlayPanel() {
    if (!els.overlayPanel) return;
    els.overlayPanel.hidden = true;
    if (els.overlayToggle) els.overlayToggle.setAttribute('aria-expanded', 'false');
  }

  function overlayPop() {
    var w = window.innerWidth;
    var h = window.innerHeight;
    if (state.theme === 'fireworks') {
      if (SF.fireworks && SF.fireworks.volley) SF.fireworks.volley();
      return;
    }
    var pts = [[w * 0.36, h * 0.36], [w * 0.55, h * 0.27], [w * 0.67, h * 0.45]];
    for (var i = 0; i < pts.length; i++) {
      (function (p, delay) {
        window.setTimeout(function () {
          if (state.theme === 'morning' && SF.fireworks) SF.fireworks.confettiBurst(p[0], p[1], { strength: 0.9 });
        }, delay);
      })(pts[i], i * 140);
    }
  }

  function setupOverlay() {
    if (!state.overlay) return;
    document.documentElement.classList.add('mode-overlay');
    document.body.classList.add('mode-overlay');
    dismissHint();

    els.overlayPill = $('overlay-pill');
    els.overlayToggle = $('overlay-toggle');
    els.overlayPanel = $('overlay-panel');
    els.overlayPop = $('overlay-pop');
    els.overlayStickers = $('overlay-stickers');
    els.overlaySound = $('overlay-sound');
    els.overlayCollapse = $('overlay-collapse');

    if (els.overlayPanel) els.overlayPanel.hidden = true;

    if (els.overlayToggle) {
      els.overlayToggle.addEventListener('click', function (ev) {
        ev.stopPropagation();
        if (!els.overlayPanel) return;
        var willOpen = els.overlayPanel.hidden;
        els.overlayPanel.hidden = !willOpen;
        els.overlayToggle.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
      });
    }
    if (els.overlayPanel) {
      els.overlayPanel.addEventListener('click', function (ev) { ev.stopPropagation(); });
    }
    var themeChips = document.querySelectorAll('[data-overlay-theme]');
    for (var i = 0; i < themeChips.length; i++) {
      (function (chip) {
        chip.addEventListener('click', function (ev) {
          ev.stopPropagation();
          setTheme(chip.getAttribute('data-overlay-theme'), { manual: true });
        });
      })(themeChips[i]);
    }
    if (els.overlayPop) {
      els.overlayPop.addEventListener('click', function (ev) { ev.stopPropagation(); closeOverlayPanel(); overlayPop(); });
    }
    if (els.overlayStickers) {
      els.overlayStickers.addEventListener('click', function (ev) { ev.stopPropagation(); toggleStickers(); });
    }
    if (els.overlaySound) {
      els.overlaySound.addEventListener('click', function (ev) { ev.stopPropagation(); toggleSound(); });
    }
    if (els.overlayCollapse) {
      els.overlayCollapse.addEventListener('click', function (ev) {
        ev.stopPropagation();
        closeOverlayPanel();
        toast('悬浮层已收起 · 点「桌搭」再展开');
      });
    }
  }

  /* ------------------------------------------------------------- globals */

  function handleBlankAction(x, y) {
    dismissHint();
    if (state.theme === 'fireworks') {
      if (SF.fireworks && SF.fireworks.fireworkAt) SF.fireworks.fireworkAt(x, y);
    } else {
      if (SF.fireworks && SF.fireworks.confettiBurst) SF.fireworks.confettiBurst(x, y);
    }
  }

  function setupPopover() {
    els.popover = $('toys-popover');
    els.toysBtn = $('toys-btn');
    els.rowAuto = $('row-auto');
    els.switchStickers = $('switch-stickers');
    els.switchSound = $('switch-sound');
    els.switchAuto = $('switch-auto');
    els.btnSweep = $('btn-sweep');
    els.btnSnapshot = $('btn-snapshot');

    if (els.toysBtn) {
      els.toysBtn.addEventListener('click', function (ev) {
        ev.stopPropagation();
        dismissHint();
        if (state.popoverOpen) closePopover(); else openPopover();
        if (SF.audio && SF.audio.paperTap) SF.audio.paperTap();
      });
    }
    var closeBtn = $('toys-close');
    if (closeBtn) {
      closeBtn.addEventListener('click', function (ev) { ev.stopPropagation(); closePopover(); });
    }
    if (els.popover) {
      els.popover.addEventListener('click', function (ev) { ev.stopPropagation(); });
    }

    var themeBtns = document.querySelectorAll('[data-theme-btn]');
    for (var i = 0; i < themeBtns.length; i++) {
      (function (btn) {
        btn.addEventListener('click', function (ev) {
          ev.stopPropagation();
          dismissHint();
          setTheme(btn.getAttribute('data-theme-btn'), { manual: true });
        });
      })(themeBtns[i]);
    }
    var pickBtns = document.querySelectorAll('[data-theme-pick]');
    for (var j = 0; j < pickBtns.length; j++) {
      (function (btn) {
        btn.addEventListener('click', function (ev) {
          ev.stopPropagation();
          setTheme(btn.getAttribute('data-theme-pick'), { manual: true });
        });
      })(pickBtns[j]);
    }

    if (els.switchStickers) {
      els.switchStickers.addEventListener('change', function () { setStickers(els.switchStickers.checked); });
    }
    if (els.switchSound) {
      els.switchSound.addEventListener('change', function () { setSound(els.switchSound.checked); });
    }
    if (els.switchAuto) {
      els.switchAuto.addEventListener('change', function () { setAutoShow(els.switchAuto.checked, true); });
    }
    if (els.btnSweep) {
      els.btnSweep.addEventListener('click', function (ev) { ev.stopPropagation(); dismissHint(); toggleTrash(); });
    }
    if (els.btnSnapshot) {
      els.btnSnapshot.addEventListener('click', function (ev) { ev.stopPropagation(); dismissHint(); exportSnapshot(); });
    }
  }

  function bindGlobal() {
    if (els.luckCard) {
      els.luckCard.addEventListener('click', function (ev) {
        ev.stopPropagation();
        closeLuckCard();
      });
    }

    window.addEventListener('click', function (ev) {
      if (els.luckCard && !els.luckCard.hidden) { closeLuckCard(); return; }
      if (state.popoverOpen) { closePopover(); return; }
      if (state.overlay && els.overlayPanel && !els.overlayPanel.hidden) { closeOverlayPanel(); return; }
      var x = typeof ev.clientX === 'number' && ev.clientX > 0 ? ev.clientX : window.innerWidth * 0.52;
      var y = typeof ev.clientY === 'number' && ev.clientY > 0 ? ev.clientY : window.innerHeight * 0.4;
      handleBlankAction(x, y);
    });

    window.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') {
        if (els.luckCard && !els.luckCard.hidden) { closeLuckCard(); return; }
        if (state.popoverOpen) { closePopover(); return; }
        if (state.overlay && els.overlayPanel && !els.overlayPanel.hidden) { closeOverlayPanel(); return; }
        return;
      }
      if (ev.code === 'Space' || ev.key === ' ') {
        var t = ev.target;
        if (t && t.closest && t.closest('button, input, textarea, select, a, [contenteditable="true"]')) return;
        if (ev.repeat) return;
        ev.preventDefault();
        dismissHint();
        if (state.overlay && els.overlayPanel && !els.overlayPanel.hidden) closeOverlayPanel();
        if (state.theme === 'fireworks') {
          if (SF.fireworks && SF.fireworks.volley) SF.fireworks.volley();
        } else {
          var w = window.innerWidth;
          var h = window.innerHeight;
          var x = w * (0.42 + Math.random() * 0.16);
          var y = h * (0.34 + Math.random() * 0.14);
          if (SF.fireworks) SF.fireworks.confettiBurst(x, y, { strength: 1.1 });
        }
      }
    });
  }

  /* --------------------------------------------------- reduced / hidden */

  function applyReducedMotion() {
    state.reduced = !!(reducedMq && reducedMq.matches);
    document.documentElement.classList.toggle('reduced-motion', state.reduced);
    if (SF.fireworks && SF.fireworks.setReduced) SF.fireworks.setReduced(state.reduced);
  }

  function setupReducedMotion() {
    if (!window.matchMedia) return;
    reducedMq = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (reducedMq.addEventListener) reducedMq.addEventListener('change', applyReducedMotion);
    else if (reducedMq.addListener) reducedMq.addListener(applyReducedMotion);
    applyReducedMotion();
  }

  function setPaused(paused) {
    paused = !!paused;
    if (SF.lights && SF.lights.setPaused) SF.lights.setPaused(paused);
    else document.documentElement.classList.toggle('is-paused', paused);
    if (SF.fireworks && SF.fireworks.setPaused) SF.fireworks.setPaused(paused);
    if (paused) {
      if (SF.audio && SF.audio.suspend) SF.audio.suspend();
      if (sweepRaf) {
        window.cancelAnimationFrame(sweepRaf);
        sweepRaf = null;
        state.sweeping = false;
        if (els.worry) els.worry.style.opacity = '0';
      }
    } else if (SF.audio && SF.audio.resume) {
      SF.audio.resume();
    }
  }

  /* ------------------------------------------------------- PNG snapshot */

  function rrPath(g, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    g.beginPath();
    g.moveTo(x + r, y);
    g.lineTo(x + w - r, y);
    g.quadraticCurveTo(x + w, y, x + w, y + r);
    g.lineTo(x + w, y + h - r);
    g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    g.lineTo(x + r, y + h);
    g.quadraticCurveTo(x, y + h, x, y + h - r);
    g.lineTo(x, y + r);
    g.quadraticCurveTo(x, y, x + r, y);
    g.closePath();
  }

  function star4(g, x, y, r, color, alpha, rot) {
    g.save();
    g.translate(x, y);
    g.rotate(rot || 0);
    g.globalAlpha = alpha == null ? 1 : alpha;
    g.fillStyle = color;
    g.beginPath();
    var k = r * 0.24;
    g.moveTo(0, -r);
    g.quadraticCurveTo(k, -k, r, 0);
    g.quadraticCurveTo(k, k, 0, r);
    g.quadraticCurveTo(-k, k, -r, 0);
    g.quadraticCurveTo(-k, -k, 0, -r);
    g.closePath();
    g.fill();
    g.restore();
  }

  function drawMorningBg(g, w, h) {
    var lg = g.createLinearGradient(0, 0, w, h);
    lg.addColorStop(0, '#FCF8F1');
    lg.addColorStop(0.48, '#F9F2E6');
    lg.addColorStop(1, '#F5E8D5');
    g.fillStyle = lg;
    g.fillRect(0, 0, w, h);

    var rg = g.createRadialGradient(w * 0.9, -h * 0.02, 0, w * 0.9, -h * 0.02, Math.max(w, h) * 0.62);
    rg.addColorStop(0, 'rgba(255, 240, 212, 0.85)');
    rg.addColorStop(0.45, 'rgba(255, 236, 204, 0.26)');
    rg.addColorStop(1, 'rgba(255, 232, 200, 0)');
    g.fillStyle = rg;
    g.fillRect(0, 0, w, h);

    var beams = [
      { x: w * 0.8, wd: Math.min(140, w * 0.1), a: 0.36 },
      { x: w * 0.63, wd: Math.min(100, w * 0.075), a: 0.28 },
      { x: w * 0.47, wd: Math.min(78, w * 0.06), a: 0.18 }
    ];
    g.save();
    g.filter = 'blur(42px)';
    for (var i = 0; i < beams.length; i++) {
      g.save();
      g.translate(beams[i].x, -h * 0.12);
      g.rotate(24 * Math.PI / 180);
      var blg = g.createLinearGradient(0, 0, 0, h * 1.4);
      blg.addColorStop(0, 'rgba(255, 224, 178, ' + beams[i].a + ')');
      blg.addColorStop(0.55, 'rgba(255, 224, 178, ' + (beams[i].a * 0.42) + ')');
      blg.addColorStop(1, 'rgba(255, 224, 178, 0)');
      g.fillStyle = blg;
      g.fillRect(-beams[i].wd / 2, 0, beams[i].wd, h * 1.4);
      g.restore();
    }
    g.restore();

    /* delicate leafy window-light whisper */
    g.save();
    g.filter = 'blur(5px)';
    g.globalAlpha = 0.06;
    g.strokeStyle = '#8E7358';
    g.fillStyle = '#8E7358';
    g.lineCap = 'round';
    var sw = Math.min(w * 0.64, 880);
    var sh = sw * 520 / 720;
    var ox = w - sw + w * 0.02;
    var oy = -h * 0.02;
    function L(x, y) { return [ox + (x / 720) * sw, oy + (y / 520) * sh]; }
    var p0 = L(300, 470), pc = L(420, 370), p1 = L(590, 218);
    g.lineWidth = 7;
    g.beginPath();
    g.moveTo(p0[0], p0[1]);
    g.quadraticCurveTo(pc[0], pc[1], p1[0], p1[1]);
    g.stroke();
    g.lineWidth = 4.5;
    var branches = [
      [470, 345, 542, 300, 636, 236],
      [398, 408, 440, 330, 452, 228],
      [548, 268, 610, 255, 678, 208],
      [494, 326, 520, 230, 556, 152]
    ];
    for (var b = 0; b < branches.length; b++) {
      var a0 = L(branches[b][0], branches[b][1]);
      var a1 = L(branches[b][2], branches[b][3]);
      var a2 = L(branches[b][4], branches[b][5]);
      g.beginPath();
      g.moveTo(a0[0], a0[1]);
      g.quadraticCurveTo(a1[0], a1[1], a2[0], a2[1]);
      g.stroke();
    }
    var leaves = [
      [322, 456, 46, 17, -38], [380, 420, 50, 18, -52], [430, 376, 46, 17, -28],
      [470, 340, 52, 18, -46], [520, 300, 46, 16, -22], [566, 254, 52, 18, -42],
      [612, 212, 44, 16, -30], [646, 184, 42, 15, -58], [410, 402, 44, 16, 58],
      [450, 316, 46, 17, 76], [440, 250, 46, 16, 88], [520, 240, 42, 15, 22],
      [610, 262, 44, 16, 16], [676, 206, 40, 14, 30], [560, 156, 42, 15, 68]
    ];
    for (var lf = 0; lf < leaves.length; lf++) {
      var lv = leaves[lf];
      var lp = L(lv[0], lv[1]);
      g.beginPath();
      g.ellipse(lp[0], lp[1], (lv[2] / 720) * sw, (lv[3] / 520) * sh, lv[4] * Math.PI / 180, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();

    var sp = (SF.lights && SF.lights.sparkles) || [];
    for (var s = 0; s < sp.length; s++) {
      star4(g, (sp[s].x / 100) * w, (sp[s].y / 100) * h, sp[s].s * 0.72, sp[s].c, 0.42, 0);
    }
  }

  function drawVillageSnapshot(g, w, h) {
    var vh = clamp(h * 0.165, 104, 176);
    var y0 = h - vh;
    var sx = w / 1440;
    var sy = vh / 160;
    function X(x) { return x * sx; }
    function Y(y) { return y0 + y * sy; }

    g.fillStyle = '#242D55';
    g.beginPath();
    g.moveTo(0, h);
    g.lineTo(0, Y(124));
    g.bezierCurveTo(X(110), Y(104), X(230), Y(112), X(330), Y(126));
    g.bezierCurveTo(X(430), Y(140), X(520), Y(128), X(620), Y(120));
    g.bezierCurveTo(X(720), Y(112), X(820), Y(128), X(930), Y(132));
    g.bezierCurveTo(X(1040), Y(136), X(1130), Y(112), X(1240), Y(108));
    g.bezierCurveTo(X(1330), Y(105), X(1400), Y(116), X(1440), Y(124));
    g.lineTo(w, h);
    g.closePath();
    g.fill();

    g.fillStyle = '#1B2340';
    g.beginPath();
    g.moveTo(0, h);
    g.lineTo(0, Y(144));
    g.bezierCurveTo(X(150), Y(138), X(280), Y(146), X(420), Y(144));
    g.bezierCurveTo(X(560), Y(141), X(680), Y(148), X(830), Y(146));
    g.bezierCurveTo(X(980), Y(144), X(1120), Y(138), X(1260), Y(142));
    g.bezierCurveTo(X(1350), Y(144), X(1400), Y(146), X(1440), Y(142));
    g.lineTo(w, h);
    g.closePath();
    g.fill();

    var lamps = [160, 464, 982, 1244];
    for (var li = 0; li < lamps.length; li++) {
      var lx = X(lamps[li]);
      var ly = Y(100);
      var halo = g.createRadialGradient(lx, ly, 0, lx, ly, 26 * sx + 8);
      halo.addColorStop(0, 'rgba(255, 220, 145, 0.55)');
      halo.addColorStop(0.4, 'rgba(255, 213, 128, 0.18)');
      halo.addColorStop(1, 'rgba(255, 213, 128, 0)');
      g.fillStyle = halo;
      g.beginPath();
      g.arc(lx, ly, 26 * sx + 8, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#141B33';
      g.lineWidth = 2.4 * sx + 0.6;
      g.beginPath();
      g.moveTo(lx, Y(100));
      g.lineTo(lx, Y(136));
      g.stroke();
      g.fillStyle = '#FFE29A';
      g.beginPath();
      g.arc(lx, ly, 3.6 * sx + 1.5, 0, Math.PI * 2);
      g.fill();
    }

    var pines = [
      [34, 78, 142, 22], [56, 96, 142, 16], [176, 100, 142, 14], [430, 104, 146, 15],
      [948, 98, 144, 18], [1104, 86, 142, 20], [1378, 88, 142, 18], [1408, 102, 142, 13]
    ];
    g.fillStyle = '#1F2A4A';
    for (var pi = 0; pi < pines.length; pi++) {
      var pn = pines[pi];
      var pcx = X(pn[0]);
      var pTop = Y(pn[1]);
      var pBase = Y(pn[2]);
      var pw = pn[3] * sx;
      var mid = pTop + (pBase - pTop) * 0.45;
      g.beginPath();
      g.moveTo(pcx, pTop);
      g.lineTo(pcx - pw * 0.62, mid);
      g.lineTo(pcx + pw * 0.62, mid);
      g.closePath();
      g.fill();
      g.beginPath();
      g.moveTo(pcx, pTop + (pBase - pTop) * 0.28);
      g.lineTo(pcx - pw, pBase);
      g.lineTo(pcx + pw, pBase);
      g.closePath();
      g.fill();
    }

    var houses = [
      { x: 72, y: 78, w: 92, h: 58, roof: 34, body: '#2B335A', roofC: '#1A2140', wins: [[86, 90, 17, 17], [118, 90, 17, 17]], door: [104, 112, 20, 24] },
      { x: 190, y: 94, w: 78, h: 46, roof: 33, body: '#2E365E', roofC: '#1C2444', wins: [[204, 104, 15, 15], [236, 104, 15, 15]], door: [220, 120, 18, 20] },
      { x: 306, y: 104, w: 64, h: 40, roof: 29, body: '#283057', roofC: '#19203E', wins: [[316, 114, 13, 13], [344, 114, 13, 13]], door: null },
      { x: 566, y: 118, w: 44, h: 30, roof: 20, body: '#262E55', roofC: '#18203C', wins: [[578, 126, 10, 10]], door: null },
      { x: 760, y: 116, w: 48, h: 32, roof: 22, body: '#283057', roofC: '#18203C', wins: [[772, 124, 10, 10], [790, 124, 10, 10]], door: null },
      { x: 878, y: 122, w: 40, h: 28, roof: 19, body: '#262E55', roofC: '#18203C', wins: [[888, 128, 9, 9]], door: null },
      { x: 1002, y: 104, w: 68, h: 42, roof: 27, body: '#2C345C', roofC: '#1A2140', wins: [[1016, 114, 13, 13], [1038, 114, 13, 13]], door: null },
      { x: 1132, y: 90, w: 86, h: 50, roof: 34, body: '#2B335A', roofC: '#1A2140', wins: [[1146, 100, 15, 15], [1180, 100, 15, 15]], door: [1164, 118, 18, 22] },
      { x: 1264, y: 72, w: 96, h: 60, roof: 36, body: '#2E365E', roofC: '#1C2444', wins: [[1280, 86, 18, 18], [1320, 86, 18, 18]], door: [1300, 108, 22, 24] }
    ];
    for (var hi = 0; hi < houses.length; hi++) {
      var ho = houses[hi];
      g.fillStyle = ho.body;
      g.fillRect(X(ho.x), Y(ho.y), ho.w * sx, ho.h * sy);
      g.fillStyle = ho.roofC;
      g.beginPath();
      g.moveTo(X(ho.x - 12), Y(ho.y + 1));
      g.lineTo(X(ho.x + ho.w / 2), Y(ho.y - ho.roof));
      g.lineTo(X(ho.x + ho.w + 12), Y(ho.y + 1));
      g.closePath();
      g.fill();
      if (ho.door) {
        g.fillStyle = '#151C36';
        g.fillRect(X(ho.door[0]), Y(ho.door[1]), ho.door[2] * sx, ho.door[3] * sy);
      }
      g.save();
      g.fillStyle = '#FFD580';
      g.shadowColor = 'rgba(255, 213, 128, 0.85)';
      g.shadowBlur = 9 * sx + 3;
      for (var wi = 0; wi < ho.wins.length; wi++) {
        var win = ho.wins[wi];
        g.fillRect(X(win[0]), Y(win[1]), win[2] * sx, win[3] * sy);
      }
      g.restore();
    }
  }

  function drawNightBg(g, w, h) {
    var lg = g.createLinearGradient(0, 0, 0, h);
    lg.addColorStop(0, '#1F2B4D');
    lg.addColorStop(0.48, '#2B3B68');
    lg.addColorStop(0.82, '#3F4A7A');
    lg.addColorStop(1, '#4F517F');
    g.fillStyle = lg;
    g.fillRect(0, 0, w, h);

    g.save();
    g.translate(w * 0.56, h * 0.36);
    g.rotate(-0.16);
    var mg = g.createLinearGradient(-w * 0.45, 0, w * 0.45, 0);
    mg.addColorStop(0, 'rgba(160, 185, 240, 0)');
    mg.addColorStop(0.3, 'rgba(170, 195, 245, 0.10)');
    mg.addColorStop(0.55, 'rgba(255, 253, 247, 0.07)');
    mg.addColorStop(0.8, 'rgba(178, 223, 219, 0.06)');
    mg.addColorStop(1, 'rgba(160, 185, 240, 0)');
    g.fillStyle = mg;
    g.fillRect(-w * 0.55, -h * 0.16, w * 1.1, h * 0.32);
    g.restore();

    var seed = 20270132 >>> 0;
    function rnd() {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    for (var i = 0; i < 92; i++) {
      var x = (rnd() * 0.98 + 0.01) * w;
      var y = (rnd() * 0.72 + 0.02) * h;
      if (i % 11 === 0) {
        var sz = rnd() * 6 + 7;
        var c = rnd() < 0.55 ? '#FFFDF7' : '#FFE082';
        rnd();
        rnd();
        star4(g, x, y, sz * 0.62, c, 0.86, 0);
      } else {
        var ss = rnd() * 1.8 + 1.1;
        rnd();
        rnd();
        g.fillStyle = 'rgba(255, 253, 247, ' + (0.4 + rnd() * 0.45).toFixed(2) + ')';
        g.beginPath();
        g.arc(x, y, ss * 0.56, 0, Math.PI * 2);
        g.fill();
      }
    }

    drawVillageSnapshot(g, w, h);
  }

  function drawFairySnapshot(g, w, h, topY, fh) {
    var swags = (SF.lights && SF.lights.SWAGS) || [];
    var sx = w / 1440;
    var sy = fh / 112;
    function X(x) { return x * sx; }
    function Y(y) { return topY + y * sy; }

    for (var i = 0; i < swags.length; i++) {
      var sw = swags[i];
      g.save();
      g.strokeStyle = 'rgba(255, 241, 184, 0.10)';
      g.lineWidth = 5;
      g.beginPath();
      g.moveTo(X(sw.p0.x), Y(sw.p0.y));
      g.quadraticCurveTo(X(sw.c.x), Y(sw.c.y), X(sw.p1.x), Y(sw.p1.y));
      g.stroke();
      g.strokeStyle = '#1A2342';
      g.lineWidth = 2.2;
      g.beginPath();
      g.moveTo(X(sw.p0.x), Y(sw.p0.y));
      g.quadraticCurveTo(X(sw.c.x), Y(sw.c.y), X(sw.p1.x), Y(sw.p1.y));
      g.stroke();
      g.restore();

      for (var b = 0; b < sw.count; b++) {
        var t = (b + 0.5) / sw.count;
        var mt = 1 - t;
        var bx = mt * mt * sw.p0.x + 2 * mt * t * sw.c.x + t * t * sw.p1.x;
        var by = mt * mt * sw.p0.y + 2 * mt * t * sw.c.y + t * t * sw.p1.y + 8;
        var px = X(bx);
        var py = Y(by);
        var halo = g.createRadialGradient(px, py, 0, px, py, 17);
        halo.addColorStop(0, 'rgba(255, 225, 160, 0.75)');
        halo.addColorStop(0.45, 'rgba(255, 183, 77, 0.3)');
        halo.addColorStop(1, 'rgba(255, 183, 77, 0)');
        g.fillStyle = halo;
        g.beginPath();
        g.arc(px, py, 17, 0, Math.PI * 2);
        g.fill();
        var core = g.createRadialGradient(px, py, 0, px, py, 5.6);
        core.addColorStop(0, '#FFFDF7');
        core.addColorStop(0.5, '#FFF1B8');
        core.addColorStop(1, '#FFD27A');
        g.fillStyle = core;
        g.beginPath();
        g.arc(px, py, 5.4, 0, Math.PI * 2);
        g.fill();
      }
    }
  }

  function drawIconImage(g, img, r) {
    if (!img || !img.complete || !img.naturalWidth || !img.naturalHeight) return;
    try {
      var k = Math.min(r.width / img.naturalWidth, r.height / img.naturalHeight);
      var dw = img.naturalWidth * k;
      var dh = img.naturalHeight * k;
      g.drawImage(img, r.left + (r.width - dw) / 2, r.top + (r.height - dh) / 2, dw, dh);
    } catch (e) { /* ignore draw errors */ }
  }

  function drawStickerSnapshot(g, el) {
    var r = el.getBoundingClientRect();
    var label = el.textContent || '';
    g.save();
    rrPath(g, r.left + 3, r.top + 4, r.width - 6, r.height - 8, 13);
    g.fillStyle = 'rgba(255, 251, 242, 0.92)';
    g.fill();
    g.lineWidth = 1;
    g.strokeStyle = 'rgba(230, 169, 76, 0.45)';
    g.stroke();
    g.fillStyle = '#E6A94C';
    g.beginPath();
    g.arc(r.left + 17, r.top + r.height / 2, 3.4, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#4B3B2F';
    g.font = '700 13px ' + FONT;
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.fillText(label, r.left + 27, r.top + r.height / 2 + 0.5);
    g.restore();
  }

  function drawDesktopSnapshot(g, w, h) {
    var night = state.theme === 'fireworks';
    var labelColor = night ? '#F8F4EC' : '#3D3128';

    var icons = document.querySelectorAll('#desktop-left .icon, #desktop-right .icon');
    for (var i = 0; i < icons.length; i++) {
      var btn = icons[i];
      var art = btn.querySelector('.icon-art');
      var img = btn.querySelector('.icon-img');
      var lbl = btn.querySelector('.icon-label');
      if (!art || !img) continue;
      var ar = art.getBoundingClientRect();
      drawIconImage(g, img, ar);
      if (lbl && lbl.textContent) {
        var lr = lbl.getBoundingClientRect();
        g.save();
        g.fillStyle = labelColor;
        g.font = '500 12px ' + FONT;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        if (night) {
          g.shadowColor = 'rgba(10, 15, 32, 0.55)';
          g.shadowBlur = 4;
          g.shadowOffsetY = 1;
        }
        g.fillText(lbl.textContent, ar.left + ar.width / 2, lr.top + lr.height / 2);
        g.restore();
      }
    }

    var dock = $('dock');
    if (dock) {
      var dr = dock.getBoundingClientRect();
      g.save();
      rrPath(g, dr.left, dr.top, dr.width, dr.height, 24);
      g.fillStyle = night ? 'rgba(30, 41, 74, 0.62)' : 'rgba(255, 252, 246, 0.72)';
      g.fill();
      g.lineWidth = 1;
      g.strokeStyle = night ? 'rgba(255, 255, 255, 0.2)' : 'rgba(255, 255, 255, 0.88)';
      g.stroke();
      g.restore();

      var items = dock.querySelectorAll('.dock-item');
      for (var d = 0; d < items.length; d++) {
        var ditem = items[d];
        var dart = ditem.querySelector('.icon-art');
        if (!dart) continue;
        var dimg;
        if (ditem.id === 'dock-trash') {
          dimg = ditem.querySelector(state.trashFull ? '.trash-full img' : '.trash-empty img');
        } else {
          dimg = ditem.querySelector('img');
        }
        drawIconImage(g, dimg, dart.getBoundingClientRect());
      }
    }

    if (state.stickers) {
      var stickers = document.querySelectorAll('#sticker-layer .sticker');
      for (var s = 0; s < stickers.length; s++) drawStickerSnapshot(g, stickers[s]);
    }
  }

  function drawMenubarSnapshot(g, w, theme) {
    var night = theme === 'fireworks';
    g.save();
    g.fillStyle = night ? 'rgba(20, 28, 54, 0.5)' : 'rgba(255, 252, 246, 0.6)';
    g.fillRect(0, 0, w, 30);
    g.strokeStyle = night ? 'rgba(255, 255, 255, 0.1)' : 'rgba(120, 86, 52, 0.08)';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(0, 30.5);
    g.lineTo(w, 30.5);
    g.stroke();

    g.fillStyle = night ? '#F8F4EC' : '#3D3128';
    g.beginPath();
    g.arc(18, 15, 4, 0, Math.PI * 2);
    g.fill();
    g.font = '600 12px ' + FONT;
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.fillText('Cozyicons · 2027 初一', 30, 15);

    g.textAlign = 'right';
    g.font = '500 11.5px ' + FONT;
    g.fillStyle = night ? 'rgba(248, 244, 236, 0.78)' : 'rgba(61, 49, 40, 0.62)';
    g.fillText('暖阳 / 烟花夜 · 桌搭玩具', w - 16, 15);
    g.restore();
  }

  function exportSnapshot() {
    try {
      var w = window.innerWidth;
      var h = window.innerHeight;
      var scale = Math.min(2, window.devicePixelRatio || 1);
      var c = document.createElement('canvas');
      c.width = Math.round(w * scale);
      c.height = Math.round(h * scale);
      var g = c.getContext('2d');
      if (!g) { toast('当前环境不支持截图导出'); return; }
      g.scale(scale, scale);

      if (state.theme === 'fireworks') {
        drawNightBg(g, w, h);
        drawFairySnapshot(g, w, h, 29, clamp(h * 0.088, 58, 92));
      } else {
        drawMorningBg(g, w, h);
      }

      if (els.canvas && els.canvas.width > 0) {
        try { g.drawImage(els.canvas, 0, 0, w, h); } catch (e) { /* ignore */ }
      }

      drawDesktopSnapshot(g, w, h);
      drawMenubarSnapshot(g, w, state.theme);

      c.toBlob(function (blob) {
        if (!blob) { toast('导出失败，请稍后再试'); return; }
        try {
          var url = URL.createObjectURL(blob);
          var a = document.createElement('a');
          a.href = url;
          a.download = 'cozyicons-2027-' + state.theme + '.png';
          document.body.appendChild(a);
          a.click();
          a.remove();
          window.setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
          toast('已导出 PNG 截图');
        } catch (e) {
          toast('导出失败，请稍后再试');
        }
      }, 'image/png');
    } catch (err) {
      toast('本地文件导出受限，请通过本地服务打开后导出');
    }
  }

  /* ---------------------------------------------------------------- init */

  function cacheEls() {
    els.canvas = $('fx-canvas');
    els.desktop = $('desktop');
    els.dock = $('dock');
    els.hint = $('hint-line');
    els.toast = $('toast');
    els.luckCard = $('luck-card');
    els.luckTitle = els.luckCard ? els.luckCard.querySelector('.luck-title') : null;
    els.luckSub = els.luckCard ? els.luckCard.querySelector('.luck-sub') : null;
    els.floaty = $('floaty-layer');
    els.worry = $('worry-ball');
    els.backdrop = $('backdrop');
  }

  function init() {
    cacheEls();

    var params = new URLSearchParams(window.location.search);
    state.overlay = params.get('mode') === 'overlay';
    var urlTheme = params.get('theme');
    var stored = null;
    try { stored = window.localStorage.getItem('sf-v3-theme'); } catch (e) { /* ignore */ }
    var initialTheme = (urlTheme === 'fireworks' || urlTheme === 'morning')
      ? urlTheme
      : (stored === 'fireworks' || stored === 'morning' ? stored : 'morning');

    if (window.SF.audio && window.SF.audio.setEnabled) window.SF.audio.setEnabled(false);
    if (window.SF.lights && window.SF.lights.init) bulbCount = window.SF.lights.init();
    if (window.SF.fireworks && window.SF.fireworks.init) window.SF.fireworks.init(els.canvas);
    if (window.SF.stickers && window.SF.stickers.init) window.SF.stickers.init();

    buildDesktop();
    setupOverlay();
    setupPopover();
    bindGlobal();
    setupReducedMotion();

    state.theme = 'morning';
    setTheme(initialTheme, { initial: true });
    syncSoundUI();
    setStickers(false, { silent: true });
    setTrashState(false);

    if (els.worry) {
      els.worry.style.opacity = '0';
      els.worry.style.transform = 'translate(-200px, -200px) scale(0.8) rotate(0deg)';
    }

    if (state.overlay) {
      dismissHint();
    } else if (els.hint) {
      hintTimer = window.setTimeout(dismissHint, 4000);
    }

    document.addEventListener('visibilitychange', function () {
      setPaused(document.hidden);
    });

    window.SF.app = {
      state: state,
      setTheme: function (name, opts) { setTheme(name, opts || { manual: true }); },
      toggleSound: toggleSound,
      setSound: setSound,
      toggleStickers: toggleStickers,
      setStickers: setStickers,
      setAutoShow: setAutoShow,
      toggleTrash: toggleTrash,
      runSweep: runSweep,
      setTrashState: setTrashState,
      openPopover: openPopover,
      closePopover: closePopover,
      loadedIconCount: loadedIconCount,
      exportSnapshot: exportSnapshot,
      overlayPop: overlayPop,
      setPaused: setPaused,
      showBubble: showBubble,
      toast: toast,
      getBulbCount: function () { return bulbCount; }
    };

    document.documentElement.setAttribute('data-sf-ready', '1');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
