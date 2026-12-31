/* Hearth Lantern v3 — pure Web Audio soft SFX (lazy context, gesture-unlocked, offline). */
(function () {
  'use strict';

  var SF = window.SF = window.SF || {};
  var enabled = false;
  var ctx = null;
  var master = null;
  var noiseBuffer = null;

  function ensure() {
    if (!ctx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try {
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = 0.5;
        master.connect(ctx.destination);

        var len = Math.floor(ctx.sampleRate * 1.2);
        noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
        var data = noiseBuffer.getChannelData(0);
        for (var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      } catch (e) {
        ctx = null;
        master = null;
        return null;
      }
    }
    if (ctx && ctx.state === 'suspended') {
      try { ctx.resume(); } catch (e2) { /* ignore */ }
    }
    return ctx;
  }

  function ready() {
    if (!enabled) return null;
    var c = ensure();
    return c && master ? c : null;
  }

  function tone(c, opts) {
    var t0 = c.currentTime + (opts.delay || 0);
    var dur = opts.dur || 0.2;
    var osc = c.createOscillator();
    var g = c.createGain();
    osc.type = opts.type || 'sine';
    osc.frequency.setValueAtTime(opts.freq, t0);
    if (opts.endFreq && opts.endFreq !== opts.freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.endFreq), t0 + dur);
    }
    var peak = Math.max(0.0002, opts.gain == null ? 0.12 : opts.gain);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + Math.min(0.02, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  }

  function noise(c, opts) {
    if (!noiseBuffer) return;
    var t0 = c.currentTime + (opts.delay || 0);
    var dur = opts.dur || 0.25;
    var src = c.createBufferSource();
    src.buffer = noiseBuffer;
    src.loop = true;
    var filter = c.createBiquadFilter();
    filter.type = opts.filter || 'bandpass';
    filter.frequency.setValueAtTime(opts.freq || 1200, t0);
    if (opts.endFreq) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, opts.endFreq), t0 + dur);
    }
    filter.Q.value = opts.q == null ? 0.9 : opts.q;
    var g = c.createGain();
    var peak = Math.max(0.0002, opts.gain == null ? 0.06 : opts.gain);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + Math.min(0.03, dur * 0.22));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(master);
    src.start(t0, Math.random() * 0.4);
    src.stop(t0 + dur + 0.05);
  }

  function safe(fn) {
    return function () {
      var c = ready();
      if (!c) return;
      try { fn.apply(null, [c].concat(Array.prototype.slice.call(arguments))); } catch (e) { /* ignore */ }
    };
  }

  SF.audio = {
    get enabled() { return enabled; },
    get isEnabled() { return enabled; },

    setEnabled: function (on) {
      enabled = !!on;
      if (enabled) {
        ensure();
        safe(function (c) {
          tone(c, { freq: 659.25, endFreq: 880, type: 'sine', dur: 0.22, gain: 0.1 });
        })();
      }
    },

    toggle: function () {
      this.setEnabled(!enabled);
      return enabled;
    },

    unlock: function () {
      ensure();
    },

    suspend: function () {
      if (ctx && ctx.state === 'running') {
        try { ctx.suspend(); } catch (e) { /* ignore */ }
      }
    },

    resume: function () {
      if (enabled && ctx && ctx.state === 'suspended') {
        try { ctx.resume(); } catch (e) { /* ignore */ }
      }
    },

    /* soft pastel confetti pop */
    confetti: safe(function (c, strength) {
      var s = strength == null ? 1 : strength;
      tone(c, { freq: 420, endFreq: 780, type: 'sine', dur: 0.14, gain: 0.085 * s });
      tone(c, { freq: 640, endFreq: 340, type: 'triangle', dur: 0.18, gain: 0.045 * s, delay: 0.02 });
      noise(c, { dur: 0.2, gain: 0.035 * s, filter: 'bandpass', freq: 2600, endFreq: 5200, q: 0.7, delay: 0.01 });
    }),

    /* tiny chime for fortune bubbles */
    chime: safe(function (c, idx) {
      var base = 660 + ((idx || 0) % 5) * 42;
      tone(c, { freq: base, type: 'sine', dur: 0.36, gain: 0.075 });
      tone(c, { freq: base * 1.5, type: 'sine', dur: 0.42, gain: 0.045, delay: 0.06 });
      tone(c, { freq: base * 2, type: 'sine', dur: 0.3, gain: 0.02, delay: 0.11 });
    }),

    /* fortune card soft pluck */
    fortune: safe(function (c) {
      tone(c, { freq: 523.25, type: 'triangle', dur: 0.24, gain: 0.07 });
      tone(c, { freq: 783.99, type: 'sine', dur: 0.42, gain: 0.055, delay: 0.07 });
      tone(c, { freq: 1046.5, type: 'sine', dur: 0.36, gain: 0.03, delay: 0.14 });
    }),

    /* paper scrunch for the 2026 worry ball */
    scrunch: safe(function (c) {
      noise(c, { dur: 0.07, gain: 0.07, filter: 'bandpass', freq: 2100, endFreq: 3200, q: 1.1 });
      noise(c, { dur: 0.08, gain: 0.055, filter: 'bandpass', freq: 2800, endFreq: 1700, q: 1.2, delay: 0.08 });
      noise(c, { dur: 0.06, gain: 0.045, filter: 'highpass', freq: 1800, q: 0.6, delay: 0.17 });
    }),

    /* golden sparkle burst on the bamboo basket */
    goldBurst: safe(function (c) {
      var notes = [880, 1108.73, 1318.51, 1760];
      for (var i = 0; i < notes.length; i++) {
        tone(c, { freq: notes[i], type: 'sine', dur: 0.5, gain: 0.04, delay: i * 0.065 });
      }
      noise(c, { dur: 0.4, gain: 0.025, filter: 'highpass', freq: 3200, q: 0.5, delay: 0.04 });
    }),

    /* tiny click for stickers */
    paperTap: safe(function (c) {
      tone(c, { freq: 920, endFreq: 620, type: 'triangle', dur: 0.07, gain: 0.05 });
    }),

    /* firework launch whistle */
    launch: safe(function (c) {
      tone(c, { freq: 360, endFreq: 960, type: 'sine', dur: 0.42, gain: 0.028 });
      noise(c, { dur: 0.38, gain: 0.02, filter: 'bandpass', freq: 900, endFreq: 2400, q: 1.4 });
    }),

    /* firework bloom + gentle crackles */
    boom: safe(function (c, size) {
      var s = size || 1;
      tone(c, { freq: 110, endFreq: 42, type: 'sine', dur: 0.42, gain: 0.13 * s });
      noise(c, { dur: 0.62, gain: 0.085 * s, filter: 'lowpass', freq: 1500, endFreq: 260, q: 0.6 });
      noise(c, { dur: 0.5, gain: 0.032 * s, filter: 'highpass', freq: 2600, q: 0.5, delay: 0.06 });
      for (var i = 0; i < 4; i++) {
        noise(c, { dur: 0.06, gain: 0.022 * s, filter: 'bandpass', freq: 3000 + i * 520, q: 1.4, delay: 0.18 + i * 0.085 });
      }
    }),

    /* soft golden basket chime */
    gong: safe(function (c) {
      tone(c, { freq: 392, type: 'sine', dur: 0.8, gain: 0.06 });
      tone(c, { freq: 587.33, type: 'sine', dur: 0.55, gain: 0.035, delay: 0.03 });
    })
  };
})();
