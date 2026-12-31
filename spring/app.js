/* =========================================================================
   春宵暖灯 · Hearth Lantern CNY — App Orchestrator
   Desktop icons, backdrops, control drawer, snapshot export, overlay bridge.
   Zero dependencies. Works over file:// and local HTTP.
   ========================================================================= */
(function () {
  'use strict';

  const SF = (window.SF = window.SF || {});
  const SF_VERSION = '1.0.0';
  const STORE_KEY = 'hearth-lantern-cny-v1';
  let OVERLAY = false;
  try {
    OVERLAY = new URLSearchParams(window.location.search).get('mode') === 'overlay';
  } catch (err) { OVERLAY = false; }

  const clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  const reducedQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;

  let reduced = !!(reducedQuery && reducedQuery.matches);
  let currentBackdrop = 'eve-night';
  let autoShow = false;
  let autoBeforeFinale = false;
  let showActive = false;
  let soundPref = false;
  let drawerOpen = false;
  let activeTab = 'fireworks';
  let booting = true;
  let persistTimer = null;
  let toastTimer = null;
  let iconZ = 30;
  let skyPointer = null;

  const BACKDROP_NAMES = {
    'eve-night': '除夕暖夜',
    'warm-window': '暖日窗棂',
    'rice-paper': '宣纸极简',
  };
  const BACKDROP_ORDER = ['eve-night', 'warm-window', 'rice-paper'];

  const BLESSINGS = [
    '灯火可亲，岁岁常安。',
    '愿你今年：需求靠谱，代码无错，上线稳稳的。',
    '三餐烟火暖，四季皆温柔。',
    '福到了，好事也到了。',
    '三阳开泰，羊年大吉，柿柿如意！',
    '新的一年，眼里有光，桌上有灯。',
    '所愿皆成，所行皆坦途。',
    '把烦恼清零，把福气加满。',
  ];

  /* ---------------------------------------------------------------------
     Icon catalogue (16 exact IDs, 4 sheets x 4 quadrants)
     --------------------------------------------------------------------- */
  const ICONS = [
    { id: '01-folder-red-packet', label: '红包', name: '红包文件夹', hint: '派发新春利是', fb: 0 },
    { id: '02-folder-lantern', label: '灯笼', name: '灯笼文件夹', hint: '点亮 / 熄灭满院灯笼', fb: 1 },
    { id: '03-trash-empty', label: '空福桶', name: '空福桶', hint: '扫去旧尘，清爽迎春', fb: 2 },
    { id: '04-trash-full', label: '满福桶', name: '满福桶', hint: '泼天福气已到账', fb: 3 },
    { id: '05-notes-scroll', label: '春联笔记', name: '春联笔记', hint: '打开春联编辑器', fb: 4 },
    { id: '06-browser-compass', label: '玉盘浏览器', name: '玉盘浏览器', hint: '切换桌面背景', fb: 5 },
    { id: '07-code-abacus', label: '算盘代码', name: '算盘代码', hint: '算珠一拨，上线稳稳', fb: 6 },
    { id: '08-terminal-seal', label: '玉玺终端', name: '玉玺终端', hint: '新春部署，福气 100%', fb: 7 },
    { id: '09-music-pipa', label: '黑胶雅乐', name: '黑胶雅乐', hint: '开 / 关音效', fb: 8 },
    { id: '10-chat-lantern', label: '暖灯对话', name: '暖灯对话', hint: '收一句新年祝福', fb: 9 },
    { id: '11-photos-window', label: '花窗相册', name: '花窗相册', hint: '窗花绽放', fb: 10 },
    { id: '12-video-shadow', label: '戏台影音', name: '戏台影音', hint: '开锣，上演皮影烟花', fb: 11 },
    { id: '13-calendar-lunar', label: '红历日程', name: '红历日程', hint: '今日宜点灯、放烟花', fb: 12 },
    { id: '14-clock-gong', label: '铜铃时钟', name: '铜铃时钟', hint: '敲响铜铃报时', fb: 13 },
    { id: '15-downloads-persimmon', label: '柿柿下载', name: '柿柿下载', hint: '保存高清截图', fb: 14 },
    { id: '16-luck-sheep-charm', label: '羊年福坠', name: '羊年福坠', hint: '金色祝福绽放', fb: 15 },
  ];

  /* Tasteful inline lacquer-and-gold fallbacks — used until real PNGs exist */
  const FALLBACK_SVGS = [
    // 01 red packet folder
    '<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="15" y="7" width="34" height="50" rx="7" fill="#B83B2E" stroke="#F4DFAA" stroke-width="2"/><path d="M15 21 Q32 35 49 21" fill="#9E2B22" stroke="#F4DFAA" stroke-width="1.6"/><circle cx="32" cy="33" r="9" fill="#E6C57A"/><text x="32" y="37.5" text-anchor="middle" font-size="12" font-family="Kaiti SC, STKaiti, serif" fill="#7B1F1A">福</text></svg>',
    // 02 lantern folder
    '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M7 20 h18 l5 6 h27 a4 4 0 0 1 4 4 v22 a4 4 0 0 1 -4 4 H11 a4 4 0 0 1 -4 -4 Z" fill="#9E2B22" stroke="#F4DFAA" stroke-width="2"/><ellipse cx="37" cy="33" rx="10" ry="11" fill="#C94B36" stroke="#F4DFAA" stroke-width="1.5"/><rect x="32" y="20" width="10" height="4" rx="1.5" fill="#E6C57A"/><rect x="32" y="44" width="10" height="3" rx="1.5" fill="#E6C57A"/><path d="M37 47 v9" stroke="#E6C57A" stroke-width="2" stroke-linecap="round"/></svg>',
    // 03 empty fortune bucket
    '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M15 21 h34 l-3 33 a4 4 0 0 1 -4 4 H22 a4 4 0 0 1 -4 -4 Z" fill="#7B1F1A" stroke="#E6C57A" stroke-width="2"/><rect x="11" y="14" width="42" height="8" rx="3.5" fill="#E6C57A"/><path d="M25 31 v17 M32 31 v17 M39 31 v17" stroke="#E6C57A" stroke-width="1.8" opacity=".55"/><circle cx="32" cy="41" r="6" fill="none" stroke="#F4DFAA" stroke-width="1.5" opacity=".85"/></svg>',
    // 04 full fortune bucket
    '<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="21" cy="12" r="4" fill="#D4A853"/><circle cx="32" cy="9" r="5" fill="#F4DFAA"/><circle cx="43" cy="12" r="4" fill="#E6C57A"/><ellipse cx="32" cy="23" rx="13" ry="4.5" fill="#E6C57A"/><path d="M15 24 h34 l-3 30 a4 4 0 0 1 -4 4 H22 a4 4 0 0 1 -4 -4 Z" fill="#9E2B22" stroke="#E6C57A" stroke-width="2"/><circle cx="32" cy="40" r="8" fill="#E6C57A"/><text x="32" y="44" text-anchor="middle" font-size="11" font-family="Kaiti SC, STKaiti, serif" fill="#7B1F1A">福</text></svg>',
    // 05 couplet notes scroll
    '<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="19" y="6" width="26" height="52" rx="3" fill="#B83B2E" stroke="#F4DFAA" stroke-width="1.6"/><rect x="14" y="4" width="36" height="6" rx="3" fill="#E6C57A"/><rect x="14" y="54" width="36" height="6" rx="3" fill="#E6C57A"/><text x="32" y="24" text-anchor="middle" font-size="11" font-family="Kaiti SC, STKaiti, serif" fill="#F4DFAA">春</text><text x="32" y="40" text-anchor="middle" font-size="11" font-family="Kaiti SC, STKaiti, serif" fill="#F4DFAA">联</text></svg>',
    // 06 jade compass browser
    '<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="24" fill="#F6EFE2" stroke="#D4A853" stroke-width="2.6"/><circle cx="32" cy="32" r="19" fill="none" stroke="#4F7B6C" stroke-width="1.5" opacity=".8"/><path d="M42 22 L35 35 L22 42 L29 29 Z" fill="#B83B2E"/><circle cx="32" cy="32" r="3" fill="#E6C57A"/><path d="M32 6 v4 M32 54 v4 M6 32 h4 M54 32 h4" stroke="#D4A853" stroke-width="2.2" stroke-linecap="round"/></svg>',
    // 07 abacus code
    '<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="8" y="10" width="48" height="44" rx="7" fill="#352823" stroke="#D4A853" stroke-width="2.6"/><path d="M8 26 h48 M8 40 h48" stroke="#D4A853" stroke-width="2"/><circle cx="18" cy="19" r="3.2" fill="#E6C57A"/><circle cx="27" cy="19" r="3.2" fill="#B83B2E"/><circle cx="39" cy="33" r="3.2" fill="#E6C57A"/><circle cx="47" cy="33" r="3.2" fill="#4F7B6C"/><circle cx="21" cy="47" r="3.2" fill="#E6C57A"/><circle cx="41" cy="47" r="3.2" fill="#B83B2E"/></svg>',
    // 08 jade seal terminal
    '<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="10" y="11" width="44" height="36" rx="6" fill="#241D1B" stroke="#D4A853" stroke-width="2.5"/><path d="M18 22 l6 5 -6 5 M28 32 h10" fill="none" stroke="#E6C57A" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><rect x="21" y="49" width="22" height="6" rx="2" fill="#9E2B22" stroke="#E6C57A" stroke-width="1.5"/><circle cx="45" cy="41" r="4.5" fill="#B83B2E" stroke="#E6C57A" stroke-width="1.4"/></svg>',
    // 09 vinyl pipa
    '<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="24" fill="#1E171D" stroke="#D4A853" stroke-width="2.5"/><circle cx="32" cy="32" r="14" fill="none" stroke="#E6C57A" stroke-width="1" opacity=".35"/><circle cx="32" cy="32" r="9" fill="#B83B2E"/><circle cx="32" cy="32" r="2.6" fill="#F4DFAA"/><path d="M17 20 q4 -5 8 0 M39 44 q4 5 8 0" stroke="#F4DFAA" stroke-width="2" fill="none" stroke-linecap="round"/></svg>',
    // 10 warm lantern chat
    '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M13 13 h38 a6 6 0 0 1 6 6 v20 a6 6 0 0 1 -6 6 H31 l-10 10 v-10 h-8 a6 6 0 0 1 -6 -6 V19 a6 6 0 0 1 6 -6 Z" fill="#F6EFE2" stroke="#D4A853" stroke-width="2"/><ellipse cx="32" cy="30" rx="8" ry="9" fill="#B83B2E"/><rect x="28" y="18" width="8" height="3" rx="1" fill="#D4A853"/><rect x="28" y="38" width="8" height="3" rx="1" fill="#D4A853"/><circle cx="19" cy="30" r="2" fill="#D96A32"/><circle cx="45" cy="30" r="2" fill="#4F7B6C"/></svg>',
    // 11 lattice photos
    '<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="8" y="10" width="48" height="44" rx="5" fill="#FBF6EC" stroke="#6B4630" stroke-width="3"/><path d="M32 10 v44 M8 32 h48" stroke="#6B4630" stroke-width="2.5"/><circle cx="20" cy="21" r="5" fill="#D96A32"/><path d="M12 46 q8 -12 16 -4 q5 -7 12 0 q5 -5 12 4 Z" fill="#4F7B6C" opacity=".82"/><circle cx="45" cy="21" r="4" fill="#B83B2E"/></svg>',
    // 12 shadow play video
    '<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="8" y="13" width="48" height="34" rx="7" fill="#241D1B" stroke="#D4A853" stroke-width="2.5"/><path d="M27 22 v16 l14 -8 Z" fill="#E6C57A"/><path d="M20 53 h24 M26 47 v6 M38 47 v6" stroke="#D4A853" stroke-width="2.5" stroke-linecap="round"/><circle cx="50" cy="17" r="3" fill="#B83B2E"/></svg>',
    // 13 red lunar calendar
    '<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="9" y="12" width="46" height="44" rx="6" fill="#FBF6EC" stroke="#B83B2E" stroke-width="2.5"/><path d="M9 18 a6 6 0 0 1 6 -6 h34 a6 6 0 0 1 6 6 v7 H9 Z" fill="#B83B2E"/><rect x="19" y="7" width="4" height="10" rx="2" fill="#D4A853"/><rect x="41" y="7" width="4" height="10" rx="2" fill="#D4A853"/><text x="32" y="46" text-anchor="middle" font-size="22" font-family="Kaiti SC, STKaiti, serif" fill="#9E2B22">福</text></svg>',
    // 14 bronze-bell clock
    '<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="24" fill="#FBF6EC" stroke="#D4A853" stroke-width="3"/><circle cx="32" cy="32" r="19" fill="none" stroke="#B83B2E" stroke-width="1" opacity=".5"/><path d="M32 18 v14 l9 6" fill="none" stroke="#352823" stroke-width="3" stroke-linecap="round"/><circle cx="32" cy="32" r="2.6" fill="#B83B2E"/><path d="M32 4 v4 M60 32 h-4 M32 60 v-4 M4 32 h4" stroke="#D4A853" stroke-width="2.2" stroke-linecap="round"/></svg>',
    // 15 persimmon downloads
    '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M16 30 q4 -10 16 -10 q12 0 16 10 l-4 24 q-12 5 -24 0 Z" fill="#D96A32" stroke="#F4DFAA" stroke-width="1.8"/><path d="M32 20 q-10 -6 -15 0 q8 4 15 0 q7 4 15 0 q-5 -6 -15 0" fill="#4F7B6C"/><rect x="30" y="12" width="4" height="8" rx="2" fill="#5A3A2A"/><path d="M32 36 v13 m-6 -6 l6 6 6 -6" fill="none" stroke="#FBF6EC" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    // 16 lucky sheep charm
    '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 8 v8" stroke="#D4A853" stroke-width="2.5" stroke-linecap="round"/><circle cx="32" cy="36" r="21" fill="#9E2B22" stroke="#E6C57A" stroke-width="3"/><circle cx="24" cy="30" r="6" fill="#F6EFE2"/><circle cx="40" cy="30" r="6" fill="#F6EFE2"/><circle cx="32" cy="26" r="5.5" fill="#F6EFE2"/><circle cx="26" cy="34" r="2" fill="#241D1B"/><circle cx="38" cy="34" r="2" fill="#241D1B"/><path d="M29 41 q3 3 6 0" stroke="#241D1B" stroke-width="1.8" fill="none" stroke-linecap="round"/><path d="M26 52 h12" stroke="#E6C57A" stroke-width="2.4" stroke-linecap="round"/><path d="M32 54 v5" stroke="#E6C57A" stroke-width="2"/></svg>',
  ];

  SF.ICONS = ICONS;
  SF.VERSION = SF_VERSION;

  /* ---------------------------------------------------------------------
     Small UI helpers
     --------------------------------------------------------------------- */
  function toast(msg) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('is-show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.classList.remove('is-show');
      toastTimer = null;
    }, 2600);
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  /* ---------------------------------------------------------------------
     Persistence (safe try/catch wrapper)
     --------------------------------------------------------------------- */
  function loadSaved() {
    try {
      const raw = window.localStorage.getItem(STORE_KEY);
      if (!raw) return null;
      const obj = JSON.parse(raw);
      return obj && typeof obj === 'object' ? obj : null;
    } catch (err) {
      return null;
    }
  }

  function persist() {
    try {
      const payload = {
        v: 1,
        savedAt: Date.now(),
        backdrop: currentBackdrop,
        autoShow: !!autoShow,
        sound: !!soundPref,
        lanterns: SF.lanterns ? SF.lanterns.getState() : null,
        couplets: SF.couplets ? SF.couplets.getState() : null,
      };
      window.localStorage.setItem(STORE_KEY, JSON.stringify(payload));
    } catch (err) {
      /* storage unavailable — keep running in memory */
    }
  }

  function schedulePersist() {
    if (persistTimer) clearTimeout(persistTimer);
    persistTimer = setTimeout(function () {
      persistTimer = null;
      persist();
    }, 160);
  }

  /* ---------------------------------------------------------------------
     Sound preference (audio context only created inside a user gesture)
     --------------------------------------------------------------------- */
  function syncSoundUi() {
    const b = document.getElementById('btn-sound');
    if (!b) return;
    b.textContent = soundPref ? '🔊 音效' : '🔇 音效';
    b.setAttribute('aria-pressed', soundPref ? 'true' : 'false');
    b.classList.toggle('is-on', soundPref);
  }

  function activateAudio() {
    if (!soundPref || !SF.audio) return;
    if (!SF.audio.isEnabled()) {
      SF.audio.setEnabled(true);
    } else {
      SF.audio.resume();
    }
  }

  function toggleSound() {
    soundPref = !soundPref;
    if (SF.audio) SF.audio.setEnabled(soundPref);
    syncSoundUi();
    toast(soundPref ? '音效已开启 · 爆竹与铜铃就绪' : '音效已静音');
    schedulePersist();
  }

  /* ---------------------------------------------------------------------
     Auto festival show state
     --------------------------------------------------------------------- */
  function syncAutoUi() {
    const sw = document.getElementById('sw-auto');
    if (sw) sw.checked = !!autoShow;
  }

  function onAutoToggleChange(on) {
    on = !!on;
    if (SF.fireworks && SF.fireworks.isFinaleActive && SF.fireworks.isFinaleActive()) {
      autoBeforeFinale = on;
      SF.fireworks.setAutoShow(on);
      autoShow = on;
      syncAutoUi();
      return;
    }
    autoShow = on;
    if (SF.fireworks) SF.fireworks.setAutoShow(on);
    syncAutoUi();
    schedulePersist();
    toast(on ? '烟花秀已开启 · 节奏绽放中' : '烟花秀已暂停');
  }

  /* ---------------------------------------------------------------------
     Backdrops
     --------------------------------------------------------------------- */
  function setBackdrop(id, opts) {
    if (BACKDROP_ORDER.indexOf(id) < 0) return;
    currentBackdrop = id;
    document.documentElement.setAttribute('data-backdrop', id);
    document.querySelectorAll('.bd-btn').forEach(function (b) {
      b.classList.toggle('is-active', b.getAttribute('data-backdrop-btn') === id);
    });
    if (!(opts && opts.silent)) schedulePersist();
  }

  function cycleBackdrop() {
    if (OVERLAY) {
      toast('悬浮模式保留透明桌面 · 桌面背景请在完整工坊中切换');
      return;
    }
    const idx = BACKDROP_ORDER.indexOf(currentBackdrop);
    const next = BACKDROP_ORDER[(idx + 1) % BACKDROP_ORDER.length];
    setBackdrop(next);
    toast('玉盘浏览器 · 切换背景：' + BACKDROP_NAMES[next]);
  }

  /* ---------------------------------------------------------------------
     Playful micro-actions for desktop & dock icons
     --------------------------------------------------------------------- */
  function iconCenter(node) {
    const W = window.innerWidth;
    const H = window.innerHeight;
    if (!node || !node.getBoundingClientRect) {
      return { rect: { left: W / 2, top: H / 2, width: 0, height: 0 }, cx: W / 2, cy: H / 2, W: W, H: H };
    }
    const r = node.getBoundingClientRect();
    return { rect: r, cx: r.left + r.width / 2, cy: r.top + r.height / 2, W: W, H: H };
  }

  function spawnFloaties(rect, items, count) {
    const layer = document.getElementById('floaty-layer');
    if (!layer) return;
    const n = count || 8;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height * 0.25;
    for (let i = 0; i < n; i++) {
      const s = el('span', 'floaty', items[i % items.length]);
      const dx = Math.round((Math.random() - 0.5) * 150);
      const rot = Math.round((Math.random() - 0.5) * 50);
      const dur = 1300 + Math.round(Math.random() * 700);
      const delay = Math.round(Math.random() * 220);
      s.style.left = Math.round(cx + (Math.random() - 0.5) * 40) + 'px';
      s.style.top = Math.round(cy + (Math.random() - 0.5) * 20) + 'px';
      s.style.setProperty('--dx', dx + 'px');
      s.style.setProperty('--rot', rot + 'deg');
      s.style.setProperty('--dur', dur + 'ms');
      s.style.animationDelay = delay + 'ms';
      layer.appendChild(s);
      setTimeout(function () { if (s.parentNode) s.parentNode.removeChild(s); }, dur + delay + 120);
    }
  }

  function spawnBubble(text) {
    const old = document.querySelector('.chat-bubble');
    if (old && old.parentNode) old.parentNode.removeChild(old);
    const b = el('div', 'chat-bubble');
    b.appendChild(el('span', 'bubble-lantern', '🏮'));
    b.appendChild(el('span', 'bubble-text', text));
    document.body.appendChild(b);
    setTimeout(function () { if (b.parentNode) b.parentNode.removeChild(b); }, 3600);
  }

  function spawnTerminal() {
    const old = document.querySelector('.term-pop');
    if (old && old.parentNode) old.parentNode.removeChild(old);
    const box = el('div', 'term-pop');
    const lines = [
      '$ cny deploy --new-year',
      '✔ 灯火已点亮 · 福气 100%',
      '✔ 春联已贴好 · Bug 已清零',
      '➜ 三阳开泰，上线大吉',
    ];
    lines.forEach(function (t, i) {
      const line = el('div', 'term-line' + (i === 0 ? ' term-cmd' : ''), t);
      line.style.animationDelay = (i * 160) + 'ms';
      box.appendChild(line);
    });
    document.body.appendChild(box);
    setTimeout(function () { if (box.parentNode) box.parentNode.removeChild(box); }, 3600);
  }

  function todayLabel() {
    const d = new Date();
    const days = ['日', '一', '二', '三', '四', '五', '六'];
    return d.getFullYear() + '年' + (d.getMonth() + 1) + '月' + d.getDate() + '日 · 星期' + days[d.getDay()];
  }

  function clockLabel() {
    const d = new Date();
    const p = function (n) { return String(n).padStart(2, '0'); };
    return p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds());
  }

  function doSnapshot() {
    if (SF.bridge && typeof SF.bridge.snapshot === 'function') {
      SF.bridge.snapshot();
    }
  }

  const ACTIONS = {
    '01-folder-red-packet': function (t) {
      spawnFloaties(t.rect, ['🧧', '🧧', '🪙', '✨', '福'], 9);
      if (SF.audio) { SF.audio.chime(880); SF.audio.blessing(); }
      toast('红包派发中 · 新春利是到，见者有份！');
    },
    '02-folder-lantern': function () {
      if (SF.lanterns.anyLit()) {
        SF.lanterns.dimAll();
        toast('灯笼已熄灭 · 夜色静好');
      } else {
        SF.lanterns.lightAll();
        toast('灯笼已点亮 · 满院暖光');
      }
    },
    '03-trash-empty': function () {
      SF.fireworks.clear();
      if (SF.audio) SF.audio.paperTap();
      toast('空福桶 · 扫去旧尘，清清爽爽迎新年');
    },
    '04-trash-full': function (t) {
      SF.fireworks.burstAt(clamp(t.cx, 50, t.W - 50), Math.max(90, t.cy - 36), 'blessing', 1.05);
      spawnFloaties(t.rect, ['福', '🪙', '✨', '福', '🧧'], 8);
      toast('满福桶 · 泼天福气已到账！');
    },
    '05-notes-scroll': function () {
      openDrawer('couplets');
      if (SF.audio) SF.audio.paperTap();
      const card = document.getElementById('editor-card');
      if (card) {
        card.classList.remove('is-flash');
        void card.offsetWidth;
        card.classList.add('is-flash');
      }
      toast('春联笔记 · 在这里写下你的年味');
    },
    '06-browser-compass': function () {
      cycleBackdrop();
    },
    '07-code-abacus': function (t) {
      spawnFloaties(t.rect, ['0', '1', '{ }', '</>', '¥', '✦'], 9);
      if (SF.audio) SF.audio.chime(660);
      toast('算盘代码 · 需求无错，上线稳稳的');
    },
    '08-terminal-seal': function () {
      spawnTerminal();
      if (SF.audio) SF.audio.chime(523);
    },
    '09-music-pipa': function (t) {
      toggleSound();
      if (soundPref) spawnFloaties(t.rect, ['♪', '♫', '♪', '✦'], 5);
    },
    '10-chat-lantern': function () {
      const line = BLESSINGS[Math.floor(Math.random() * BLESSINGS.length)];
      spawnBubble(line);
      if (SF.audio) SF.audio.chime(784);
      toast('暖灯对话 · 有人给你捎来一句祝福');
    },
    '11-photos-window': function () {
      const layer = document.getElementById('couplet-layer');
      if (layer) {
        const bloom = el('div', 'flower-bloom', '❀');
        layer.appendChild(bloom);
        setTimeout(function () { if (bloom.parentNode) bloom.parentNode.removeChild(bloom); }, 2000);
      }
      if (SF.audio) SF.audio.chime(988);
      toast('花窗相册 · 窗花里都是好光景');
    },
    '12-video-shadow': function (t) {
      if (SF.audio) SF.audio.gong();
      const types = ['willow', 'blessing', 'peony'];
      types.forEach(function (type, i) {
        setTimeout(function () {
          SF.fireworks.launchCenter(type, 1.0 + i * 0.05);
        }, i * 320);
      });
      toast('戏台影音 · 好戏开锣，金柳登场');
    },
    '13-calendar-lunar': function () {
      if (SF.audio) SF.audio.chime(700);
      toast('红历日程 · ' + todayLabel() + '　宜：点灯、放烟花、贴春联');
    },
    '14-clock-gong': function () {
      if (SF.audio) SF.audio.gong();
      toast('铜铃时钟 · ' + clockLabel() + '　岁岁常欢愉，年年皆胜意');
    },
    '15-downloads-persimmon': function (t) {
      spawnFloaties(t.rect, ['🍊', '✦', '✨'], 5);
      doSnapshot();
    },
    '16-luck-sheep-charm': function (t) {
      SF.fireworks.burstAt(clamp(t.cx, 70, t.W - 70), Math.max(100, t.cy - 30), 'blessing', 1.1);
      SF.fireworks.launchCenter('blessing', 1.15);
      spawnFloaties(t.rect, ['✨', '🐑', '福', '🧧', '✦'], 12);
      if (SF.audio) SF.audio.blessing();
      toast('羊年福坠 · 三阳开泰，万事顺遂 ✨');
    },
  };

  function handleIcon(id, node) {
    activateAudio();
    iconZ += 1;
    node.style.zIndex = String(iconZ);
    node.classList.remove('is-bouncing');
    void node.offsetWidth;
    node.classList.add('is-bouncing');
    setTimeout(function () { node.classList.remove('is-bouncing'); }, 650);
    const t = iconCenter(node);
    const fn = ACTIONS[id];
    if (fn) fn(t);
  }

  function buildIconArt(icon, sizeClass) {
    const wrap = el('span', 'icon-art ' + sizeClass);
    const fb = el('span', 'icon-fallback');
    fb.innerHTML = FALLBACK_SVGS[icon.fb];
    const img = document.createElement('img');
    img.alt = '';
    img.draggable = false;
    img.decoding = 'async';
    img.src = 'assets/icons/' + icon.id + '.png';
    img.addEventListener('error', function () {
      wrap.classList.add('show-fallback');
    });
    img.addEventListener('load', function () {
      wrap.classList.remove('show-fallback');
    });
    wrap.appendChild(fb);
    wrap.appendChild(img);
    return wrap;
  }

  function buildDesktopIcons() {
    const host = document.getElementById('desktop-icons');
    if (!host) return;
    const left = el('div', 'icon-group group-left');
    const right = el('div', 'icon-group group-right');
    ICONS.forEach(function (icon, idx) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'desk-icon';
      btn.dataset.icon = icon.id;
      btn.title = icon.name + ' · ' + icon.hint;
      btn.setAttribute('aria-label', icon.name + '：' + icon.hint);
      btn.appendChild(buildIconArt(icon, 'icon-art-desk'));
      btn.appendChild(el('span', 'icon-label', icon.label));
      btn.addEventListener('click', function (ev) { ev.stopPropagation(); handleIcon(icon.id, btn); });
      (idx < 8 ? left : right).appendChild(btn);
    });
    host.appendChild(left);
    host.appendChild(right);
  }

  function buildDock() {
    const dock = document.getElementById('dock-inner');
    if (!dock) return;
    ICONS.forEach(function (icon) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'dock-item';
      btn.dataset.icon = icon.id;
      btn.title = icon.name + ' — ' + icon.hint;
      btn.setAttribute('aria-label', icon.name + '：' + icon.hint);
      btn.appendChild(buildIconArt(icon, 'icon-art-dock'));
      btn.addEventListener('click', function (ev) { ev.stopPropagation(); handleIcon(icon.id, btn); });
      dock.appendChild(btn);
    });
  }

  /* ---------------------------------------------------------------------
     Lantern and couplet control sync
     --------------------------------------------------------------------- */
  function syncLanternUi() {
    if (!SF.lanterns) return;
    const st = SF.lanterns.getState();
    const windRange = document.getElementById('wind-range');
    if (windRange && document.activeElement !== windRange) windRange.value = String(Math.round(st.wind * 100));
    const wv = document.getElementById('wind-val');
    if (wv) wv.textContent = Math.round(st.wind * 100) + '%';
    document.querySelectorAll('.count-btn').forEach(function (b) {
      b.classList.toggle('is-active', Number(b.dataset.count) === st.count);
    });
    document.querySelectorAll('.style-chip').forEach(function (b) {
      const all = st.styles.length > 0 && st.styles.every(function (s) { return s === b.dataset.style; });
      b.classList.toggle('is-active', all);
    });
    const litCount = st.lit.filter(Boolean).length;
    const status = document.getElementById('lantern-status');
    if (status) {
      let tail = '';
      if (litCount === st.count) tail = ' · 满院暖光';
      else if (litCount === 0) tail = ' · 静候点灯';
      status.textContent = st.count + ' 盏灯笼 · ' + litCount + ' 盏亮着' + tail;
    }
  }

  const COUPLET_INPUTS = { lintel: 'inp-lintel', upper: 'inp-upper', lower: 'inp-lower', fu: 'inp-fu' };

  function syncCoupletUi(st) {
    if (!SF.couplets) return;
    const state = st || SF.couplets.getState();
    Object.keys(COUPLET_INPUTS).forEach(function (k) {
      const input = document.getElementById(COUPLET_INPUTS[k]);
      if (input && input.value !== state[k]) input.value = state[k];
    });
    document.querySelectorAll('#preset-grid .preset-btn').forEach(function (b) {
      b.classList.toggle('is-active', Number(b.dataset.preset) === state.preset);
    });
    document.querySelectorAll('.palette-chip').forEach(function (b) {
      b.classList.toggle('is-active', b.dataset.palette === state.palette);
    });
    document.querySelectorAll('.ink-chip').forEach(function (b) {
      b.classList.toggle('is-active', b.dataset.ink === state.ink);
    });
    const vis = document.getElementById('btn-visible');
    if (vis) vis.textContent = state.visible ? '隐藏春联' : '显示春联';
    const inv = document.getElementById('btn-invert');
    if (inv) inv.textContent = state.fuInverted ? '翻正福字' : '倒贴福字';
  }

  function buildPresetGrid() {
    const grid = document.getElementById('preset-grid');
    if (!grid || !SF.couplets) return;
    SF.couplets.PRESETS.forEach(function (p, i) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'preset-btn';
      b.dataset.preset = String(i);
      b.title = p.lintel + '｜' + p.upper + '｜' + p.lower;
      b.appendChild(el('span', 'preset-name', p.name));
      const shortUpper = Array.from(p.upper).slice(0, 4).join('') + '…';
      b.appendChild(el('span', 'preset-sub', p.lintel + ' · ' + shortUpper));
      b.addEventListener('click', function () {
        SF.couplets.setPreset(i);
        if (SF.audio) SF.audio.paperTap();
        toast('春联已换 · ' + p.name);
      });
      grid.appendChild(b);
    });
  }

  function bindCoupletInputs() {
    Object.keys(COUPLET_INPUTS).forEach(function (field) {
      const input = document.getElementById(COUPLET_INPUTS[field]);
      if (!input) return;
      let composing = false;
      const commit = function () {
        const v = input.value;
        if (field === 'fu' && !v.trim()) return;
        SF.couplets.updateText(field, v);
      };
      input.addEventListener('compositionstart', function () { composing = true; });
      input.addEventListener('compositionend', function () { composing = false; commit(); });
      input.addEventListener('input', function () {
        if (composing) return;
        commit();
      });
      input.addEventListener('blur', function () {
        const st = SF.couplets.getState();
        if (input.value !== st[field]) input.value = st[field];
      });
    });
  }

  /* ---------------------------------------------------------------------
     Drawer, pill and tabs
     --------------------------------------------------------------------- */
  function setTab(tab) {
    const valid = ['fireworks', 'lanterns', 'couplets', 'desktop'];
    if (valid.indexOf(tab) < 0) tab = 'fireworks';
    activeTab = tab;
    document.querySelectorAll('.drawer-tabs .tab').forEach(function (t) {
      const on = t.dataset.tab === tab;
      t.classList.toggle('is-active', on);
      t.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    document.querySelectorAll('.drawer-body .tab-panel').forEach(function (p) {
      p.classList.toggle('is-active', p.dataset.panel === tab);
    });
  }

  function openDrawer(tab) {
    if (tab) setTab(tab);
    const dr = document.getElementById('drawer');
    if (!dr) return;
    dr.classList.add('is-open');
    dr.setAttribute('aria-hidden', 'false');
    const pill = document.getElementById('drawer-pill');
    if (pill) {
      pill.classList.add('is-open');
      pill.setAttribute('aria-expanded', 'true');
      const lbl = pill.querySelector('.pill-label');
      if (lbl) lbl.textContent = '收起工坊';
    }
    drawerOpen = true;
  }

  function closeDrawer() {
    const dr = document.getElementById('drawer');
    if (!dr) return;
    dr.classList.remove('is-open');
    dr.setAttribute('aria-hidden', 'true');
    const pill = document.getElementById('drawer-pill');
    if (pill) {
      pill.classList.remove('is-open');
      pill.setAttribute('aria-expanded', 'false');
      const lbl = pill.querySelector('.pill-label');
      if (lbl) lbl.textContent = '春节工坊';
    }
    drawerOpen = false;
  }

  function toggleDrawer() {
    if (drawerOpen) closeDrawer();
    else openDrawer();
  }

  function updateShowBtn() {
    const b = document.getElementById('btn-show');
    if (!b) return;
    const active = !!(SF.fireworks && SF.fireworks.isFinaleActive && SF.fireworks.isFinaleActive());
    b.textContent = active ? '🧨 停止拜年秀' : '🎉 一键拜年秀';
    b.classList.toggle('is-playing', active);
  }

  function triggerShow() {
    if (!SF.fireworks) return;
    if (SF.fireworks.isFinaleActive()) {
      SF.fireworks.stopFinale();
      return;
    }
    autoBeforeFinale = !!autoShow;
    if (!SF.lanterns.areAllLit()) SF.lanterns.staggerLight();
    if (!SF.couplets.isVisible()) SF.couplets.setVisible(true);
    SF.couplets.snapAll();
    if (!soundPref) {
      soundPref = true;
      if (SF.audio) SF.audio.setEnabled(true);
      syncSoundUi();
    }
    closeDrawer();
    SF.fireworks.startFinale();
    updateShowBtn();
    toast('🎉 一键拜年秀 · 灯火通明，烟花上映');
    schedulePersist();
  }

  /* ---------------------------------------------------------------------
     Control bindings
     --------------------------------------------------------------------- */
  function bindControls() {
    // Quick buttons
    const btnShow = document.getElementById('btn-show');
    if (btnShow) btnShow.addEventListener('click', triggerShow);
    const btnSound = document.getElementById('btn-sound');
    if (btnSound) btnSound.addEventListener('click', toggleSound);
    const btnSnap = document.getElementById('btn-snapshot');
    if (btnSnap) btnSnap.addEventListener('click', doSnapshot);
    const btnSnap2 = document.getElementById('btn-snapshot-2');
    if (btnSnap2) btnSnap2.addEventListener('click', doSnapshot);

    // Pill + drawer
    const pill = document.getElementById('drawer-pill');
    if (pill) {
      pill.addEventListener('click', function (ev) {
        ev.stopPropagation();
        if (pill.classList.contains('is-open')) closeDrawer();
        else openDrawer();
      });
    }
    const closeBtn = document.getElementById('drawer-close');
    if (closeBtn) closeBtn.addEventListener('click', closeDrawer);
    document.querySelectorAll('.drawer-tabs .tab').forEach(function (t) {
      t.addEventListener('click', function () { setTab(t.dataset.tab); });
    });

    // Fireworks panel
    const swAuto = document.getElementById('sw-auto');
    if (swAuto) {
      swAuto.addEventListener('change', function () { onAutoToggleChange(swAuto.checked); });
    }
    document.querySelectorAll('.shell-chip').forEach(function (b) {
      b.addEventListener('click', function () {
        const type = b.dataset.shell;
        SF.fireworks.launchCenter(type, 1.05);
        toast('发射 · ' + (SF.fireworks.TYPE_NAMES[type] || type));
      });
    });
    const btnRandom = document.getElementById('btn-random-shell');
    if (btnRandom) {
      btnRandom.addEventListener('click', function () {
        SF.fireworks.launchRandom();
        toast('随机一发 · 抬头看夜空 ✨');
      });
    }

    // Lanterns panel
    const bindClick = function (id, fn) {
      const b = document.getElementById(id);
      if (b) b.addEventListener('click', fn);
    };
    bindClick('btn-light-all', function () {
      SF.lanterns.lightAll();
    });
    bindClick('btn-stagger', function () {
      SF.lanterns.staggerLight();
    });
    bindClick('btn-dim-all', function () {
      SF.lanterns.dimAll();
      toast('灯笼已全部熄灭 · 静候下一次点亮');
    });
    document.querySelectorAll('.style-chip').forEach(function (b) {
      b.addEventListener('click', function () {
        const style = b.dataset.style;
        SF.lanterns.setAllStyle(style);
        toast('灯笼款式 · 全部换为' + (SF.lanterns.STYLE_NAMES[style] || style));
      });
    });
    const windRange = document.getElementById('wind-range');
    if (windRange) {
      windRange.addEventListener('input', function () {
        SF.lanterns.setWind(Number(windRange.value) / 100);
      });
    }
    document.querySelectorAll('.count-btn').forEach(function (b) {
      b.addEventListener('click', function () {
        const n = Number(b.dataset.count);
        SF.lanterns.setCount(n);
        toast('灯笼数量 · ' + n + ' 盏');
      });
    });

    // Couplets panel
    bindClick('btn-snap', function () {
      SF.couplets.snapAll();
      toast('春联已一键归位');
    });
    bindClick('btn-visible', function () {
      SF.couplets.toggleVisible();
      syncCoupletUi();
    });
    bindClick('btn-invert', function () {
      SF.couplets.toggleFuInverted();
      syncCoupletUi();
      if (SF.audio) SF.audio.paperTap();
      toast(SF.couplets.isFuInverted() ? '福到（倒）了 · 福气临门' : '福字翻正 · 福气稳稳的');
    });
    document.querySelectorAll('.palette-chip').forEach(function (b) {
      b.addEventListener('click', function () {
        SF.couplets.setPalette(b.dataset.palette);
        syncCoupletUi();
        if (SF.audio) SF.audio.paperTap();
      });
    });
    document.querySelectorAll('.ink-chip').forEach(function (b) {
      b.addEventListener('click', function () {
        SF.couplets.setInk(b.dataset.ink);
        syncCoupletUi();
      });
    });
    bindClick('btn-reset', function () {
      if (SF.fireworks && SF.fireworks.isFinaleActive && SF.fireworks.isFinaleActive()) {
        SF.fireworks.stopFinale();
      }
      if (SF.lanterns && typeof SF.lanterns.resetDefaults === 'function') {
        SF.lanterns.resetDefaults();
      }
      SF.couplets.reset();
      try { window.localStorage.removeItem(STORE_KEY); } catch (err) {}
      currentBackdrop = 'eve-night';
      setBackdrop('eve-night', { silent: true });
      soundPref = false;
      if (SF.audio) SF.audio.setEnabled(false);
      autoShow = !OVERLAY && !reduced;
      if (SF.fireworks) SF.fireworks.setAutoShow(autoShow);
      syncSoundUi();
      syncAutoUi();
      syncLanternUi();
      syncCoupletUi();
      if (SF.audio) SF.audio.paperTap();
      toast('已重置为默认 · 春联、灯笼与桌面恢复初始状态');
    });
    bindCoupletInputs();

    // Backdrop buttons
    document.querySelectorAll('.bd-btn').forEach(function (b) {
      b.addEventListener('click', function () {
        setBackdrop(b.getAttribute('data-backdrop-btn'));
        if (SF.audio) SF.audio.chime(620);
      });
    });
  }

  /* =====================================================================
     Sky interaction — click / tap anywhere in the sky to shoot a firework
     straight toward that point; hold or drag briefly to spray a rapid volley.
     ===================================================================== */
  const SKY_UI_SELECTOR = 'button, a, input, textarea, select, label, .lantern, .couplet-piece, .desk-icon, #dock, #drawer, .drawer-pill, .toast';

  function isSkyUiTarget(target) {
    return !!(target && typeof target.closest === 'function' && target.closest(SKY_UI_SELECTOR));
  }

  function launchSkyShell(x, y, power) {
    if (!SF.fireworks || typeof SF.fireworks.launchAt !== 'function') return;
    const type = typeof SF.fireworks.pickType === 'function' ? SF.fireworks.pickType() : undefined;
    SF.fireworks.launchAt(x, y, type, power || 1);
  }

  function bindSkyInteractions() {
    window.addEventListener('pointerdown', function (ev) {
      if (ev.pointerType === 'mouse' && ev.button !== 0) return;
      if (isSkyUiTarget(ev.target)) return;
      if (skyPointer) return;
      if (ev.cancelable) ev.preventDefault();
      const now = performance.now();
      skyPointer = {
        id: ev.pointerId,
        startX: ev.clientX,
        startY: ev.clientY,
        lastX: ev.clientX,
        lastY: ev.clientY,
        moved: 0,
        startTime: now,
        lastSpray: now - 200,
        sprays: 0,
      };
      launchSkyShell(ev.clientX, ev.clientY, 1);
    }, { passive: false });

    window.addEventListener('pointermove', function (ev) {
      if (!skyPointer || ev.pointerId !== skyPointer.id) return;
      const now = performance.now();
      const dx = ev.clientX - skyPointer.lastX;
      const dy = ev.clientY - skyPointer.lastY;
      skyPointer.moved += Math.abs(dx) + Math.abs(dy);
      skyPointer.lastX = ev.clientX;
      skyPointer.lastY = ev.clientY;
      const held = now - skyPointer.startTime;
      const dragging = skyPointer.moved > 30;
      if ((dragging || held > 360) && now - skyPointer.lastSpray > 150 && skyPointer.sprays < 18) {
        skyPointer.lastSpray = now;
        skyPointer.sprays += 1;
        launchSkyShell(ev.clientX, ev.clientY, 0.94);
      }
    }, { passive: true });

    const endSky = function (ev) {
      if (skyPointer && ev.pointerId === skyPointer.id) skyPointer = null;
    };
    window.addEventListener('pointerup', endSky);
    window.addEventListener('pointercancel', endSky);
    window.addEventListener('blur', function () { skyPointer = null; });
  }

  /* =====================================================================
     Canvas Snapshot Export (procedural repaint — zero taint, 100% offline)
     ===================================================================== */
  function rr(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  function seeded(seed) {
    let s = seed >>> 0;
    return function () {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function drawRoofRowSnap(ctx, W, H, o) {
    const rnd = seeded(o.seed);
    ctx.save();
    ctx.fillStyle = o.fill;
    let x = -o.unit * 0.4;
    while (x < W + o.unit) {
      const bw = o.unit * (0.72 + rnd() * 0.5);
      const bh = o.unit * (0.36 + rnd() * 0.26);
      const top = H - o.lift - bh;
      ctx.fillStyle = o.fill;
      ctx.fillRect(x, top, bw, bh + o.lift + 6);
      const eaveOver = o.unit * 0.14;
      const ridgeY = top - o.unit * 0.12;
      ctx.beginPath();
      ctx.moveTo(x - eaveOver, top + o.unit * 0.045);
      ctx.quadraticCurveTo(x + bw * 0.16, top - o.unit * 0.03, x + bw * 0.24, ridgeY);
      ctx.lineTo(x + bw * 0.76, ridgeY);
      ctx.quadraticCurveTo(x + bw * 0.84, top - o.unit * 0.03, x + bw + eaveOver, top + o.unit * 0.045);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(x + bw * 0.2, ridgeY - o.unit * 0.04, bw * 0.6, o.unit * 0.05);
      const count = 1 + Math.floor(rnd() * 3);
      for (let i = 0; i < count; i++) {
        const wx = x + bw * (0.16 + rnd() * 0.62);
        const wy = top + bh * (0.26 + rnd() * 0.3);
        const ww = o.unit * 0.078;
        const wh = ww * 1.25;
        const a = o.winAlpha * (0.55 + rnd() * 0.45);
        const wg = ctx.createRadialGradient(wx + ww / 2, wy + wh / 2, 0, wx + ww / 2, wy + wh / 2, ww * 3.4);
        wg.addColorStop(0, 'rgba(255, 196, 120, ' + (a * 0.62).toFixed(3) + ')');
        wg.addColorStop(1, 'rgba(255, 196, 120, 0)');
        ctx.fillStyle = wg;
        ctx.fillRect(wx - ww * 3.4, wy - ww * 3.4, ww * 7.8, ww * 7.8);
        ctx.fillStyle = 'rgba(255, 206, 138, ' + a.toFixed(3) + ')';
        ctx.fillRect(wx, wy, ww, wh);
        ctx.fillStyle = o.fill;
      }
      x += bw * (0.94 + rnd() * 0.14);
    }
    ctx.restore();
  }

  function drawEveSnap(ctx, W, H) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#1E171D');
    g.addColorStop(0.55, '#16121A');
    g.addColorStop(1, '#0E0C12');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    const rnd = seeded(20270101);
    for (let i = 0; i < 110; i++) {
      const x = rnd() * W;
      const y = rnd() * H * 0.6;
      const r = 0.4 + rnd() * 1.3;
      ctx.fillStyle = 'rgba(244, 223, 170, ' + (0.12 + rnd() * 0.45).toFixed(3) + ')';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    const hg = ctx.createRadialGradient(W * 0.5, H * 0.8, 0, W * 0.5, H * 0.8, Math.max(W, H) * 0.62);
    hg.addColorStop(0, 'rgba(138, 72, 48, 0.42)');
    hg.addColorStop(0.4, 'rgba(58, 31, 29, 0.58)');
    hg.addColorStop(1, 'rgba(14, 12, 18, 0)');
    ctx.fillStyle = hg;
    ctx.fillRect(0, 0, W, H);
    // faint moon glow
    const mx = W * 0.79;
    const my = H * 0.19;
    const mr = Math.min(W, H) * 0.032;
    const mg = ctx.createRadialGradient(mx, my, 0, mx, my, mr * 7);
    mg.addColorStop(0, 'rgba(244, 223, 170, 0.2)');
    mg.addColorStop(0.35, 'rgba(244, 223, 170, 0.08)');
    mg.addColorStop(1, 'rgba(244, 223, 170, 0)');
    ctx.fillStyle = mg;
    ctx.fillRect(mx - mr * 7, my - mr * 7, mr * 14, mr * 14);
    ctx.fillStyle = 'rgba(248, 232, 198, 0.85)';
    ctx.beginPath();
    ctx.arc(mx, my, mr, 0, Math.PI * 2);
    ctx.fill();
    drawRoofRowSnap(ctx, W, H, { seed: 77, unit: 118, lift: H * 0.105, fill: '#1C151C', winAlpha: 0.55 });
    drawRoofRowSnap(ctx, W, H, { seed: 31, unit: 168, lift: H * 0.025, fill: '#0F0C13', winAlpha: 0.85 });
  }

  function drawWarmWindowSnap(ctx, W, H) {
    const g = ctx.createRadialGradient(W * 0.72, H * 0.24, 0, W * 0.72, H * 0.24, Math.max(W, H) * 0.9);
    g.addColorStop(0, '#FBEBD0');
    g.addColorStop(0.38, '#F3D7AE');
    g.addColorStop(0.72, '#DDB383');
    g.addColorStop(1, '#B1835A');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    const rnd = seeded(4242);
    for (let i = 0; i < 26; i++) {
      const x = rnd() * W;
      const y = rnd() * H;
      const r = 18 + rnd() * 70;
      const bg = ctx.createRadialGradient(x, y, 0, x, y, r);
      bg.addColorStop(0, 'rgba(255, 240, 210, ' + (0.05 + rnd() * 0.08).toFixed(3) + ')');
      bg.addColorStop(1, 'rgba(255, 240, 210, 0)');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.save();
    ctx.globalAlpha = 0.12;
    ctx.fillStyle = '#FFF2D6';
    ctx.beginPath();
    ctx.moveTo(W * 0.72, H * 0.1);
    ctx.lineTo(W * 0.95, H * 0.3);
    ctx.lineTo(W * 0.35, H);
    ctx.lineTo(W * 0.08, H);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    const border = Math.max(16, H * 0.038);
    const mull = Math.max(10, H * 0.022);
    const drawBar = function (x, y, w, h) {
      const bg = ctx.createLinearGradient(x, y, x + w, y + h);
      bg.addColorStop(0, '#6B4630');
      bg.addColorStop(0.5, '#5E3C28');
      bg.addColorStop(1, '#432A1B');
      ctx.fillStyle = bg;
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = 'rgba(255, 220, 170, 0.22)';
      ctx.fillRect(x, y, w, 2);
    };
    drawBar(W * 0.36 - mull / 2, border, mull, H - border * 2);
    drawBar(W * 0.64 - mull / 2, border, mull, H - border * 2);
    drawBar(border, H * 0.34 - mull / 2, W - border * 2, mull);
    drawBar(border, H * 0.66 - mull / 2, W - border * 2, mull);
    drawBar(0, 0, W, border);
    drawBar(0, H - border, W, border);
    drawBar(0, 0, border, H);
    drawBar(W - border, 0, border, H);
    ctx.strokeStyle = 'rgba(40, 24, 14, 0.32)';
    ctx.lineWidth = 4;
    ctx.strokeRect(border - 2, border - 2, W - border * 2 + 4, H - border * 2 + 4);
  }

  function drawRicePaperSnap(ctx, W, H) {
    ctx.fillStyle = '#F6EFE2';
    ctx.fillRect(0, 0, W, H);
    const vg = ctx.createRadialGradient(W * 0.5, H * 0.42, 0, W * 0.5, H * 0.5, Math.max(W, H) * 0.75);
    vg.addColorStop(0, 'rgba(255, 252, 244, 0.85)');
    vg.addColorStop(0.62, 'rgba(250, 245, 234, 0.25)');
    vg.addColorStop(1, 'rgba(206, 186, 148, 0.32)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, W, H);
    const rnd = seeded(9090);
    ctx.strokeStyle = 'rgba(120, 96, 60, 0.055)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 120; i++) {
      const x = rnd() * W;
      const y = rnd() * H;
      const len = 20 + rnd() * 70;
      const a = rnd() * Math.PI;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + Math.cos(a) * len * 0.5 + 6, y + Math.sin(a) * len * 0.5 - 4, x + Math.cos(a) * len, y + Math.sin(a) * len);
      ctx.stroke();
    }
    const inkBlob = function (cx, cy, r, alpha) {
      const bg = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      bg.addColorStop(0, 'rgba(36, 29, 27, ' + alpha + ')');
      bg.addColorStop(1, 'rgba(36, 29, 27, 0)');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    };
    inkBlob(W * 0.08, H * 0.94, W * 0.24, 0.07);
    inkBlob(W * 0.2, H * 0.99, W * 0.2, 0.06);
    inkBlob(W * 0.92, H * 0.9, W * 0.22, 0.06);
    ctx.strokeStyle = 'rgba(212, 168, 83, 0.55)';
    ctx.lineWidth = 2;
    ctx.strokeRect(24, 24, W - 48, H - 48);
    ctx.strokeStyle = 'rgba(212, 168, 83, 0.28)';
    ctx.lineWidth = 1;
    ctx.strokeRect(32, 32, W - 64, H - 64);
  }

  function drawBackdropSnap(ctx, W, H, kind) {
    if (kind === 'warm-window') drawWarmWindowSnap(ctx, W, H);
    else if (kind === 'rice-paper') drawRicePaperSnap(ctx, W, H);
    else drawEveSnap(ctx, W, H);
  }

  /* ---- Snapshot lanterns (drawn in the same 120 x 232 local space as SVG) ---- */
  function drawTasselSnap(ctx, atY, deg, lit) {
    ctx.save();
    ctx.translate(60, atY);
    ctx.rotate((deg * Math.PI) / 180);
    ctx.fillStyle = '#D4A853';
    rr(ctx, -4, 0, 8, 8, 2);
    ctx.fill();
    ctx.strokeStyle = lit ? '#C94B36' : '#8A6B5C';
    ctx.lineWidth = 1.8;
    ctx.lineCap = 'round';
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 1.4, 8);
      ctx.quadraticCurveTo(i * 2.4, 22, i * 2.6, 34);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(244, 223, 170, 0.75)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-4.5, 9);
    ctx.lineTo(4.5, 9);
    ctx.stroke();
    ctx.restore();
  }

  function drawPalaceSnap(ctx, lit) {
    // top eave
    ctx.fillStyle = '#C99B4D';
    ctx.beginPath();
    ctx.moveTo(16, 57);
    ctx.quadraticCurveTo(60, 24, 104, 57);
    ctx.lineTo(100, 64);
    ctx.quadraticCurveTo(60, 36, 20, 64);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#F4DFAA';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = '#D4A853';
    ctx.beginPath();
    ctx.arc(60, 30, 4, 0, Math.PI * 2);
    ctx.fill();
    // frame
    ctx.beginPath();
    ctx.moveTo(38, 60);
    ctx.lineTo(82, 60);
    ctx.lineTo(92, 104);
    ctx.lineTo(80, 154);
    ctx.lineTo(40, 154);
    ctx.lineTo(28, 104);
    ctx.closePath();
    ctx.fillStyle = '#4A2F21';
    ctx.fill();
    ctx.strokeStyle = '#D4A853';
    ctx.lineWidth = 2;
    ctx.stroke();
    // side silk panels
    ctx.fillStyle = lit ? '#A83228' : '#6E4A42';
    ctx.beginPath();
    ctx.moveTo(35, 66);
    ctx.lineTo(46, 66);
    ctx.lineTo(45, 147);
    ctx.lineTo(36, 145);
    ctx.lineTo(31, 104);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(85, 66);
    ctx.lineTo(74, 66);
    ctx.lineTo(75, 147);
    ctx.lineTo(84, 145);
    ctx.lineTo(89, 104);
    ctx.closePath();
    ctx.fill();
    // center panel
    ctx.fillStyle = lit ? '#F1E4C8' : '#A99C85';
    ctx.beginPath();
    ctx.moveTo(49, 65);
    ctx.lineTo(71, 65);
    ctx.lineTo(72, 150);
    ctx.lineTo(48, 150);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(212, 168, 83, 0.8)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    // medallion
    ctx.fillStyle = lit ? '#B83B2E' : '#7D4138';
    ctx.beginPath();
    ctx.arc(60, 100, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#F4DFAA';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#F4DFAA';
    ctx.font = '700 11px "Kaiti SC","STKaiti","Songti SC",serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('福', 60, 100.5);
    // lower eave + pendant knob
    ctx.fillStyle = '#C99B4D';
    ctx.beginPath();
    ctx.moveTo(32, 152);
    ctx.lineTo(88, 152);
    ctx.lineTo(84, 160);
    ctx.lineTo(36, 160);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#F4DFAA';
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.fillStyle = '#D4A853';
    ctx.beginPath();
    ctx.arc(60, 163, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawRoundSnap(ctx, lit) {
    // caps
    ctx.fillStyle = '#D4A853';
    rr(ctx, 43, 45, 34, 9, 3);
    ctx.fill();
    rr(ctx, 43, 136, 34, 9, 3);
    ctx.fill();
    // body
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(60, 95, 40, 46, 0, 0, Math.PI * 2);
    ctx.clip();
    const g = ctx.createLinearGradient(0, 49, 0, 141);
    if (lit) {
      g.addColorStop(0, '#D25A40');
      g.addColorStop(0.45, '#B8382C');
      g.addColorStop(1, '#7B1F1A');
    } else {
      g.addColorStop(0, '#8C4B42');
      g.addColorStop(1, '#5E2C28');
    }
    ctx.fillStyle = g;
    ctx.fillRect(18, 47, 84, 96);
    // ribs
    ctx.strokeStyle = 'rgba(244, 223, 170, 0.38)';
    ctx.lineWidth = 1.2;
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath();
      ctx.ellipse(60, 95, Math.abs(i) * 10 + 2, 46, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    // gold bands
    ctx.fillStyle = 'rgba(230, 197, 122, 0.55)';
    ctx.fillRect(18, 74, 84, 6);
    ctx.fillRect(18, 113, 84, 6);
    ctx.restore();
    ctx.strokeStyle = 'rgba(244, 223, 170, 0.7)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(60, 95, 40, 46, 0, 0, Math.PI * 2);
    ctx.stroke();
    // medallion
    ctx.fillStyle = '#9E2B22';
    ctx.beginPath();
    ctx.arc(60, 95, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#F4DFAA';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = '#F4DFAA';
    ctx.font = '700 11px "Kaiti SC","STKaiti","Songti SC",serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('福', 60, 95.5);
  }

  function drawPersimmonSnap(ctx, lit) {
    // body
    ctx.beginPath();
    ctx.moveTo(60, 46);
    ctx.bezierCurveTo(22, 46, 14, 78, 14, 104);
    ctx.bezierCurveTo(14, 138, 34, 156, 60, 156);
    ctx.bezierCurveTo(86, 156, 106, 138, 106, 104);
    ctx.bezierCurveTo(106, 78, 98, 46, 60, 46);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, 46, 0, 156);
    if (lit) {
      g.addColorStop(0, '#EE8E4A');
      g.addColorStop(0.5, '#D96A32');
      g.addColorStop(1, '#B45022');
    } else {
      g.addColorStop(0, '#BE7C54');
      g.addColorStop(1, '#855638');
    }
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = 'rgba(244, 223, 170, 0.55)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    // ribs
    ctx.strokeStyle = 'rgba(244, 223, 170, 0.32)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(60, 50);
    ctx.bezierCurveTo(42, 74, 40, 128, 48, 154);
    ctx.moveTo(60, 50);
    ctx.bezierCurveTo(78, 74, 80, 128, 72, 154);
    ctx.moveTo(60, 50);
    ctx.bezierCurveTo(28, 70, 24, 118, 34, 148);
    ctx.moveTo(60, 50);
    ctx.bezierCurveTo(92, 70, 96, 118, 86, 148);
    ctx.stroke();
    // calyx leaves
    ctx.fillStyle = '#4F7B6C';
    ctx.strokeStyle = '#33594C';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 4; i++) {
      ctx.save();
      ctx.translate(60, 48);
      ctx.rotate((i * Math.PI) / 2);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(-20, -12, -32, 0);
      ctx.quadraticCurveTo(-16, 12, 0, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = '#3B6355';
    ctx.beginPath();
    ctx.arc(60, 47, 6.5, 0, Math.PI * 2);
    ctx.fill();
    // stem
    ctx.fillStyle = '#4A3424';
    rr(ctx, 57, 29, 6, 19, 2.5);
    ctx.fill();
    // gold knob
    ctx.fillStyle = '#D4A853';
    ctx.beginPath();
    ctx.arc(60, 26, 4.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#F4DFAA';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  function drawCarouselSnap(ctx, lit, idx) {
    // roof
    ctx.fillStyle = '#C99B4D';
    ctx.beginPath();
    ctx.moveTo(18, 57);
    ctx.quadraticCurveTo(60, 24, 102, 57);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#F4DFAA';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = '#D4A853';
    ctx.beginPath();
    ctx.arc(60, 31, 4, 0, Math.PI * 2);
    ctx.fill();
    // caps / frame
    ctx.fillStyle = '#3A241B';
    rr(ctx, 24, 53, 72, 8, 3);
    ctx.fill();
    rr(ctx, 24, 139, 72, 8, 3);
    ctx.fill();
    ctx.fillRect(26, 60, 3, 80);
    ctx.fillRect(91, 60, 3, 80);
    // amber drum
    ctx.save();
    rr(ctx, 29, 59, 62, 83, 5);
    ctx.clip();
    const g = ctx.createLinearGradient(29, 0, 91, 0);
    if (lit) {
      g.addColorStop(0, '#B97432');
      g.addColorStop(0.28, '#F4DFAA');
      g.addColorStop(0.55, '#E6B96C');
      g.addColorStop(1, '#A9642A');
    } else {
      g.addColorStop(0, '#8C7A60');
      g.addColorStop(0.5, '#B7A487');
      g.addColorStop(1, '#7D6C56');
    }
    ctx.fillStyle = g;
    ctx.fillRect(29, 59, 62, 83);
    // shadow band with gently moving silhouettes
    ctx.fillStyle = 'rgba(54, 30, 18, 0.62)';
    ctx.fillRect(29, 86, 62, 28);
    ctx.fillStyle = 'rgba(30, 16, 10, 0.78)';
    const travel = ((idx * 23) % 44 + 44) % 44;
    for (let i = -1; i < 2; i++) {
      const base = 29 + i * 44 + travel;
      // tiny pagoda
      ctx.beginPath();
      ctx.moveTo(base + 6, 101);
      ctx.lineTo(base + 12, 92);
      ctx.lineTo(base + 18, 101);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(base + 9, 101, 6, 10);
      ctx.beginPath();
      ctx.moveTo(base + 3, 99);
      ctx.lineTo(base + 12, 89);
      ctx.lineTo(base + 21, 99);
      ctx.closePath();
      ctx.fill();
      // running silhouette
      ctx.beginPath();
      ctx.ellipse(base + 33, 103, 7, 4, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(base + 27, 99, 4, 2.6, 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(base + 30, 105, 1.6, 7);
      ctx.fillRect(base + 35, 105, 1.6, 7);
    }
    // gold bands
    ctx.fillStyle = 'rgba(230, 197, 122, 0.85)';
    ctx.fillRect(29, 59, 62, 5);
    ctx.fillRect(29, 137, 62, 5);
    ctx.restore();
    // outer drum outline
    ctx.strokeStyle = 'rgba(244, 223, 170, 0.7)';
    ctx.lineWidth = 1.4;
    rr(ctx, 29, 59, 62, 83, 5);
    ctx.stroke();
    // bottom knob
    ctx.fillStyle = '#D4A853';
    ctx.beginPath();
    ctx.arc(60, 152, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawCordSnap(ctx, W) {
    const anchors = SF.lanterns && SF.lanterns.getAnchors ? SF.lanterns.getAnchors() : [];
    if (!anchors || !anchors.length) return;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(15, 10, 8, 0.45)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-20, 7);
    ctx.quadraticCurveTo(W / 2, 69, W + 20, 7);
    ctx.stroke();
    ctx.strokeStyle = '#C9A055';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(-20, 4);
    ctx.quadraticCurveTo(W / 2, 66, W + 20, 4);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(244, 223, 170, 0.65)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-20, 2.5);
    ctx.quadraticCurveTo(W / 2, 64.5, W + 20, 2.5);
    ctx.stroke();
    ctx.restore();
  }

  function drawLanternPose(ctx, pose, W) {
    const lanternW = clamp(W * 0.072, 64, 96);
    const s = lanternW / 120;
    const x = (pose.xPct / 100) * W;
    const t = (x + 20) / (W + 40);
    const y = 4 + 124 * t * (1 - t);
    const deg = clamp(pose.tassel * 38, -60, 60);
    const lit = !!pose.lit;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(pose.theta);
    ctx.scale(s, s);
    // halo
    const halo = ctx.createRadialGradient(60, 100, 4, 60, 100, 150);
    if (lit) {
      halo.addColorStop(0, 'rgba(255, 190, 108, 0.42)');
      halo.addColorStop(0.42, 'rgba(255, 190, 108, 0.16)');
      halo.addColorStop(1, 'rgba(255, 190, 108, 0)');
    } else {
      halo.addColorStop(0, 'rgba(160, 140, 120, 0.1)');
      halo.addColorStop(1, 'rgba(160, 140, 120, 0)');
    }
    ctx.fillStyle = halo;
    ctx.fillRect(-100, -60, 320, 360);
    // cord + ring
    ctx.strokeStyle = 'rgba(230, 197, 122, 0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(60, 0);
    ctx.lineTo(60, 34);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(60, 38, 4.5, 0, Math.PI * 2);
    ctx.strokeStyle = '#D4A853';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.save();
    ctx.globalAlpha = lit ? 1 : 0.74;
    if (pose.style === 'palace') drawPalaceSnap(ctx, lit);
    else if (pose.style === 'round') drawRoundSnap(ctx, lit);
    else if (pose.style === 'persimmon') drawPersimmonSnap(ctx, lit);
    else drawCarouselSnap(ctx, lit, pose.idx);
    ctx.restore();
    drawTasselSnap(ctx, 160, deg, lit);
    ctx.restore();
  }

  /* ---- Snapshot couplets ---- */
  function snapPalette(id, inkId) {
    let p;
    if (id === 'crimson') {
      p = { paper: '#8E231C', hi: '#A93227', lo: '#5E1410', rule: 'rgba(244, 223, 170, 0.62)', ink: '#F4DFAA', fleck: 'rgba(244, 223, 170, 0.3)' };
    } else if (id === 'cream') {
      p = { paper: '#FAF5EA', hi: '#FFFBF2', lo: '#E7DAC2', rule: 'rgba(182, 140, 74, 0.75)', ink: '#241D1B', fleck: 'rgba(201, 154, 75, 0.22)' };
    } else {
      p = { paper: '#B83B2E', hi: '#C94B36', lo: '#8E2A21', rule: 'rgba(244, 223, 170, 0.68)', ink: '#F4DFAA', fleck: 'rgba(244, 223, 170, 0.28)' };
    }
    if (inkId === 'ink') {
      p.ink = '#241D1B';
      if (id !== 'cream') p.rule = 'rgba(36, 29, 27, 0.5)';
    } else if (id === 'cream') {
      p.ink = '#A97C32';
    }
    return p;
  }

  function snapFlecks(ctx, w, h, color) {
    const rnd = seeded(Math.round(w * 13 + h * 7));
    ctx.save();
    ctx.fillStyle = color;
    for (let i = 0; i < 18; i++) {
      const x = (rnd() - 0.5) * w * 0.86;
      const y = (rnd() - 0.5) * h * 0.86;
      const r = 0.6 + rnd() * 1.6;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function snapTextH(ctx, text, cx, cy, fs, gap, ink) {
    const chars = Array.from(String(text || ''));
    if (!chars.length) return;
    const spacing = fs * gap;
    const total = chars.length * fs + (chars.length - 1) * spacing;
    ctx.font = '700 ' + fs + 'px "Kaiti SC","STKaiti","Songti SC","STSong","PingFang SC",serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = ink;
    let x = cx - total / 2 + fs / 2;
    for (let i = 0; i < chars.length; i++) {
      ctx.fillText(chars[i], x, cy + fs * 0.03);
      x += fs + spacing;
    }
  }

  function snapTextV(ctx, text, cx, cy, fs, gap, ink) {
    const chars = Array.from(String(text || ''));
    if (!chars.length) return;
    const spacing = fs * gap;
    const total = chars.length * fs + (chars.length - 1) * spacing;
    ctx.font = '700 ' + fs + 'px "Kaiti SC","STKaiti","Songti SC","STSong","PingFang SC",serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = ink;
    let y = cy - total / 2 + fs / 2;
    for (let i = 0; i < chars.length; i++) {
      ctx.fillText(chars[i], cx, y + fs * 0.03);
      y += fs + spacing;
    }
  }

  function drawLintelSnap(ctx, text, cx, cy, w, h, pal) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 7;
    ctx.fillStyle = pal.paper;
    rr(ctx, -w / 2, -h / 2, w, h, 5);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    const g = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
    g.addColorStop(0, 'rgba(255, 255, 255, 0.08)');
    g.addColorStop(0.5, 'rgba(0, 0, 0, 0)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0.16)');
    ctx.fillStyle = g;
    rr(ctx, -w / 2, -h / 2, w, h, 5);
    ctx.fill();
    snapFlecks(ctx, w, h, pal.fleck);
    ctx.strokeStyle = pal.rule;
    ctx.lineWidth = Math.max(1.4, h * 0.02);
    rr(ctx, -w / 2 + 7, -h / 2 + 7, w - 14, h - 14, 3);
    ctx.stroke();
    const inset = Math.min(w, h) * 0.135;
    ctx.fillStyle = pal.rule;
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (p) {
      ctx.beginPath();
      ctx.arc(p[0] * (w / 2 - inset), p[1] * (h / 2 - inset), Math.max(1.6, h * 0.024), 0, Math.PI * 2);
      ctx.fill();
    });
    const fs = Math.min(h * 0.46, (w * 0.8) / Math.max(1, Array.from(String(text || '')).length));
    snapTextH(ctx, text, 0, 0, fs, 0.16, pal.ink);
    ctx.restore();
  }

  function drawScrollSnap(ctx, text, cx, cy, w, h, pal) {
    ctx.save();
    ctx.translate(cx, cy);
    // paper
    ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 6;
    ctx.fillStyle = pal.paper;
    rr(ctx, -w / 2, -h / 2, w, h, 4);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    const g = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
    g.addColorStop(0, 'rgba(0, 0, 0, 0.16)');
    g.addColorStop(0.2, 'rgba(255, 255, 255, 0.07)');
    g.addColorStop(0.5, 'rgba(0, 0, 0, 0)');
    g.addColorStop(0.85, 'rgba(0, 0, 0, 0.06)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0.2)');
    ctx.fillStyle = g;
    rr(ctx, -w / 2, -h / 2, w, h, 4);
    ctx.fill();
    snapFlecks(ctx, w, h, pal.fleck);
    ctx.strokeStyle = pal.rule;
    ctx.lineWidth = Math.max(1.2, w * 0.022);
    rr(ctx, -w / 2 + 5, -h / 2 + 5, w - 10, h - 10, 2);
    ctx.stroke();
    // hanging rods
    const rodW = w * 1.14;
    const rodH = Math.max(9, h * 0.022);
    const rodGrad = ctx.createLinearGradient(0, -rodH, 0, rodH);
    rodGrad.addColorStop(0, '#F4DFAA');
    rodGrad.addColorStop(0.5, '#D4A853');
    rodGrad.addColorStop(1, '#8E6A2E');
    const drawRod = function (y) {
      ctx.fillStyle = rodGrad;
      rr(ctx, -rodW / 2, y - rodH / 2, rodW, rodH, rodH / 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(60, 40, 20, 0.4)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = '#E6C57A';
      ctx.beginPath();
      ctx.arc(-rodW / 2, y, rodH * 0.68, 0, Math.PI * 2);
      ctx.arc(rodW / 2, y, rodH * 0.68, 0, Math.PI * 2);
      ctx.fill();
    };
    drawRod(-h / 2);
    drawRod(h / 2);
    // vertical calligraphy fitted to scroll
    const chars = Array.from(String(text || ''));
    const availH = h * 0.84;
    const fs = clamp(Math.min(w * 0.6, availH / Math.max(1, chars.length * 1.16), 42), 16, 42);
    snapTextV(ctx, text, 0, 0, fs, 0.16, pal.ink);
    ctx.restore();
  }

  function drawFuSnap(ctx, text, cx, cy, size, pal, inverted) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.save();
    ctx.rotate(Math.PI / 4);
    const d = size * 0.7;
    ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 6;
    ctx.fillStyle = pal.paper;
    rr(ctx, -d / 2, -d / 2, d, d, 4);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    const g = ctx.createLinearGradient(-d / 2, -d / 2, d / 2, d / 2);
    g.addColorStop(0, 'rgba(255, 255, 255, 0.08)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0.18)');
    ctx.fillStyle = g;
    rr(ctx, -d / 2, -d / 2, d, d, 4);
    ctx.fill();
    ctx.strokeStyle = pal.rule;
    ctx.lineWidth = Math.max(1.5, size * 0.015);
    rr(ctx, -d / 2 + 6, -d / 2 + 6, d - 12, d - 12, 2);
    ctx.stroke();
    ctx.restore();
    ctx.save();
    if (inverted) ctx.rotate(Math.PI);
    const fs = size * 0.4;
    ctx.font = '700 ' + fs + 'px "Kaiti SC","STKaiti","Songti SC","STSong","PingFang SC",serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = pal.ink;
    ctx.fillText(text, 0, fs * 0.04);
    ctx.restore();
    ctx.restore();
  }

  function drawFlowerSnap(ctx, cx, cy, size, variant) {
    ctx.save();
    ctx.translate(cx, cy);
    const r = size / 2;
    for (let i = 0; i < 8; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 4);
      ctx.fillStyle = '#B83B2E';
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.66, r * 0.15, r * 0.3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    for (let i = 0; i < 8; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 4 + Math.PI / 8);
      ctx.fillStyle = '#D96A32';
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.47, r * 0.11, r * 0.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.strokeStyle = 'rgba(184, 59, 46, 0.7)';
    ctx.lineWidth = Math.max(1, r * 0.04);
    ctx.setLineDash([r * 0.08, r * 0.09]);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#FAF5EA';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#9E2B22';
    ctx.lineWidth = Math.max(1.2, r * 0.045);
    ctx.stroke();
    ctx.fillStyle = '#9E2B22';
    ctx.font = '700 ' + r * 0.34 + 'px "Kaiti SC","STKaiti","Songti SC",serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(variant === 'L' ? '春' : '福', 0, r * 0.03);
    ctx.restore();
  }

  function drawCoupletsSnap(ctx, W, H, state) {
    if (!state || !state.visible) return;
    const pal = snapPalette(state.palette, state.ink);
    const pieces = state.pieces || {};
    const pos = function (key, fallbackX, fallbackY) {
      const p = pieces[key];
      return {
        x: ((p && typeof p.x === 'number' ? p.x : fallbackX) / 100) * W,
        y: ((p && typeof p.y === 'number' ? p.y : fallbackY) / 100) * H,
      };
    };
    const lintelW = clamp(W * 0.28, 280, 430);
    const lintelH = clamp(H * 0.105, 72, 106);
    const scrollW = clamp(W * 0.054, 58, 84);
    const scrollH = clamp(H * 0.55, 290, 495);
    const fuSize = clamp(W * 0.112, 104, 162);
    const flowerSize = clamp(W * 0.082, 78, 120);

    const pL = pos('flowerL', 27.5, 26.5);
    drawFlowerSnap(ctx, pL.x, pL.y, flowerSize, 'L');
    const pR = pos('flowerR', 72.5, 26.5);
    drawFlowerSnap(ctx, pR.x, pR.y, flowerSize, 'R');
    const pU = pos('upper', 37.4, 44.5);
    drawScrollSnap(ctx, state.upper, pU.x, pU.y, scrollW, scrollH, pal);
    const pD = pos('lower', 62.6, 44.5);
    drawScrollSnap(ctx, state.lower, pD.x, pD.y, scrollW, scrollH, pal);
    const pLi = pos('lintel', 50, 10.8);
    drawLintelSnap(ctx, state.lintel, pLi.x, pLi.y, lintelW, lintelH, pal);
    const pF = pos('fu', 50, 36.5);
    drawFuSnap(ctx, state.fu, pF.x, pF.y, fuSize, pal, !!state.fuInverted);
  }

  function drawFinishingSnap(ctx, W, H, kind) {
    const vg = ctx.createRadialGradient(W / 2, H * 0.48, Math.min(W, H) * 0.3, W / 2, H * 0.5, Math.max(W, H) * 0.72);
    vg.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vg.addColorStop(1, kind === 'rice-paper' ? 'rgba(120, 90, 50, 0.1)' : 'rgba(0, 0, 0, 0.24)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.font = '500 13px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.fillStyle = kind === 'rice-paper' ? 'rgba(90, 66, 40, 0.55)' : 'rgba(244, 223, 170, 0.55)';
    ctx.fillText('春宵暖灯 · Hearth Lantern · CNY Cozy Suite', W - 28, H - 20);
    ctx.restore();
  }

  function downloadSnapshotBlob(blob, canvas) {
    let url = null;
    if (blob) {
      try { url = URL.createObjectURL(blob); } catch (err) { url = null; }
    }
    if (!url) {
      try { url = canvas.toDataURL('image/png'); } catch (err) { url = null; }
    }
    if (!url) {
      toast('截图生成失败，请稍后重试');
      return;
    }
    const d = new Date();
    const pad = function (n) { return String(n).padStart(2, '0'); };
    const name = 'hearth-lantern-cny-' + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + '-' + pad(d.getHours()) + pad(d.getMinutes()) + pad(d.getSeconds()) + '.png';
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      if (a.parentNode) a.parentNode.removeChild(a);
      if (blob) URL.revokeObjectURL(url);
    }, 1500);
    if (SF.audio) SF.audio.chime(880);
    toast('已保存高清截图 📸 ' + name);
  }

  function captureSnapshot() {
    try {
      const W = Math.max(320, Math.round(window.innerWidth));
      const H = Math.max(320, Math.round(window.innerHeight));
      const scale = 2;
      const canvas = document.createElement('canvas');
      canvas.width = W * scale;
      canvas.height = H * scale;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        toast('截图生成失败：无法创建画布');
        return;
      }
      ctx.scale(scale, scale);
      const kind = OVERLAY ? 'eve-night' : currentBackdrop;
      drawBackdropSnap(ctx, W, H, kind);
      try {
        const fx = SF.fireworks && SF.fireworks.getCanvas ? SF.fireworks.getCanvas() : null;
        if (fx && fx.width > 1 && fx.height > 1) ctx.drawImage(fx, 0, 0, W, H);
      } catch (err) { /* ignore fx compositing issues */ }
      drawCordSnap(ctx, W);
      try {
        const poses = SF.lanterns && SF.lanterns.getPoses ? SF.lanterns.getPoses() : [];
        poses.forEach(function (p) { drawLanternPose(ctx, p, W); });
      } catch (err) { /* ignore lantern draw issues */ }
      try {
        const st = SF.couplets && SF.couplets.getState ? SF.couplets.getState() : null;
        drawCoupletsSnap(ctx, W, H, st);
      } catch (err) { /* ignore couplet draw issues */ }
      drawFinishingSnap(ctx, W, H, kind);
      if (canvas.toBlob) {
        canvas.toBlob(function (blob) { downloadSnapshotBlob(blob, canvas); }, 'image/png');
      } else {
        downloadSnapshotBlob(null, canvas);
      }
    } catch (err) {
      toast('截图生成失败，请稍后重试');
    }
  }

  /* =====================================================================
     Boot
     ===================================================================== */
  function boot() {
    const body = document.body;
    if (OVERLAY) {
      document.documentElement.classList.add('mode-overlay');
      body.classList.add('mode-overlay');
    }

    const saved = loadSaved();
    if (saved) {
      if (saved.backdrop && BACKDROP_ORDER.indexOf(saved.backdrop) >= 0) currentBackdrop = saved.backdrop;
      soundPref = !!saved.sound;
      if (typeof saved.autoShow === 'boolean') autoShow = saved.autoShow;
      else autoShow = !OVERLAY && !reduced;
    } else {
      autoShow = !OVERLAY && !reduced;
    }
    if (OVERLAY) autoShow = false;

    setBackdrop(currentBackdrop, { silent: true });
    buildDesktopIcons();
    buildDock();

    // Lanterns
    const sl = saved && saved.lanterns && typeof saved.lanterns === 'object' ? saved.lanterns : null;
    const counts = SF.lanterns && SF.lanterns.COUNTS ? SF.lanterns.COUNTS : [4, 6, 8];
    SF.lanterns.init({
      count: sl && counts.indexOf(sl.count) >= 0 ? sl.count : 6,
      wind: sl && typeof sl.wind === 'number' ? sl.wind : 0.5,
      styles: sl ? sl.styles : null,
      lit: sl ? sl.lit : null,
      reducedMotion: reduced,
      onChange: function () {
        syncLanternUi();
        schedulePersist();
      },
    });

    // Couplets
    SF.couplets.init({
      state: saved && saved.couplets ? saved.couplets : null,
      onChange: function (st) {
        syncCoupletUi(st);
        schedulePersist();
      },
    });

    // Fireworks
    SF.fireworks.init({
      reducedMotion: reduced,
      onBurst: function (info) {
        if (info && info.top && SF.lanterns) SF.lanterns.nudge(info.x, info.y, info.power);
      },
      onAutoChange: function (on) {
        autoShow = !!on;
        syncAutoUi();
        if (!booting && !(SF.fireworks && SF.fireworks.isFinaleActive && SF.fireworks.isFinaleActive())) {
          schedulePersist();
        }
      },
      onFinaleEnd: function () {
        showActive = false;
        updateShowBtn();
        if (autoBeforeFinale) {
          autoBeforeFinale = false;
          autoShow = true;
          SF.fireworks.setAutoShow(true);
          syncAutoUi();
          schedulePersist();
        }
      },
    });

    buildPresetGrid();
    bindControls();
    bindSkyInteractions();
    syncSoundUi();
    syncAutoUi();
    syncLanternUi();
    syncCoupletUi();
    updateShowBtn();

    if (autoShow) SF.fireworks.setAutoShow(true);

    // Query params: ?drawer=open&tab=couplets
    let params = null;
    try { params = new URLSearchParams(window.location.search); } catch (err) { params = null; }
    if (params) {
      const tab = params.get('tab');
      if (params.get('drawer') === 'open' || tab) openDrawer(tab || 'fireworks');
    }
    booting = false;

    // First gesture unlocks Web Audio only if the user had enabled sound
    window.addEventListener('pointerdown', activateAudio, { capture: true, passive: true });
    window.addEventListener('keydown', activateAudio, { capture: true });

    // Esc closes the drawer; Space launches a centered celebratory burst
    // (unless the user is typing or focused on a custom role=button control).
    window.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && drawerOpen) {
        closeDrawer();
        return;
      }
      if (ev.code === 'Space' || ev.key === ' ') {
        const t = ev.target;
        const tag = t && t.tagName ? t.tagName.toUpperCase() : '';
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
        if (t && t.closest && t.closest('[role="button"]')) return;
        ev.preventDefault();
        if (SF.fireworks && typeof SF.fireworks.launchCenter === 'function') {
          const type = typeof SF.fireworks.pickType === 'function' ? SF.fireworks.pickType() : undefined;
          SF.fireworks.launchCenter(type, 1.08);
        }
      }
    }, { passive: false });

    // OS reduced-motion preference changes
    if (reducedQuery) {
      const onChange = function (ev) {
        reduced = !!ev.matches;
        if (SF.lanterns) SF.lanterns.setReduced(reduced);
        if (SF.fireworks && SF.fireworks.setReduced) SF.fireworks.setReduced(reduced);
        toast(reduced ? '已跟随系统减少动态 · 烟花与灯笼更轻柔' : '系统减少动态已关闭');
      };
      if (reducedQuery.addEventListener) reducedQuery.addEventListener('change', onChange);
      else if (reducedQuery.addListener) reducedQuery.addListener(onChange);
    }

    // Pause / throttle cleanly when hidden
    document.addEventListener('visibilitychange', function () {
      const hidden = document.hidden;
      if (SF.fireworks && SF.fireworks.setPaused) SF.fireworks.setPaused(hidden);
      if (SF.lanterns && SF.lanterns.setPaused) SF.lanterns.setPaused(hidden);
      if (SF.audio) {
        if (hidden) SF.audio.suspend();
        else if (soundPref) SF.audio.resume();
      }
    });

    // Overlay bridge (used by the native WKWebView shell and for automation)
    SF.bridge = {
      toggleDrawer: toggleDrawer,
      openDrawer: openDrawer,
      closeDrawer: closeDrawer,
      triggerShow: triggerShow,
      stopShow: function () { if (SF.fireworks) SF.fireworks.stopFinale(); },
      snapshot: captureSnapshot,
      setAutoShow: onAutoToggleChange,
      toggleAutoShow: function () { onAutoToggleChange(!autoShow); },
      lightAll: function () { if (SF.lanterns) SF.lanterns.lightAll(); },
      dimAll: function () { if (SF.lanterns) SF.lanterns.dimAll(); },
      snapAll: function () { if (SF.couplets) SF.couplets.snapAll(); },
      toggleSound: toggleSound,
      getStatus: function () {
        return {
          version: SF_VERSION,
          mode: OVERLAY ? 'overlay' : 'desktop',
          backdrop: currentBackdrop,
          autoShow: autoShow,
          sound: soundPref,
          drawerOpen: drawerOpen,
          activeTab: activeTab,
          finaleActive: !!(SF.fireworks && SF.fireworks.isFinaleActive && SF.fireworks.isFinaleActive()),
          lanterns: SF.lanterns ? SF.lanterns.getState() : null,
          couplets: SF.couplets ? SF.couplets.getState() : null,
        };
      },
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
