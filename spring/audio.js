/* 春宵暖灯 · Spring Festival Cozy Suite — pure Web Audio API sound design.
 * No external assets. All sounds are synthesized (noise buffers + oscillators).
 * Muted by default; enabling unlocks the AudioContext on a user gesture.
 */
(function () {
  'use strict';

  const SF = (window.SF = window.SF || {});
  let ctx = null;
  let master = null;
  let noiseBuf = null;
  let enabled = false;

  function ensureCtx() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
    } catch (err) {
      ctx = null;
      return null;
    }
    master = ctx.createGain();
    master.gain.value = 0.58;
    let tail = master;
    try {
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.knee.value = 18;
      comp.ratio.value = 6;
      comp.attack.value = 0.004;
      comp.release.value = 0.22;
      master.connect(comp);
      tail = comp;
    } catch (err) {}
    tail.connect(ctx.destination);
    // 1.4s loopable white-noise buffer reused by all noise-based sounds.
    const len = Math.floor(ctx.sampleRate * 1.4);
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return ctx;
  }

  function unlocked() {
    if (!enabled) return false;
    ensureCtx();
    if (!ctx) return false;
    if (ctx.state === 'suspended') {
      try {
        ctx.resume().catch(function () {});
      } catch (err) {}
    }
    return true;
  }

  function noiseSource() {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    return src;
  }

  function envGain(t0, peak, attack, decay, curve) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + attack + decay);
    if (curve) {
      try {
        g.gain.setValueCurveAtTime(curve, t0 + attack, decay);
      } catch (err) {}
    }
    return g;
  }

  // --- Launch: soft filtered-noise swoosh with a gentle upward pitch sweep.
  function launch(volume) {
    if (!unlocked()) return;
    const t0 = ctx.currentTime + 0.005;
    const vol = volume == null ? 1 : volume;
    const dur = 0.34;
    try {
      const src = noiseSource();
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 1.1;
      bp.frequency.setValueAtTime(520 + Math.random() * 160, t0);
      bp.frequency.exponentialRampToValueAtTime(1750, t0 + dur * 0.55);
      bp.frequency.exponentialRampToValueAtTime(360, t0 + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.11 * vol, t0 + 0.06);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(bp);
      bp.connect(g);
      g.connect(master);
      src.start(t0, Math.random() * 0.8);
      src.stop(t0 + dur + 0.04);

      // Whisper-thin sine glide underneath.
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(260 + Math.random() * 60, t0);
      osc.frequency.exponentialRampToValueAtTime(640, t0 + dur * 0.6);
      const og = ctx.createGain();
      og.gain.setValueAtTime(0.0001, t0);
      og.gain.exponentialRampToValueAtTime(0.022 * vol, t0 + 0.05);
      og.gain.exponentialRampToValueAtTime(0.0001, t0 + dur * 0.9);
      osc.connect(og);
      og.connect(master);
      osc.start(t0);
      osc.stop(t0 + dur);
    } catch (err) {}
  }

  // --- Explosion: warm low boom (sine + triangle pitch drop) + muffled noise burst.
  function boom(power, type) {
    if (!unlocked()) return;
    const p = Math.max(0.35, Math.min(1.4, power || 1));
    const t0 = ctx.currentTime + 0.004;
    const warm = type === 'blessing' ? 1.18 : (type === 'willow' ? 0.92 : 1);
    try {
      const base = (98 + Math.random() * 18) * warm;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(base, t0);
      osc.frequency.exponentialRampToValueAtTime(base * 0.34, t0 + 0.62);
      const og = ctx.createGain();
      og.gain.setValueAtTime(0.0001, t0);
      og.gain.exponentialRampToValueAtTime(0.4 * p, t0 + 0.012);
      og.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.78);
      osc.connect(og);
      og.connect(master);
      osc.start(t0);
      osc.stop(t0 + 0.82);

      const tri = ctx.createOscillator();
      tri.type = 'triangle';
      tri.frequency.setValueAtTime(base * 1.9, t0);
      tri.frequency.exponentialRampToValueAtTime(base * 0.6, t0 + 0.3);
      const tg = ctx.createGain();
      tg.gain.setValueAtTime(0.0001, t0);
      tg.gain.exponentialRampToValueAtTime(0.09 * p, t0 + 0.01);
      tg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.38);
      tri.connect(tg);
      tg.connect(master);
      tri.start(t0);
      tri.stop(t0 + 0.42);

      // Muffled noise thump.
      const src = noiseSource();
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.Q.value = 0.7;
      lp.frequency.setValueAtTime(680, t0);
      lp.frequency.exponentialRampToValueAtTime(140, t0 + 0.52);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.0001, t0);
      ng.gain.exponentialRampToValueAtTime(0.24 * p, t0 + 0.02);
      ng.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.68);
      src.connect(lp);
      lp.connect(ng);
      ng.connect(master);
      src.start(t0, Math.random());
      src.stop(t0 + 0.74);
    } catch (err) {}
  }

  // --- Crackling tail: sparse micro bandpass clicks.
  function crackle(intensity) {
    if (!unlocked()) return;
    const t0 = ctx.currentTime + 0.08;
    const count = Math.round(8 + (intensity == null ? 1 : intensity) * 6);
    try {
      for (let i = 0; i < count; i++) {
        const when = t0 + Math.random() * 0.55;
        const src = ctx.createBufferSource();
        src.buffer = noiseBuf;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.Q.value = 6 + Math.random() * 8;
        bp.frequency.value = 1900 + Math.random() * 3600;
        const g = ctx.createGain();
        const peak = 0.025 + Math.random() * 0.045;
        const len = 0.018 + Math.random() * 0.03;
        g.gain.setValueAtTime(0.0001, when);
        g.gain.exponentialRampToValueAtTime(peak, when + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0001, when + len);
        src.connect(bp);
        bp.connect(g);
        g.connect(master);
        src.start(when, Math.random() * 1.1);
        src.stop(when + len + 0.02);
      }
    } catch (err) {}
  }

  // --- Warm wood-bell / lantern chime.
  function chime(pitch) {
    if (!unlocked()) return;
    const t0 = ctx.currentTime + 0.003;
    const base = pitch || 740;
    const partials = [
      [1, 0.075, 0.55],
      [2.01, 0.034, 0.38],
      [3.03, 0.018, 0.26],
      [4.16, 0.008, 0.18],
    ];
    try {
      for (let i = 0; i < partials.length; i++) {
        const ratio = partials[i][0];
        const amp = partials[i][1];
        const decay = partials[i][2];
        const osc = ctx.createOscillator();
        osc.type = i === 0 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(base * ratio * (0.99 + Math.random() * 0.02), t0);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(amp, t0 + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + decay);
        osc.connect(g);
        g.connect(master);
        osc.start(t0);
        osc.stop(t0 + decay + 0.05);
      }
    } catch (err) {}
  }

  // --- Soft crisp paper tap for sticking a couplet.
  function paperTap() {
    if (!unlocked()) return;
    const t0 = ctx.currentTime + 0.003;
    try {
      const src = noiseSource();
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 0.9;
      bp.frequency.setValueAtTime(1700 + Math.random() * 500, t0);
      bp.frequency.exponentialRampToValueAtTime(950, t0 + 0.055);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.085, t0 + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.075);
      src.connect(bp);
      bp.connect(g);
      g.connect(master);
      src.start(t0, Math.random() * 0.6);
      src.stop(t0 + 0.11);

      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(340, t0);
      osc.frequency.exponentialRampToValueAtTime(210, t0 + 0.06);
      const og = ctx.createGain();
      og.gain.setValueAtTime(0.0001, t0);
      og.gain.exponentialRampToValueAtTime(0.035, t0 + 0.006);
      og.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.07);
      osc.connect(og);
      og.connect(master);
      osc.start(t0);
      osc.stop(t0 + 0.09);
    } catch (err) {}
  }

  // --- Tiny ascending pentatonic blessing for the lucky sheep charm.
  function blessing() {
    if (!unlocked()) return;
    const notes = [784, 988, 1175, 1568, 1976];
    const t0 = ctx.currentTime + 0.01;
    try {
      notes.forEach(function (freq, idx) {
        const when = t0 + idx * 0.075;
        const osc = ctx.createOscillator();
        osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
        osc.frequency.value = freq;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, when);
        g.gain.exponentialRampToValueAtTime(0.055 - idx * 0.006, when + 0.014);
        g.gain.exponentialRampToValueAtTime(0.0001, when + 0.52);
        osc.connect(g);
        g.connect(master);
        osc.start(when);
        osc.stop(when + 0.56);
      });
    } catch (err) {}
  }

  // --- Warm bronze gong (clock charm).
  function gong() {
    if (!unlocked()) return;
    const t0 = ctx.currentTime + 0.004;
    try {
      [174, 262, 349, 522].forEach(function (freq, idx) {
        const osc = ctx.createOscillator();
        osc.type = idx === 0 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(freq, t0);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.985, t0 + 1.4);
        const g = ctx.createGain();
        const amp = [0.11, 0.045, 0.026, 0.014][idx];
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(amp, t0 + 0.02 + idx * 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.3 - idx * 0.15);
        osc.connect(g);
        g.connect(master);
        osc.start(t0);
        osc.stop(t0 + 1.5);
      });
    } catch (err) {}
  }

  function setEnabled(value) {
    enabled = !!value;
    if (enabled) {
      ensureCtx();
      if (ctx && ctx.state === 'suspended') {
        try {
          ctx.resume().catch(function () {});
        } catch (err) {}
      }
      if (ctx) chime(880);
    }
    return enabled;
  }

  function toggle() {
    return setEnabled(!enabled);
  }

  function suspend() {
    if (ctx && ctx.state === 'running') {
      try {
        ctx.suspend().catch(function () {});
      } catch (err) {}
    }
  }

  function resume() {
    if (enabled && ctx && ctx.state === 'suspended') {
      try {
        ctx.resume().catch(function () {});
      } catch (err) {}
    }
  }

  SF.audio = {
    get enabled() {
      return enabled;
    },
    isEnabled: function () {
      return enabled;
    },
    setEnabled: setEnabled,
    toggle: toggle,
    unlock: function () {
      if (enabled) unlocked();
    },
    launch: launch,
    boom: boom,
    crackle: crackle,
    chime: chime,
    paperTap: paperTap,
    blessing: blessing,
    gong: gong,
    suspend: suspend,
    resume: resume,
  };
})();
