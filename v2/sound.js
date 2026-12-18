/* Signal sound: synthesized radio static, tuning whistle and lock blips.
   Plays only while this tab is visible; suspended the moment it is hidden. */
(function () {
  const OK = (window.OK = window.OK || {});
  const AC = window.AudioContext || window.webkitAudioContext;
  const KEY = 'ok-sound';
  let ctx = null, master = null, noiseBuf = null;
  let enabled = false;
  const listeners = new Set();

  const visible = () => document.visibilityState === 'visible';
  const pref = () => { try { return localStorage.getItem(KEY); } catch (e) { return null; } };
  const savePref = (v) => { try { localStorage.setItem(KEY, v); } catch (e) {} };

  function ensure() {
    if (!AC) return null;
    if (ctx) return ctx;
    ctx = new AC();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18; comp.ratio.value = 4;
    master = ctx.createGain();
    master.gain.value = 0.55;
    master.connect(comp).connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return ctx;
  }

  // A noise voice: looping static → bandpass → gain
  function noiseVoice(q) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf; src.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = 1200; bp.Q.value = q || 0.7;
    const g = ctx.createGain(); g.gain.value = 0;
    src.connect(bp).connect(g).connect(master);
    src.start();
    return { src, bp, g };
  }

  function beep(freq, dur, when, vol) {
    if (!ctx || !enabled || !visible()) return;
    const t = when || ctx.currentTime;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol || 0.16, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(master);
    o.start(t); o.stop(t + dur + 0.02);
  }

  const sound = (OK.sound = {
    get enabled() { return enabled; },
    get supported() { return !!AC; },
    pref,

    /* true if audio can start right now without a click (rare on a first visit) */
    probe() {
      if (!ensure()) return false;
      if (ctx.state === 'running') return true;
      ctx.resume().catch(() => {});
      return ctx.state === 'running';
    },

    /* call from a click / key handler to unlock audio */
    async enable(save) {
      if (!ensure()) return false;
      enabled = true;
      if (save) savePref('on');
      if (visible()) { try { await ctx.resume(); } catch (e) {} }
      listeners.forEach((f) => f(true));
      return ctx.state === 'running';
    },

    disable(save) {
      enabled = false;
      if (save) savePref('off');
      if (ctx) ctx.suspend().catch(() => {});
      tunerVoice && (tunerVoice.g.gain.value = 0);
      listeners.forEach((f) => f(false));
    },

    onChange(f) { listeners.add(f); },

    /* Boot: scan through static with a heterodyne whistle, then lock. */
    boot(duration) {
      if (!ctx || !enabled || !visible()) return;
      const t = ctx.currentTime, end = t + duration;
      const v = noiseVoice(0.9);
      v.g.gain.setValueAtTime(0, t);
      v.g.gain.linearRampToValueAtTime(0.34, t + 0.12);
      v.g.gain.setValueAtTime(0.3, end - 0.3);
      v.g.gain.linearRampToValueAtTime(0.0001, end + 0.05);
      // wobbly sweep of the band, like turning a dial
      const n = 64, curve = new Float32Array(n);
      for (let i = 0; i < n; i++) { const u = i / (n - 1); curve[i] = 500 + 2600 * u + Math.sin(u * 23) * 420 + (Math.random() - 0.5) * 260; }
      v.bp.frequency.setValueCurveAtTime(curve, t, duration);
      // whistle: two stations drifting past
      const o = ctx.createOscillator(), og = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(2400, t);
      o.frequency.exponentialRampToValueAtTime(380, t + duration * 0.45);
      o.frequency.exponentialRampToValueAtTime(1900, t + duration * 0.62);
      o.frequency.exponentialRampToValueAtTime(880, end);
      og.gain.setValueAtTime(0, t);
      og.gain.linearRampToValueAtTime(0.035, t + 0.2);
      og.gain.linearRampToValueAtTime(0.0001, end);
      o.connect(og).connect(master);
      o.start(t); o.stop(end + 0.1);
      v.src.stop(end + 0.2);
    },

    /* the lock: noise cuts, two clean tones */
    lock() {
      if (!ctx || !enabled || !visible()) return;
      const t = ctx.currentTime;
      beep(880, 0.09, t, 0.14);
      beep(1320, 0.16, t + 0.085, 0.14);
    },

    /* CRT power-on: low thump plus a short crackle */
    powerOn() {
      if (!ctx || !enabled || !visible()) return;
      const t = ctx.currentTime;
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(140, t);
      o.frequency.exponentialRampToValueAtTime(42, t + 0.35);
      g.gain.setValueAtTime(0.5, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
      o.connect(g).connect(master);
      o.start(t); o.stop(t + 0.5);
      const v = noiseVoice(0.4);
      v.bp.type = 'highpass'; v.bp.frequency.value = 3500;
      v.g.gain.setValueAtTime(0.22, t);
      v.g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      v.src.stop(t + 0.25);
    },

    /* Tuner: static grows as signal is lost; only while the dial is moving */
    tuner(strength) {
      if (!ctx || !enabled || !visible() || ctx.state !== 'running') return;
      if (!tunerVoice) {
        tunerVoice = noiseVoice(1.1);
        tunerWhistle = ctx.createOscillator();
        tunerWhistleGain = ctx.createGain(); tunerWhistleGain.gain.value = 0;
        tunerWhistle.type = 'sine';
        tunerWhistle.connect(tunerWhistleGain).connect(master);
        tunerWhistle.start();
      }
      const t = ctx.currentTime, loss = 1 - strength;
      tunerVoice.g.gain.setTargetAtTime(0.22 * loss, t, 0.03);
      tunerVoice.bp.frequency.setTargetAtTime(700 + Math.random() * 2200, t, 0.02);
      tunerWhistle.frequency.setTargetAtTime(240 + loss * 1600, t, 0.04);
      tunerWhistleGain.gain.setTargetAtTime(strength > 0.15 && strength < 0.97 ? 0.03 : 0, t, 0.04);
      clearTimeout(tunerIdle);
      tunerIdle = setTimeout(() => {
        if (!ctx) return;
        tunerVoice.g.gain.setTargetAtTime(0, ctx.currentTime, 0.08);
        tunerWhistleGain.gain.setTargetAtTime(0, ctx.currentTime, 0.08);
      }, 140);
    },
  });
  let tunerVoice = null, tunerWhistle = null, tunerWhistleGain = null, tunerIdle = 0;

  // Only ever audible in the tab that is open.
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (visible() && enabled) ctx.resume().catch(() => {});
    else ctx.suspend().catch(() => {});
  });
  addEventListener('pagehide', () => ctx && ctx.suspend().catch(() => {}));

  /* nav toggle(s) */
  OK.initSoundToggle = function () {
    const btns = document.querySelectorAll('[data-sound-toggle]');
    if (!AC) { btns.forEach((b) => (b.hidden = true)); return; }
    const paint = (on) => btns.forEach((b) => {
      b.setAttribute('aria-pressed', String(on));
      b.setAttribute('aria-label', on ? 'Turn sound off' : 'Turn sound on');
      b.classList.toggle('is-on', on);
    });
    paint(enabled);
    sound.onChange(paint);
    btns.forEach((b) => b.addEventListener('click', async () => {
      if (enabled) sound.disable(true);
      else { await sound.enable(true); sound.lock(); }
    }));
  };
})();
