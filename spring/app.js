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
    b.textContent = soundPref ? '音效 · 开' : '音效 · 关';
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
    if (SF.fireworks && typeof SF.fireworks.setBackdrop === 'function') {
      SF.fireworks.setBackdrop(OVERLAY ? 'overlay' : id);
    }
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
    b.appendChild(el('span', 'bubble-lantern', '灯'));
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
      spawnFloaties(t.rect, ['福', '福', '禄', '春', '禧'], 9);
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
      spawnFloaties(t.rect, ['福', '金', '寿', '福', '囍'], 8);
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
      spawnFloaties(t.rect, ['柿', '吉', '✦'], 5);
      doSnapshot();
    },
    '16-luck-sheep-charm': function (t) {
      SF.fireworks.burstAt(clamp(t.cx, 70, t.W - 70), Math.max(100, t.cy - 30), 'blessing', 1.1);
      SF.fireworks.launchCenter('blessing', 1.15);
      spawnFloaties(t.rect, ['吉', '羊', '福', '春', '祥', '✦'], 12);
      if (SF.audio) SF.audio.blessing();
      toast('羊年福坠 · 三阳开泰，万事顺遂');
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
    b.textContent = active ? '停止拜年秀' : '一键拜年秀';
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
    toast('一键拜年秀 · 灯火通明，烟花上映');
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
        toast('随机一发 · 抬头看夜空');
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
     v2 “檐下春声 · 留白器物学”: midnight indigo courtyard, sunlit lattice,
     ink-wash Xuan paper, gold-fleck cardstock couplets, silk lanterns.
     ===================================================================== */
  function rr(ctx, x, y, w, h, r) {
    const rad = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }

  function hashStr(str) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function seeded(seed) {
    let a = (typeof seed === 'string' ? hashStr(seed) : seed) >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function ellipseRadial(ctx, cx, cy, rx, ry, stops) {
    if (rx <= 0 || ry <= 0) return;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
    stops.forEach(function (s) { g.addColorStop(s[0], s[1]); });
    ctx.fillStyle = g;
    ctx.fillRect(-rx, -rx, rx * 2, rx * 2);
    ctx.restore();
  }

  /* ---------------------- Z-1: plum branch silhouette ---------------------- */

  function drawPlumBranchSnap(ctx, W, H, fromRight, color, blossomColors) {
    const k = Math.max(0.72, Math.min(1.3, Math.min(W / 1280, H / 800)));
    ctx.save();
    if (fromRight) {
      ctx.translate(W + 14, -10);
      ctx.scale(-1, 1);
    } else {
      ctx.translate(-14, -10);
    }
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = color;

    const bez = function (pts, width) {
      ctx.lineWidth = width * k;
      ctx.beginPath();
      ctx.moveTo(pts[0] * W, pts[1] * H);
      ctx.bezierCurveTo(pts[2] * W, pts[3] * H, pts[4] * W, pts[5] * H, pts[6] * W, pts[7] * H);
      ctx.stroke();
    };

    /* main trunk, tapering in three joined strokes */
    bez([0.0, 0.0, 0.06, 0.07, 0.11, 0.11, 0.15, 0.155], 5.2);
    bez([0.15, 0.155, 0.19, 0.20, 0.24, 0.235, 0.275, 0.275], 3.8);
    bez([0.275, 0.275, 0.305, 0.305, 0.335, 0.32, 0.375, 0.345], 2.4);
    bez([0.375, 0.345, 0.395, 0.36, 0.415, 0.37, 0.44, 0.385], 1.4);
    /* descending twig */
    bez([0.115, 0.12, 0.15, 0.18, 0.155, 0.25, 0.125, 0.33], 2.3);
    bez([0.125, 0.33, 0.11, 0.36, 0.10, 0.385, 0.085, 0.415], 1.3);
    /* upward twig */
    bez([0.23, 0.225, 0.27, 0.19, 0.30, 0.13, 0.315, 0.075], 1.9);
    /* side twig */
    bez([0.30, 0.305, 0.35, 0.30, 0.39, 0.255, 0.435, 0.24], 1.5);

    /* blossoms: tiny soft five-petal knots */
    const dots = [
      [0.135, 0.115, 1.0], [0.19, 0.205, 0.9], [0.16, 0.27, 1.05], [0.09, 0.385, 0.85],
      [0.26, 0.245, 1.0], [0.31, 0.20, 0.8], [0.315, 0.085, 0.95], [0.36, 0.33, 0.9],
      [0.415, 0.245, 0.8], [0.43, 0.375, 0.72], [0.24, 0.14, 0.7],
    ];
    const palette = blossomColors || ['#D94A38', '#F2EAE0'];
    ctx.save();
    ctx.shadowColor = 'rgba(217, 74, 56, 0.55)';
    ctx.shadowBlur = 9;
    dots.forEach(function (d, i) {
      const cx = d[0] * W;
      const cy = d[1] * H;
      const rr0 = 3.3 * d[2] * k;
      const col = palette[i % 2];
      ctx.fillStyle = col;
      for (let p = 0; p < 5; p++) {
        const a = (p / 5) * Math.PI * 2 + i * 0.7;
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * rr0 * 0.92, cy + Math.sin(a) * rr0 * 0.92, rr0 * 0.72, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#E8C27A';
      ctx.beginPath();
      ctx.arc(cx, cy, rr0 * 0.38, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
    ctx.restore();
  }

  /* ---------------------- Z-0: backdrops ---------------------- */

  function drawRidgeSnap(ctx, W, H, baseY, amp, seed, color, alpha, blur) {
    const rnd = seeded(seed);
    const n = 6;
    const ys = [];
    for (let i = 0; i <= n; i++) ys.push(baseY + (rnd() * 2 - 1) * amp);
    ys[0] = baseY + amp * 0.25;
    ys[n] = baseY - amp * 0.15;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    if (blur) ctx.filter = 'blur(' + blur + 'px)';
    ctx.beginPath();
    ctx.moveTo(-30, H + 40);
    ctx.lineTo(-30, ys[0]);
    for (let i = 0; i < n; i++) {
      const x0 = -30 + (W + 60) * i / n;
      const x1 = -30 + (W + 60) * (i + 1) / n;
      const mx = (x0 + x1) / 2;
      ctx.bezierCurveTo(mx, ys[i], mx, ys[i + 1], x1, ys[i + 1]);
    }
    ctx.lineTo(W + 30, H + 40);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawEveSnap(ctx, W, H) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#0D131D');
    g.addColorStop(0.48, '#151B26');
    g.addColorStop(0.82, '#201A1E');
    g.addColorStop(1, '#2B1B18');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    /* warm amber horizon + moonlit upper right */
    ellipseRadial(ctx, W * 0.5, H * 1.08, W * 0.75, H * 0.45, [
      [0, 'rgba(168, 72, 34, 0.28)'],
      [0.45, 'rgba(92, 36, 22, 0.12)'],
      [0.75, 'rgba(92, 36, 22, 0)'],
    ]);
    ellipseRadial(ctx, W * 0.82, H * 0.18, W * 0.34, W * 0.34, [
      [0, 'rgba(235, 168, 86, 0.15)'],
      [0.42, 'rgba(235, 168, 86, 0)'],
    ]);
    ellipseRadial(ctx, W * 0.82, H * 0.18, 40, 40, [
      [0, 'rgba(250, 228, 180, 0.24)'],
      [1, 'rgba(250, 228, 180, 0)'],
    ]);

    /* sparse refined stars (not snow) */
    const sr = seeded(20250128);
    ctx.save();
    for (let i = 0; i < 42; i++) {
      const x = sr() * W;
      const y = sr() * H * 0.58;
      const r = 0.35 + sr() * 1.05;
      ctx.globalAlpha = 0.1 + sr() * 0.38;
      ctx.fillStyle = sr() < 0.3 ? '#F7E3B8' : '#E9E4D8';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    /* three soft blurred ridges fading into the warm horizon */
    drawRidgeSnap(ctx, W, H, H * 0.705, 30, 11, '#121720', 0.65, 2);
    drawRidgeSnap(ctx, W, H, H * 0.758, 22, 23, '#19161B', 0.55, 2);
    drawRidgeSnap(ctx, W, H, H * 0.808, 16, 37, '#1E1716', 0.45, 2);

    const haze = ctx.createLinearGradient(0, H * 0.60, 0, H);
    haze.addColorStop(0, 'rgba(120, 55, 28, 0)');
    haze.addColorStop(0.55, 'rgba(150, 62, 30, 0.10)');
    haze.addColorStop(1, 'rgba(168, 72, 34, 0.22)');
    ctx.fillStyle = haze;
    ctx.fillRect(0, H * 0.60, W, H * 0.40);

    /* warm drifting bokeh */
    const br = seeded(777);
    ctx.save();
    for (let i = 0; i < 16; i++) {
      const cx = br() * W;
      const cy = H * 0.32 + br() * H * 0.64;
      const r = 24 + br() * 62;
      const warm = br() < 0.72;
      const a = 0.018 + br() * 0.03;
      const col = warm ? '255, 190, 110' : '245, 225, 190';
      ellipseRadial(ctx, cx, cy, r, r, [
        [0, 'rgba(' + col + ', ' + a.toFixed(3) + ')'],
        [0.55, 'rgba(' + col + ', ' + (a * 0.55).toFixed(3) + ')'],
        [1, 'rgba(' + col + ', 0)'],
      ]);
    }
    ctx.restore();

    /* plum branch silhouette arching from upper right */
    drawPlumBranchSnap(ctx, W, H, true, '#0A0F17', ['#D94A38', '#F2EAE0']);
  }

  function drawWarmWindowSnap(ctx, W, H) {
    const g = ctx.createRadialGradient(W * 0.74, H * 0.18, 0, W * 0.74, H * 0.18, Math.max(W, H) * 0.95);
    g.addColorStop(0, '#FFFBF2');
    g.addColorStop(0.46, '#F4E9D6');
    g.addColorStop(1, '#E3D1B8');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    /* soft plum cast shadow on the paper (from upper left) */
    ctx.save();
    ctx.filter = 'blur(6px)';
    ctx.globalAlpha = 0.09;
    drawPlumBranchSnap(ctx, W, H, false, '#5A4332', ['#5A4332', '#5A4332']);
    ctx.restore();

    /* slim mortise-and-tenon walnut lattice */
    const woodStroke = function (x0, y0, x1, y1, t) {
      ctx.save();
      ctx.lineCap = 'butt';
      ctx.strokeStyle = 'rgba(72, 48, 30, 0.16)';
      ctx.lineWidth = t;
      ctx.beginPath();
      ctx.moveTo(x0 + 1.5, y0 + 3);
      ctx.lineTo(x1 + 1.5, y1 + 3);
      ctx.stroke();
      ctx.restore();

      ctx.save();
      const grad = ctx.createLinearGradient(x0, y0, x1 === x0 ? x0 + 1 : x1, y1 === y0 ? y0 + 1 : y1);
      grad.addColorStop(0, '#6E4E37');
      grad.addColorStop(1, '#8C684C');
      ctx.strokeStyle = grad;
      ctx.lineWidth = t;
      ctx.lineCap = 'butt';
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 245, 230, 0.35)';
      ctx.lineWidth = Math.min(1, t * 0.34);
      const ox = Math.abs(x1 - x0) < 0.5 ? -t * 0.28 : 0;
      const oy = Math.abs(y1 - y0) < 0.5 ? -t * 0.28 : 0;
      ctx.beginPath();
      ctx.moveTo(x0 + ox, y0 + oy);
      ctx.lineTo(x1 + ox, y1 + oy);
      ctx.stroke();
      ctx.restore();
    };

    const f = 9;
    /* outer frame */
    woodStroke(f / 2, f / 2, W - f / 2, f / 2, f);
    woodStroke(f / 2, H - f / 2, W - f / 2, H - f / 2, f);
    woodStroke(f / 2, f / 2, f / 2, H - f / 2, f);
    woodStroke(W - f / 2, f / 2, W - f / 2, H - f / 2, f);

    /* inner mullions: narrow side panels + wide clean centre */
    const mL = W * 0.145;
    const mR = W * 0.855;
    woodStroke(mL, f, mL, H - f, 4);
    woodStroke(mR, f, mR, H - f, 4);

    /* side-panel rails and slender spines */
    [0.22, 0.5, 0.78].forEach(function (fr) {
      const y = H * fr;
      woodStroke(f, y, mL, y, 3.5);
      woodStroke(mR, y, W - f, y, 3.5);
    });
    const spineL = W * 0.072;
    const spineR = W * 0.928;
    woodStroke(spineL, H * 0.22, spineL, H * 0.78, 3);
    woodStroke(spineR, H * 0.22, spineR, H * 0.78, 3);

    /* tiny corner key-fret accent in the open light */
    ctx.save();
    ctx.strokeStyle = 'rgba(110, 78, 55, 0.42)';
    ctx.lineWidth = 0.9;
    [[mL + 14, f + 14, 1, 1], [mR - 14, f + 14, -1, 1], [mL + 14, H - f - 14, 1, -1], [mR - 14, H - f - 14, -1, -1]].forEach(function (c) {
      ctx.beginPath();
      ctx.moveTo(c[0] + c[2] * 16, c[1]);
      ctx.lineTo(c[0], c[1]);
      ctx.lineTo(c[0], c[1] + c[3] * 16);
      ctx.moveTo(c[0] + c[2] * 9, c[1] + c[3] * 5);
      ctx.lineTo(c[0] + c[2] * 5, c[1] + c[3] * 5);
      ctx.lineTo(c[0] + c[2] * 5, c[1] + c[3] * 9);
      ctx.stroke();
    });
    ctx.restore();

    /* diagonal Tyndall afternoon sunbeams */
    const beams = [
      [0.03, 0.20, 0.42],
      [0.25, 0.23, 0.36],
      [0.49, 0.18, 0.30],
    ];
    ctx.save();
    ctx.globalCompositeOperation = 'soft-light';
    beams.forEach(function (bm) {
      ctx.save();
      ctx.transform(1, 0, Math.tan(-28 * Math.PI / 180), 1, 0, 0);
      ctx.filter = 'blur(24px)';
      const bx = bm[0] * W;
      const bw = bm[1] * W;
      const y0 = -90;
      const hh = H * 1.28;
      const bg = ctx.createLinearGradient(0, y0, 0, y0 + hh);
      bg.addColorStop(0, 'rgba(255, 244, 214, 0.46)');
      bg.addColorStop(0.52, 'rgba(255, 244, 214, 0.20)');
      bg.addColorStop(1, 'rgba(255, 244, 214, 0)');
      ctx.fillStyle = bg;
      ctx.globalAlpha = bm[2] / 0.42;
      ctx.fillRect(bx, y0, bw, hh);
      ctx.restore();
    });
    ctx.restore();

    /* soft warm paper vignette */
    const vg = ctx.createRadialGradient(W * 0.5, H * 0.46, Math.min(W, H) * 0.35, W * 0.5, H * 0.5, Math.max(W, H) * 0.72);
    vg.addColorStop(0, 'rgba(120, 88, 56, 0)');
    vg.addColorStop(1, 'rgba(120, 88, 56, 0.12)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, W, H);
  }

  function drawInkRidgeSnap(ctx, W, H, baseY, amp, seed, alpha, blur) {
    const rnd = seeded(seed);
    const n = 5;
    const ys = [];
    for (let i = 0; i <= n; i++) ys.push(baseY + (rnd() * 2 - 1) * amp);
    ys[0] = baseY + amp * 0.3;
    ys[n] = baseY - amp * 0.2;
    ctx.save();
    if (blur) ctx.filter = 'blur(' + blur + 'px)';
    ctx.beginPath();
    ctx.moveTo(-30, H + 30);
    ctx.lineTo(-30, ys[0]);
    for (let i = 0; i < n; i++) {
      const x0 = -30 + (W + 60) * i / n;
      const x1 = -30 + (W + 60) * (i + 1) / n;
      const mx = (x0 + x1) / 2;
      ctx.bezierCurveTo(mx, ys[i], mx, ys[i + 1], x1, ys[i + 1]);
    }
    ctx.lineTo(W + 30, H + 30);
    ctx.closePath();
    const grad = ctx.createLinearGradient(0, baseY - amp, 0, H);
    grad.addColorStop(0, 'rgba(110, 106, 99, ' + alpha.toFixed(3) + ')');
    grad.addColorStop(0.5, 'rgba(110, 106, 99, ' + (alpha * 0.48).toFixed(3) + ')');
    grad.addColorStop(1, 'rgba(110, 106, 99, 0)');
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.restore();
  }

  function drawSealSnap(ctx, cx, cy, size) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.028);
    const h = size / 2;
    const rnd = seeded(9001);

    /* weathered vermilion block */
    ctx.save();
    ctx.shadowColor = 'rgba(120, 36, 28, 0.18)';
    ctx.shadowBlur = 3;
    rr(ctx, -h, -h, size, size, 2.6);
    ctx.fillStyle = 'rgba(166, 52, 42, 0.92)';
    ctx.fill();
    ctx.restore();

    /* inner carved hairline */
    ctx.strokeStyle = 'rgba(252, 244, 230, 0.5)';
    ctx.lineWidth = 0.9;
    ctx.strokeRect(-h + 2.6, -h + 2.6, size - 5.2, size - 5.2);

    /* tiny edge wear */
    ctx.fillStyle = 'rgba(239, 230, 213, 0.72)';
    for (let i = 0; i < 14; i++) {
      const edge = Math.floor(rnd() * 4);
      let px;
      let py;
      if (edge === 0) { px = -h + rnd() * size; py = -h + rnd() * 1.6; }
      else if (edge === 1) { px = -h + rnd() * size; py = h - rnd() * 1.6; }
      else if (edge === 2) { px = -h + rnd() * 1.6; py = -h + rnd() * size; }
      else { px = h - rnd() * 1.6; py = -h + rnd() * size; }
      ctx.beginPath();
      ctx.arc(px, py, 0.5 + rnd() * 0.9, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < 8; i++) {
      ctx.globalAlpha = 0.25 + rnd() * 0.3;
      ctx.beginPath();
      ctx.arc((rnd() - 0.5) * size * 0.8, (rnd() - 0.5) * size * 0.8, 0.4 + rnd() * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.fillStyle = 'rgba(252, 246, 234, 0.92)';
    ctx.font = '600 10.5px "Songti SC", "STSong", "Kaiti SC", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('岁', 0, -6.1);
    ctx.fillText('安', 0, 6.1);
    ctx.restore();
  }

  function drawRicePaperSnap(ctx, W, H) {
    const g = ctx.createRadialGradient(W * 0.5, H * 0.35, 0, W * 0.5, H * 0.35, Math.max(W, H) * 0.82);
    g.addColorStop(0, '#F7F2E7');
    g.addColorStop(0.65, '#EFE6D5');
    g.addColorStop(1, '#E3D7C1');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    /* procedural Xuan paper grain tile */
    const tile = document.createElement('canvas');
    tile.width = 160;
    tile.height = 160;
    const tc = tile.getContext('2d');
    if (tc) {
      const tr = seeded(31415);
      for (let i = 0; i < 900; i++) {
        const x = tr() * 160;
        const y = tr() * 160;
        const r = 0.3 + tr() * 0.8;
        tc.fillStyle = 'rgba(120, 92, 58, ' + (0.015 + tr() * 0.04).toFixed(3) + ')';
        tc.beginPath();
        tc.arc(x, y, r, 0, Math.PI * 2);
        tc.fill();
      }
      try {
        const pat = ctx.createPattern(tile, 'repeat');
        if (pat) {
          ctx.save();
          ctx.globalAlpha = 0.55;
          ctx.fillStyle = pat;
          ctx.fillRect(0, 0, W, H);
          ctx.restore();
        }
      } catch (err) { /* pattern tile optional */ }
    }

    /* fine Xuan paper fibre wisps */
    const rnd = seeded(27182);
    ctx.save();
    ctx.strokeStyle = 'rgba(196, 179, 150, 0.25)';
    ctx.lineWidth = 0.5;
    ctx.lineCap = 'round';
    for (let i = 0; i < 280; i++) {
      const x = rnd() * W;
      const y = rnd() * H;
      const len = 15 + rnd() * 30;
      const a = rnd() * Math.PI;
      const bend = (rnd() - 0.5) * 8;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(
        x + Math.cos(a) * len * 0.5 + bend,
        y + Math.sin(a) * len * 0.5 - bend,
        x + Math.cos(a) * len,
        y + Math.sin(a) * len
      );
      ctx.stroke();
    }
    ctx.restore();

    /* ink-wash distant mountains, bottom 26% */
    drawInkRidgeSnap(ctx, W, H, H * 0.755, 34, 101, 0.11, 5);
    drawInkRidgeSnap(ctx, W, H, H * 0.82, 26, 202, 0.14, 5);
    drawInkRidgeSnap(ctx, W, H, H * 0.885, 18, 303, 0.12, 4);

    /* warm paper vignette */
    const vg = ctx.createRadialGradient(W * 0.5, H * 0.42, Math.min(W, H) * 0.35, W * 0.5, H * 0.5, Math.max(W, H) * 0.74);
    vg.addColorStop(0, 'rgba(120, 90, 50, 0)');
    vg.addColorStop(1, 'rgba(120, 90, 50, 0.1)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, W, H);

    /* aged vermilion seal, lower right */
    drawSealSnap(ctx, W - 64, H - 68, 30);
  }

  function drawBackdropSnap(ctx, W, H, kind) {
    if (kind === 'warm-window') drawWarmWindowSnap(ctx, W, H);
    else if (kind === 'rice-paper') drawRicePaperSnap(ctx, W, H);
    else drawEveSnap(ctx, W, H);
  }

  /* ---------------------- Z-2: silk lanterns ---------------------- */

  function lanternBodyPathSnap(ctx, style) {
    ctx.beginPath();
    if (style === 'palace') {
      ctx.moveTo(60, 30);
      ctx.bezierCurveTo(88, 30, 101, 50, 101, 78);
      ctx.bezierCurveTo(101, 106, 87, 130, 60, 136);
      ctx.bezierCurveTo(33, 130, 19, 106, 19, 78);
      ctx.bezierCurveTo(19, 50, 32, 30, 60, 30);
      ctx.closePath();
    } else if (style === 'round') {
      ctx.ellipse(60, 82, 46, 44, 0, 0, Math.PI * 2);
    } else if (style === 'persimmon') {
      ctx.moveTo(60, 40);
      ctx.bezierCurveTo(90, 38, 108, 58, 108, 86);
      ctx.bezierCurveTo(108, 114, 88, 136, 60, 136);
      ctx.bezierCurveTo(32, 136, 12, 114, 12, 86);
      ctx.bezierCurveTo(12, 58, 30, 38, 60, 40);
      ctx.closePath();
    } else {
      /* carousel: closed drum lantern silhouette */
      ctx.moveTo(44, 38);
      ctx.bezierCurveTo(33, 60, 28, 96, 32, 132);
      ctx.lineTo(88, 132);
      ctx.bezierCurveTo(92, 96, 87, 60, 76, 38);
      ctx.closePath();
    }
  }

  function drawCarouselMotifSnap(ctx, x, y, kind) {
    ctx.save();
    ctx.translate(x, y);
    if (kind === 'horse') {
      ctx.beginPath();
      ctx.ellipse(0, 0, 6.2, 2.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(5, -1);
      ctx.lineTo(8.4, -5.2);
      ctx.lineTo(10, -3.6);
      ctx.lineTo(6.6, 0.6);
      ctx.closePath();
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-3.5, 2);
      ctx.lineTo(-4.8, 6.5);
      ctx.moveTo(3, 2);
      ctx.lineTo(4.2, 6.5);
      ctx.moveTo(-4, 2);
      ctx.lineTo(-6, 5);
      ctx.moveTo(3.6, 2);
      ctx.lineTo(6, 5);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-6, -1);
      ctx.quadraticCurveTo(-10, 0, -8.4, 4);
      ctx.stroke();
    } else if (kind === 'cloud') {
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(-3, 1, 3, Math.PI * 0.5, Math.PI * 1.5);
      ctx.arc(0, -1.4, 3.6, Math.PI, Math.PI * 2);
      ctx.arc(4, 0.6, 3, Math.PI * 1.3, Math.PI * 0.5);
      ctx.closePath();
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(0, -7);
      ctx.lineTo(-4, -1);
      ctx.lineTo(4, -1);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(0, -3);
      ctx.lineTo(-5.2, 3.2);
      ctx.lineTo(5.2, 3.2);
      ctx.closePath();
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(0, 3.2);
      ctx.lineTo(0, 7);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawTasselSnap(ctx, lit) {
    ctx.save();
    /* slender silk cord linking cap to bead */
    ctx.strokeStyle = lit ? 'rgba(142, 106, 50, 0.9)' : 'rgba(94, 70, 44, 0.85)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(60, 138);
    ctx.lineTo(60, 158);
    ctx.stroke();

    const cols = lit
      ? ['#D9B66B', '#F0D48C', '#C9A45A', '#C6492F', '#D9B66B', '#B93A28']
      : ['#8D7750', '#9C8558', '#7C6744', '#7A3A2C', '#8D7750', '#6A3428'];
    ctx.lineCap = 'round';
    for (let i = 0; i < 14; i++) {
      const f = (i / 13) - 0.5;
      const x0 = 60 + f * 9;
      const len = 64 - Math.abs(f) * 10 + (i % 3) * 2;
      const x1 = 60 + f * 23 + Math.sin(i * 1.7) * 2.4;
      ctx.strokeStyle = cols[i % cols.length];
      ctx.globalAlpha = 0.86;
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      ctx.moveTo(x0, 164);
      ctx.bezierCurveTo(x0 + f * 6, 164 + len * 0.4, x1, 164 + len * 0.72, x1 + f * 3, 164 + len);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    /* small red knot band + ivory/jade bead */
    ctx.fillStyle = lit ? '#B12E22' : '#6C2B22';
    ctx.beginPath();
    ctx.ellipse(60, 162.6, 4.6, 2.4, 0, 0, Math.PI * 2);
    ctx.fill();
    const bead = ctx.createRadialGradient(58.6, 158.4, 0.6, 60, 160, 5);
    bead.addColorStop(0, lit ? '#FAF0D8' : '#C7B99C');
    bead.addColorStop(0.55, lit ? '#D9B66B' : '#9B855C');
    bead.addColorStop(1, lit ? '#8E6A32' : '#5C4A2E');
    ctx.fillStyle = bead;
    ctx.beginPath();
    ctx.arc(60, 159.6, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawLanternBodySnap(ctx, style, lit, idx) {
    ctx.save();

    /* hanging ring */
    ctx.strokeStyle = 'rgba(201, 164, 90, 0.82)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(60, 25, 3.2, 0, Math.PI * 2);
    ctx.stroke();

    /* luminous silk body */
    const bodyGrad = ctx.createRadialGradient(60, 82, 3, 60, 92, style === 'round' || style === 'persimmon' ? 62 : 56);
    let stops;
    if (lit) {
      stops = style === 'persimmon'
        ? [[0, '#FFF1CE'], [0.22, '#FFD48A'], [0.55, '#F69A4A'], [0.8, '#DE6A2E'], [1, '#A9351D']]
        : [[0, '#FFF4CA'], [0.22, '#F8D684'], [0.58, '#F39642'], [0.82, '#CC4A2A'], [1, '#9E2918']];
    } else {
      stops = style === 'persimmon'
        ? [[0, '#C4AC86'], [0.24, '#B58A5E'], [0.58, '#8E5A3C'], [0.84, '#5C3022'], [1, '#391A12']]
        : [[0, '#BFAE90'], [0.24, '#A78E6C'], [0.58, '#8A5C44'], [0.84, '#5A3024'], [1, '#381B14']];
    }
    stops.forEach(function (s) { bodyGrad.addColorStop(s[0], s[1]); });
    lanternBodyPathSnap(ctx, style);
    ctx.fillStyle = bodyGrad;
    ctx.fill();

    /* clipped edge shading, bamboo ribs, inner candle glow */
    ctx.save();
    lanternBodyPathSnap(ctx, style);
    ctx.clip();

    const edge = ctx.createLinearGradient(0, 0, 120, 0);
    edge.addColorStop(0, 'rgba(40, 12, 6, 0.30)');
    edge.addColorStop(0.22, 'rgba(40, 12, 6, 0)');
    edge.addColorStop(0.78, 'rgba(40, 12, 6, 0)');
    edge.addColorStop(1, 'rgba(40, 12, 6, 0.30)');
    ctx.fillStyle = edge;
    ctx.fillRect(0, 20, 120, 130);

    ctx.strokeStyle = 'rgba(58, 16, 10, 0.28)';
    ctx.lineWidth = 0.75;
    if (style === 'round' || style === 'persimmon') {
      for (let k = -2; k <= 2; k++) {
        ctx.beginPath();
        ctx.moveTo(60 + k * 4, style === 'round' ? 38 : 40);
        ctx.quadraticCurveTo(60 + k * 26, style === 'round' ? 82 : 86, 60 + k * 4, style === 'round' ? 126 : 136);
        ctx.stroke();
      }
      [58, 82, 106].forEach(function (yy) {
        ctx.beginPath();
        ctx.ellipse(60, yy, 46, 8, 0, 0, Math.PI * 2);
        ctx.stroke();
      });
    } else if (style === 'palace') {
      for (let k = -2; k <= 2; k++) {
        ctx.beginPath();
        ctx.moveTo(60 + k * 5, 30);
        ctx.bezierCurveTo(60 + k * 26, 54, 60 + k * 26, 108, 60 + k * 5, 136);
        ctx.stroke();
      }
      [56, 78, 102].forEach(function (yy) {
        ctx.beginPath();
        ctx.ellipse(60, yy, 41, 7.5, 0, 0, Math.PI * 2);
        ctx.stroke();
      });
    } else {
      for (let k = -2; k <= 2; k++) {
        ctx.beginPath();
        ctx.moveTo(60 + k * 6, 38);
        ctx.quadraticCurveTo(60 + k * 13, 86, 60 + k * 6, 132);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(30, 10, 6, 0.16)';
      ctx.fillRect(0, 72, 120, 38);
      ctx.strokeStyle = 'rgba(58, 16, 10, 0.24)';
      ctx.beginPath();
      ctx.moveTo(0, 72);
      ctx.lineTo(120, 72);
      ctx.moveTo(0, 110);
      ctx.lineTo(120, 110);
      ctx.stroke();
      ctx.fillStyle = 'rgba(55, 16, 10, 0.55)';
      ctx.strokeStyle = 'rgba(55, 16, 10, 0.55)';
      [6, 30, 54, 78, 102, 126].forEach(function (mx, mi) {
        drawCarouselMotifSnap(ctx, mx + (idx % 3) * 6, 91, ['horse', 'cloud', 'pine'][mi % 3]);
      });
    }

    if (lit) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const cg = ctx.createRadialGradient(60, 86, 2, 60, 86, 44);
      cg.addColorStop(0, 'rgba(255, 244, 202, 0.5)');
      cg.addColorStop(0.5, 'rgba(255, 214, 140, 0.18)');
      cg.addColorStop(1, 'rgba(255, 190, 100, 0)');
      ctx.fillStyle = cg;
      ctx.fillRect(0, 0, 120, 160);
      ctx.restore();
    }
    ctx.restore();

    /* matte dark walnut caps with brass hairline rims */
    const cap = function (x, y, w, h) {
      const grad = ctx.createLinearGradient(0, y, 0, y + h);
      grad.addColorStop(0, '#5E3E2C');
      grad.addColorStop(0.45, '#4A3023');
      grad.addColorStop(1, '#3A261B');
      ctx.fillStyle = grad;
      rr(ctx, x, y, w, h, Math.min(3, h / 2));
      ctx.fill();
      ctx.strokeStyle = 'rgba(201, 164, 90, 0.85)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(x + 1.5, y + 1.2);
      ctx.lineTo(x + w - 1.5, y + 1.2);
      ctx.moveTo(x + 1.5, y + h - 1.2);
      ctx.lineTo(x + w - 1.5, y + h - 1.2);
      ctx.stroke();
    };
    if (style === 'palace') { cap(38, 25, 44, 8); cap(40, 131, 40, 9); }
    else if (style === 'round') { cap(41, 30, 38, 8); cap(41, 122, 38, 9); }
    else if (style === 'persimmon') { cap(38, 33, 44, 8); cap(39, 130, 42, 9); }
    else { cap(35, 29, 50, 9); cap(35, 128, 50, 10); }

    ctx.restore();
  }

  function drawCordSnap(ctx, W) {
    let anchors = [];
    try { anchors = (SF.lanterns && SF.lanterns.getAnchors) ? SF.lanterns.getAnchors() : []; } catch (err) { anchors = []; }
    anchors.forEach(function (a) {
      const x = (a.xPct / 100) * W;
      ctx.save();
      ctx.fillStyle = '#5C4632';
      ctx.beginPath();
      ctx.arc(x, 2.5, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(201, 164, 90, 0.85)';
      ctx.beginPath();
      ctx.arc(x - 0.6, 1.8, 0.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  function drawLanternPose(ctx, pose, W) {
    if (!pose) return;
    const baseW = Math.max(58, Math.min(80, W * 0.057));
    const sc = pose.scale || 1;
    const s = (baseW * sc) / 120;
    const dropPx = (pose.drop || 40) * sc;
    const x = (pose.xPct / 100) * W;
    const lit = !!pose.lit;

    ctx.save();
    ctx.translate(x, 0);
    ctx.rotate(pose.theta || 0);

    /* ultra-fine antique bronze hanging wire */
    ctx.strokeStyle = 'rgba(92, 70, 50, 0.9)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, dropPx);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(212, 168, 83, 0.45)';
    ctx.beginPath();
    ctx.moveTo(0.6, 10);
    ctx.lineTo(0.6, dropPx);
    ctx.stroke();

    ctx.translate(0, dropPx);
    ctx.scale(s, s);

    /* layered soft ambient glow */
    if (lit) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const gg = ctx.createRadialGradient(60, 88, 4, 60, 88, 172);
      gg.addColorStop(0, 'rgba(255, 210, 140, 0.50)');
      gg.addColorStop(0.22, 'rgba(255, 162, 68, 0.30)');
      gg.addColorStop(0.5, 'rgba(235, 105, 42, 0.14)');
      gg.addColorStop(0.78, 'rgba(200, 70, 28, 0.05)');
      gg.addColorStop(1, 'rgba(200, 70, 28, 0)');
      ctx.fillStyle = gg;
      ctx.beginPath();
      ctx.arc(60, 88, 172, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    /* silk tassel */
    ctx.save();
    ctx.translate(60, 158);
    ctx.rotate(pose.tassel || 0);
    ctx.translate(-60, -158);
    drawTasselSnap(ctx, lit);
    ctx.restore();

    drawLanternBodySnap(ctx, pose.style || 'palace', lit, pose.idx || 0);
    ctx.restore();
  }

  /* ---------------------- Z-2: gold-fleck couplets ---------------------- */

  function snapPalette(id, inkId) {
    const maps = {
      vermilion: {
        a: '#8E2019', b: '#761914', c: '#631310',
        fleck: ['#D9B66B', '#F0D48C', '#E8C77F'], fleckA: [0.22, 0.72],
        rule: 'rgba(225, 185, 105, 0.42)', hi: 'rgba(255, 214, 164, 0.14)',
        lo: 'rgba(18, 4, 3, 0.32)', edge: 'rgba(235, 198, 120, 0.30)',
      },
      crimson: {
        a: '#6E1712', b: '#57100D', c: '#430A08',
        fleck: ['#D9B66B', '#F0D48C', '#E8C77F'], fleckA: [0.22, 0.72],
        rule: 'rgba(225, 185, 105, 0.40)', hi: 'rgba(255, 210, 160, 0.11)',
        lo: 'rgba(10, 2, 2, 0.4)', edge: 'rgba(235, 198, 120, 0.28)',
      },
      cream: {
        a: '#FBF6EC', b: '#F4EBD9', c: '#E7DAC2',
        fleck: ['#C79A4B', '#E0C077', '#B88A3B'], fleckA: [0.28, 0.62],
        rule: 'rgba(182, 138, 68, 0.52)', hi: 'rgba(255, 255, 255, 0.42)',
        lo: 'rgba(92, 62, 36, 0.12)', edge: 'rgba(178, 136, 72, 0.32)',
      },
    };
    const pal = maps[id] || maps.vermilion;
    const cream = id === 'cream';
    const ink = inkId === 'ink';
    let text;
    let textShadow;
    if (ink) {
      text = [cream ? '#2A211C' : '#241B17', cream ? '#2A211C' : '#241B17', cream ? '#2A211C' : '#241B17'];
      textShadow = cream ? 'rgba(255, 250, 240, 0.4)' : 'rgba(0, 0, 0, 0.35)';
    } else {
      text = cream
        ? ['#B88A3B', '#9C7430', '#7C5A24']
        : ['#F7E3AE', '#E3C07A', '#CFA658'];
      textShadow = cream ? 'rgba(90, 58, 24, 0.28)' : 'rgba(28, 6, 4, 0.62)';
    }
    return { pal: pal, cream: cream, ink: ink, text: text, textShadow: textShadow };
  }

  function drawPaperSnap(ctx, x, y, w, h, P, seed, radius) {
    const pal = P.pal;
    ctx.save();
    rr(ctx, x, y, w, h, radius);
    ctx.clip();

    const base = ctx.createLinearGradient(x, y, x + w * 0.9, y + h);
    base.addColorStop(0, pal.a);
    base.addColorStop(0.6, pal.b);
    base.addColorStop(1, pal.c);
    ctx.fillStyle = base;
    ctx.fillRect(x, y, w, h);

    /* paper fibre wisps */
    const fr = seeded(seed ^ 0x9e3779b9);
    const fibreCount = Math.min(90, Math.max(14, Math.round((w * h) / 420)));
    ctx.lineCap = 'round';
    for (let i = 0; i < fibreCount; i++) {
      const x0 = x + fr() * w;
      const y0 = y + fr() * h;
      const len = 5 + fr() * 15;
      const ang = fr() * Math.PI;
      const bend = (fr() - 0.5) * 5;
      ctx.strokeStyle = P.cream ? 'rgba(118, 84, 46, 0.07)' : 'rgba(255, 228, 190, 0.065)';
      ctx.lineWidth = 0.55;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(
        x0 + Math.cos(ang) * len * 0.5 + bend,
        y0 + Math.sin(ang) * len * 0.5 - bend,
        x0 + Math.cos(ang) * len,
        y0 + Math.sin(ang) * len
      );
      ctx.stroke();
    }

    /* irregular polygonal gold-leaf flecks: 50–90 per piece */
    const rnd = seeded(seed);
    const fleckCount = Math.max(50, Math.min(90, Math.round((w * h) / 260)));
    for (let i = 0; i < fleckCount; i++) {
      const cx = x + 3 + rnd() * Math.max(1, w - 6);
      const cy = y + 3 + rnd() * Math.max(1, h - 6);
      const r = 1 + rnd() * 3.5;
      const squash = 0.55 + rnd() * 0.45;
      const rot = rnd() * Math.PI * 2;
      const sides = 4 + Math.floor(rnd() * 3);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);
      ctx.beginPath();
      for (let k = 0; k < sides; k++) {
        const a = (k / sides) * Math.PI * 2;
        const rr0 = r * (0.62 + rnd() * 0.55);
        const px = Math.cos(a) * rr0;
        const py = Math.sin(a) * rr0 * squash;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = pal.fleck[Math.floor(rnd() * pal.fleck.length)];
      ctx.globalAlpha = pal.fleckA[0] + rnd() * (pal.fleckA[1] - pal.fleckA[0]);
      ctx.fill();
      ctx.restore();
    }

    /* a few larger leaf shards for depth */
    for (let i = 0; i < (P.cream ? 4 : 5); i++) {
      const cx = x + 6 + rnd() * Math.max(1, w - 12);
      const cy = y + 5 + rnd() * Math.max(1, h - 10);
      const r = 3.4 + rnd() * 1.2;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rnd() * Math.PI * 2);
      ctx.beginPath();
      ctx.moveTo(-r, 0);
      ctx.lineTo(-r * 0.2, -r * 0.62);
      ctx.lineTo(r * 1.05, -r * 0.08);
      ctx.lineTo(r * 0.24, r * 0.58);
      ctx.closePath();
      ctx.fillStyle = pal.fleck[Math.floor(rnd() * pal.fleck.length)];
      ctx.globalAlpha = 0.35 + rnd() * 0.28;
      ctx.fill();
      ctx.restore();
    }

    /* soft paper light + shade */
    const hi = ctx.createLinearGradient(x, y, x + w * 0.6, y + h * 0.55);
    hi.addColorStop(0, pal.hi);
    hi.addColorStop(0.6, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = hi;
    ctx.fillRect(x, y, w, h);
    const lo = ctx.createLinearGradient(0, y + h * 0.55, 0, y + h);
    lo.addColorStop(0, 'rgba(0, 0, 0, 0)');
    lo.addColorStop(1, pal.lo);
    ctx.fillStyle = lo;
    ctx.fillRect(x, y, w, h);
    ctx.restore();

    /* hairline gold rule + tiny key-fret corners */
    ctx.save();
    ctx.strokeStyle = pal.rule;
    ctx.lineWidth = 0.6;
    ctx.strokeRect(x + 5.5, y + 5.5, w - 11, h - 11);
    ctx.lineWidth = 0.7;
    const fret = function (px, py, sx, sy) {
      ctx.beginPath();
      ctx.moveTo(px + sx * 7, py);
      ctx.lineTo(px, py);
      ctx.lineTo(px, py + sy * 7);
      ctx.moveTo(px + sx * 3.2, py + sy * 2.2);
      ctx.lineTo(px + sx * 2.2, py + sy * 2.2);
      ctx.lineTo(px + sx * 2.2, py + sy * 3.2);
      ctx.stroke();
    };
    fret(x + 8, y + 8, 1, 1);
    fret(x + w - 8, y + 8, -1, 1);
    fret(x + 8, y + h - 8, 1, -1);
    fret(x + w - 8, y + h - 8, -1, -1);
    ctx.restore();
  }

  function fillTextGradSnap(ctx, text, x, y, y0, y1, colors, shadow) {
    const g = ctx.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, colors[0]);
    g.addColorStop(0.48, colors[1]);
    g.addColorStop(1, colors[2]);
    ctx.save();
    ctx.fillStyle = g;
    ctx.shadowColor = shadow;
    ctx.shadowBlur = 1.5;
    ctx.shadowOffsetY = 1;
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  function drawLintelSnap(ctx, text, cx, cy, w, h, P, seed) {
    const x = cx - w / 2;
    const y = cy - h / 2;
    drawPaperSnap(ctx, x, y, w, h, P, seed, 2);
    const chars = Array.from(text || '');
    const n = Math.max(1, chars.length);
    const fs = Math.max(11, Math.min(h * 0.52, (w * 0.84) / (n * 1.18), 34));
    const gap = fs * 1.18;
    ctx.save();
    ctx.font = '500 ' + fs.toFixed(2) + 'px "LXGW WenKai", "Kaiti SC", "STKaiti", "STXingkai", "Songti SC", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const startX = -((n - 1) * gap) / 2;
    chars.forEach(function (ch, i) {
      fillTextGradSnap(ctx, ch, cx + startX + i * gap, cy + 0.5, cy - h * 0.32, cy + h * 0.32, P.text, P.textShadow);
    });
    ctx.restore();
  }

  function drawScrollSnap(ctx, text, cx, cy, w, h, P, seed) {
    const x = cx - w / 2;
    const y = cy - h / 2;
    drawPaperSnap(ctx, x, y, w, h, P, seed, 2);
    const chars = Array.from(text || '');
    const n = Math.max(1, chars.length);
    const fs = Math.max(12, Math.min(w * 0.60, (h * 0.86) / (n * 1.4), 36));
    const gap = fs * 1.4;
    ctx.save();
    ctx.font = '500 ' + fs.toFixed(2) + 'px "LXGW WenKai", "Kaiti SC", "STKaiti", "STXingkai", "Songti SC", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const startY = -((n - 1) * gap) / 2;
    chars.forEach(function (ch, i) {
      fillTextGradSnap(ctx, ch, cx, cy + startY + i * gap, cy - h * 0.28, cy + h * 0.28, P.text, P.textShadow);
    });
    ctx.restore();
  }

  function drawFuSnap(ctx, text, cx, cy, size, P, inverted, seed) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.PI / 4);
    drawPaperSnap(ctx, -size / 2, -size / 2, size, size, P, seed, 2);
    /* tiny corner seal marks */
    ctx.fillStyle = P.ink ? 'rgba(42, 33, 28, 0.38)' : 'rgba(232, 198, 125, 0.58)';
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (c) {
      ctx.beginPath();
      ctx.arc(c[0] * (size / 2 - 9.5), c[1] * (size / 2 - 9.5), 1.15, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.rotate(-Math.PI / 4 + (inverted ? Math.PI : 0));
    const fs = size * 0.46;
    ctx.font = '500 ' + fs.toFixed(2) + 'px "LXGW WenKai", "Kaiti SC", "STKaiti", "STXingkai", "Songti SC", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    fillTextGradSnap(ctx, text || '福', 0, 0, -fs * 0.55, fs * 0.55, P.text, P.textShadow);
    ctx.restore();
  }

  function drawFlowerSnap(ctx, cx, cy, size, variant, kind) {
    const gold = kind === 'eve-night';
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(size / 120, size / 120);
    ctx.strokeStyle = gold ? '#D9B66B' : '#A8382D';
    ctx.fillStyle = gold ? '#D9B66B' : '#A8382D';
    ctx.globalAlpha = gold ? 0.12 : 0.17;
    ctx.lineWidth = 0.9 * 120 / size;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const circle = function (r) {
      ctx.beginPath();
      ctx.arc(60, 60, r, 0, Math.PI * 2);
      ctx.stroke();
    };
    circle(55);
    circle(50.4);
    ctx.save();
    ctx.setLineDash([1, 4.2]);
    ctx.lineWidth = 0.5 * 120 / size;
    circle(51.6);
    ctx.restore();

    const ticks = variant === 0 ? 16 : 24;
    ctx.beginPath();
    for (let i = 0; i < ticks; i++) {
      const a = (i / ticks) * Math.PI * 2;
      const r1 = variant === 0 ? 46.5 : 45.5;
      ctx.moveTo(60 + Math.cos(a) * r1, 60 + Math.sin(a) * r1);
      ctx.lineTo(60 + Math.cos(a) * 50, 60 + Math.sin(a) * 50);
    }
    ctx.stroke();

    /* 16 slender petal outlines in two interleaved rings */
    const petal = function (angle, inner) {
      ctx.save();
      ctx.translate(60, 60);
      ctx.rotate(angle);
      ctx.translate(-60, -60);
      ctx.beginPath();
      if (variant === 0) {
        ctx.moveTo(60, 9);
        ctx.bezierCurveTo(67.5, 25, 67.5, 38, 60, 48);
        ctx.bezierCurveTo(52.5, 38, 52.5, 25, 60, 9);
        ctx.moveTo(60, 19);
        ctx.lineTo(63.4, 27.5);
        ctx.lineTo(60, 35);
        ctx.lineTo(56.6, 27.5);
        ctx.closePath();
      } else {
        ctx.moveTo(60, 13);
        ctx.bezierCurveTo(69, 29, 68, 42, 60, 51);
        ctx.bezierCurveTo(52, 42, 51, 29, 60, 13);
        ctx.moveTo(60, 23);
        ctx.bezierCurveTo(64.5, 32, 64, 40, 60, 46);
        ctx.bezierCurveTo(56, 40, 55.5, 32, 60, 23);
      }
      ctx.stroke();
      if (!inner) {
        ctx.beginPath();
        ctx.arc(60, variant === 0 ? 53 : 55, 1.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (variant === 1) {
        ctx.beginPath();
        ctx.moveTo(60, 6);
        ctx.lineTo(60, 13);
        ctx.stroke();
      }
      ctx.restore();
    };
    for (let i = 0; i < 8; i++) {
      petal((360 / 8) * i * Math.PI / 180, false);
      petal((360 / 8) * i * Math.PI / 180 + 22.5 * Math.PI / 180, true);
    }

    /* inner lattice medallion */
    circle(variant === 0 ? 19 : 20);
    if (variant === 0) {
      ctx.save();
      ctx.translate(60, 60);
      ctx.rotate(Math.PI / 4);
      ctx.strokeRect(-11, -11, 22, 22);
      ctx.restore();
      circle(7.5);
      ctx.beginPath();
      ctx.arc(60, 60, 3.2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeRect(32, 32, 56, 56);
      ctx.save();
      ctx.translate(60, 60);
      ctx.rotate(Math.PI / 4);
      ctx.strokeRect(-28, -28, 56, 56);
      ctx.rotate(-Math.PI / 4);
      ctx.fillRect(-4, -4, 8, 8);
      ctx.restore();
      circle(9);
    }
    ctx.restore();
  }

  function drawCoupletsSnap(ctx, W, H, state, kind) {
    if (!state || state.visible === false) return;
    const fallback = {
      lintel: [50, 9.8], upper: [68.4, 45.5], lower: [31.6, 45.5],
      fu: [50, 39.5], flowerL: [21.5, 20.5], flowerR: [78.5, 20.5],
    };
    const at = function (key) {
      const p = state.pos && state.pos[key];
      return {
        x: (p && isFinite(p.x) ? p.x : fallback[key][0]) / 100 * W,
        y: (p && isFinite(p.y) ? p.y : fallback[key][1]) / 100 * H,
      };
    };
    const P = snapPalette(state.palette, state.ink);
    const lintelW = Math.max(212, Math.min(250, W * 0.19));
    const lintelH = Math.max(50, Math.min(58, H * 0.066));
    const scrollW = Math.max(54, Math.min(62, W * 0.046));
    const scrollH = Math.max(290, Math.min(448, H * 0.55));
    const fuSize = Math.max(78, Math.min(92, W * 0.07));
    const flowerSize = Math.max(76, Math.min(104, W * 0.072));

    const fl = at('flowerL');
    const fr = at('flowerR');
    drawFlowerSnap(ctx, fl.x, fl.y, flowerSize, 0, kind);
    drawFlowerSnap(ctx, fr.x, fr.y, flowerSize, 1, kind);

    const seedBase = hashStr((state.palette || 'vermilion') + '|' + (state.ink || 'gold'));
    const lp = at('lintel');
    drawLintelSnap(ctx, state.lintel, lp.x, lp.y, lintelW, lintelH, P, seedBase ^ hashStr('lintel'));
    const up = at('upper');
    drawScrollSnap(ctx, state.upper, up.x, up.y, scrollW, scrollH, P, seedBase ^ hashStr('upper'));
    const lo = at('lower');
    drawScrollSnap(ctx, state.lower, lo.x, lo.y, scrollW, scrollH, P, seedBase ^ hashStr('lower'));
    const fp = at('fu');
    drawFuSnap(ctx, state.fu, fp.x, fp.y, fuSize, P, !!state.fuInverted, seedBase ^ hashStr('fu'));
  }

  /* ---------------------- Z-3 / Z-4: icons + dock pass ---------------------- */

  function drawUiSnap(ctx, W, H, kind) {
    const dark = kind === 'eve-night';

    const dock = document.getElementById('dock');
    if (dock) {
      const dr = dock.getBoundingClientRect();
      if (dr.width > 4 && dr.height > 4) {
        ctx.save();
        rr(ctx, dr.left, dr.top, dr.width, dr.height, Math.min(24, dr.height / 2));
        ctx.fillStyle = dark ? 'rgba(28, 22, 20, 0.36)' : 'rgba(248, 242, 232, 0.48)';
        ctx.fill();
        ctx.strokeStyle = dark ? 'rgba(255, 232, 200, 0.14)' : 'rgba(110, 82, 58, 0.12)';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();
      }
    }

    const drawImg = function (img) {
      const r = img.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) return;
      if (img.complete && img.naturalWidth > 0) {
        try { ctx.drawImage(img, r.left, r.top, r.width, r.height); } catch (err) { /* skip */ }
      }
    };
    const imgs = document.querySelectorAll('.desk-icon img, .dock-item img');
    for (let i = 0; i < imgs.length; i++) drawImg(imgs[i]);

    const labels = document.querySelectorAll('.desk-icon .icon-label');
    for (let i = 0; i < labels.length; i++) {
      const label = labels[i];
      const r = label.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) continue;
      const cs = window.getComputedStyle(label);
      ctx.save();
      ctx.font = cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = cs.color;
      ctx.globalAlpha = parseFloat(cs.opacity || '1') || 1;
      if (dark) {
        ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
        ctx.shadowBlur = 5;
        ctx.shadowOffsetY = 1;
      }
      ctx.fillText(label.textContent || '', r.left + r.width / 2, r.top + r.height / 2);
      ctx.restore();
    }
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
    ctx.fillText('檐下春声 · 留白器物学 · CNY Studio', W - 28, H - 20);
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
    toast('已保存高清截图 · ' + name);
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
        drawCoupletsSnap(ctx, W, H, st, kind);
      } catch (err) { /* ignore couplet draw issues */ }
      try { drawUiSnap(ctx, W, H, kind); } catch (err) { /* ignore ui draw issues */ }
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
