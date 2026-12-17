// Inquest • local Web Audio synthesis. No audio is created until toggle().
// Use toggle({restore:true}) only if the listener opted in on another page.
const choose = (list) => list[Math.floor(Math.random() * list.length)];
const clamp = (n) => Math.min(1, Math.max(0, n));
const stereo = () => 2 * Math.random() - 1;
const quiet = { bass: 0, mid: 0, treble: 0, hit: 0 };
const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
const pitches = [78, 81, 85, 88, 90, 97].map(hz);
const beat = 60 / 78;
const phrase = beat * 8;
// Pedal tones in F# minor. The opening pair of voices move in contrary motion.
const score = [
  [30, 49, 56, 57, 64],
  [26, 50, 54, 57, 64],
  [33, 52, 56, 59, 61],
  [28, 47, 54, 56, 62],
  [30, 49, 57, 61, 68],
  [26, 45, 52, 54, 61],
  [23, 50, 54, 57, 64],
  [25, 47, 52, 56, 63],
];
const bands = [
  ["bass", 160],
  ["mid", 2500],
  ["treble", 16000],
];

// Grains of detuned strings and filtered dust. The pointer scans the bank
// while the slower harmonic rhythm follows a separate audio clock.
function chord(ctx, notes) {
  const buffer = ctx.createBuffer(1, 24000, 16000);
  const wave = buffer.getChannelData(0);
  for (const note of notes) {
    const step = (2 * Math.PI * hz(note)) / buffer.sampleRate;
    const phase = Math.random() * 2 * Math.PI;
    for (let i = 0; i < wave.length; i++) {
      const t = i * step + phase;
      wave[i] += 0.12 * (Math.sin(t) + 0.25 * Math.sin(t * 2.006) + 0.09 * Math.sin(t * 3.02));
    }
  }
  let dust = 0;
  for (let i = 0; i < wave.length; i++) {
    dust = dust * 0.992 + stereo() * 0.012;
    wave[i] += dust;
  }
  return buffer;
}

export class Sound {
  constructor() {
    this.on = false;
    this.clue = this.away = false;
    this.scene = "home";
    this.position = this.target = 0.5;
    this.energy = this.height = 0;
    this.lastChange = this.lastClick = this.lastHover = this.lastScroll = -Infinity;
    this.cues = new Map();
    this.meter = { ...quiet };
  }

  get enabled() {
    return this.on;
  }

  get requested() {
    return this.on && !this.away && !this.clue && !document.hidden;
  }

  // Only the live synth has a graph for interface sounds and analysis.
  get audible() {
    return this.requested && this.ctx?.state === "running";
  }

  get playing() {
    return this.audible || (this.requested && !!this.mediaPlaying);
  }

  toggle({ restore = false } = {}) {
    if (!this.ctx && !this.media) {
      this.listen();
      try {
        this.setup();
      } catch {
        this.useTrack();
      }
    }
    this.on = !this.on;
    if (!this.on) this.pending = null;
    this.sync(!restore);
    if (this.on && !restore) this.cue("activate");
    return this.on;
  }

  // A local render of this score supports browsers without a working Web Audio
  // engine. Keep exactly one output active, even if a late resume resolves.
  useTrack() {
    if (this.media) return;
    clearTimeout(this.retry);
    clearInterval(this.timer);
    if (this.ctx) {
      this.ctx.onstatechange = null;
      this.master?.disconnect();
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    const track = (this.media = new Audio(new URL("./inquest-score.mp3", import.meta.url).href));
    track.loop = true;
    for (const event of ["playing", "pause", "waiting", "error", "ended"]) {
      track.addEventListener(event, () => {
        this.mediaPlaying = event === "playing" && !track.paused;
        this.onchange?.();
      });
    }
  }

  listen() {
    document.addEventListener("visibilitychange", () => this.sync());
    window.addEventListener("pagehide", () => {
      this.away = true;
      this.sync();
    });
    window.addEventListener("pageshow", () => {
      this.away = false;
      this.sync();
    });
    const unlock = (event) => {
      if (!event.isTrusted || !this.requested || this.playing) return;
      // The button decides whether to retry or mute on click. Resuming on its
      // pointerdown first would turn the very same click into a mute.
      if (event.target.closest?.("#sound")) return;
      this.sync(true);
    };
    for (const type of ["pointerdown", "pointerup", "keydown"]) {
      document.addEventListener(type, unlock, true);
    }
  }

  // Leave the listener's preference intact while an audio clue plays.
  setCluePlaying(playing) {
    this.clue = !!playing;
    if (this.ctx || this.media) this.sync();
  }

  sync(gesture = false) {
    clearTimeout(this.pause);
    if (this.media) {
      if (!this.requested) {
        this.mediaPlaying = false;
        this.media.pause();
      } else if (this.media.paused) {
        if (this.media.error && gesture) this.media.load();
        this.media.play().catch(() => this.onchange?.());
      }
      this.onchange?.();
      return;
    }

    const c = this.ctx;
    if (!this.requested) {
      clearTimeout(this.retry);
      clearInterval(this.timer);
      this.timer = null;
      this.master.gain.setTargetAtTime(0, c.currentTime, 0.014);
      const stop = () => c.suspend().catch(() => {});
      if (this.away || document.hidden) stop();
      else this.pause = setTimeout(stop, 100);
    } else if (c.state !== "running") {
      // Restoration can be blocked by autoplay. Only switch engines when a
      // real gesture also fails. Some embedded browsers never settle resume().
      if (gesture || c.currentTime > 0) {
        const fallback = () => {
          if (this.ctx !== c || !this.requested || c.state === "running" || !gesture) return;
          this.useTrack();
          this.sync(true);
        };
        if (gesture) {
          clearTimeout(this.retry);
          this.retry = setTimeout(fallback, 1200);
        }
        c.resume().then(() => {
          if (this.ctx === c && c.state === "running") this.sync();
        }, fallback);
      }
    } else if (!this.timer) {
      clearTimeout(this.retry);
      this.master.gain.setTargetAtTime(1.26, c.currentTime, 0.02);
      this.fill();
      this.timer = setInterval(() => this.fill(), 65);
      const pending = this.pending;
      this.pending = null;
      if (pending && performance.now() < pending.until) this.cue(pending.name);
    }
    this.onchange?.();
  }

  setup() {
    const c = (this.ctx = new (window.AudioContext || window.webkitAudioContext)());
    const master = (this.master = new GainNode(c, { gain: 0 }));
    this.analyser = new AnalyserNode(c, {
      fftSize: 1024,
      smoothingTimeConstant: 0.5,
      maxDecibels: -20,
    });
    this.bins = new Uint8Array(this.analyser.frequencyBinCount);
    master
      .connect(this.analyser)
      .connect(new DynamicsCompressorNode(c, { threshold: -14, knee: 8, ratio: 6 }))
      .connect(c.destination);
    this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const waveform = this.noise.getChannelData(0);
    for (let i = 0; i < waveform.length; i++) waveform[i] = stereo();
    this.bank = [
      [42, 49, 54, 61],
      [49, 54, 64, 68],
      [49, 57, 61, 64],
      [54, 61, 68, 73],
    ].map((notes) => chord(c, notes));
    this.filter = new BiquadFilterNode(c, { type: "lowpass", frequency: 750 });
    const bed = (this.bed = new GainNode(c, { gain: 0 }));
    bed.gain.setValueAtTime(0, c.currentTime);
    bed.gain.linearRampToValueAtTime(0.9, c.currentTime + 0.25);
    bed.gain.linearRampToValueAtTime(1.2, c.currentTime + 1.5);
    this.filter.connect(bed).connect(master);

    this.next = this.beatAt = c.currentTime + 0.008;
    this.step = (Math.floor(Date.now() / (phrase * 1000)) % score.length) * 16;
    // Asymmetric reflections make the metallic voices ring. Keep bass and
    // short interface sounds dry so their attacks stay clear.
    this.send = new GainNode(c);
    bed.connect(this.send);
    for (const side of [-1, 1]) {
      const delay = new DelayNode(c, { delayTime: beat * (side < 0 ? 0.375 : 0.75) });
      const tail = new BiquadFilterNode(c, { frequency: 2180 });
      this.send.connect(delay).connect(tail);
      tail.connect(new GainNode(c, { gain: 0.38 })).connect(delay);
      tail
        .connect(new StereoPannerNode(c, { pan: side }))
        .connect(new GainNode(c, { gain: 0.21 }))
        .connect(master);
    }
    c.onstatechange = () => {
      if (c.state === "running") this.sync();
      else this.onchange?.();
    };
    const offsets = new WeakMap();
    document.addEventListener(
      "scroll",
      (e) => {
        const el = e.target === document ? document.scrollingElement : e.target;
        const line = Math.floor(el.scrollTop / 28);
        const before = offsets.get(el) ?? 0;
        offsets.set(el, line);
        if (
          !this.audible ||
          before === line ||
          Math.abs(line - before) * 28 > innerHeight ||
          c.currentTime - this.lastScroll < 0.066
        )
          return;
        this.lastScroll = c.currentTime;
        const pan = Math.sign(line - before) * 0.65;
        this.tone(c.currentTime, 0, 0.006, 0.041, pan);
        if (line % 8 === 0) {
          const fraction = clamp(el.scrollTop / Math.max(1, el.scrollHeight - el.clientHeight));
          this.tone(c.currentTime, pitches[Math.min(5, Math.floor(fraction * 6))], 0.009, 0.03, pan);
        }
      },
      { capture: true, passive: true },
    );
  }

  move(x = 0, y = 0, speed = 0) {
    this.target = clamp((x + 1) / 2);
    this.height = clamp((y + 1) / 2);
    this.energy = Math.max(this.energy, clamp(speed));
  }

  // A sixteen-step phrase with a breathing sub, glassy suspension chords,
  // and isolated keyboard notes that leave some empty space for the hunt.
  phraseStep(t) {
    const index = this.step % 16;
    const chord = score[Math.floor(this.step / 16) % score.length];
    const bass = hz(chord[0]);
    if (index === 0) {
      this.note(t, bass, phrase + 1.05, 0.063, { attack: 1.02 });
      this.note(t, bass * 2, phrase + 0.94, 0.024, { type: "triangle", attack: 0.98 });
      for (let i = 1; i < chord.length; i++) {
        const f = hz(chord[i]);
        const side = i % 2 ? -1 : 1;
        this.note(t + i * 0.096, f, phrase + 1.42, 0.032 / Math.sqrt(i), {
          attack: 0.82,
          pan: side * 0.58,
          to: f * (1 + 0.0034 * side),
          dest: this.bed,
        });
      }
    }
    // A continuous upper voice keeps the harmony clear on speakers that
    // cannot reproduce the low pedal. Overlap the two halves of each bar.
    if (index % 8 === 0) {
      const f = hz(chord[index === 0 ? 2 : 3] + 12);
      this.note(t, f, beat * 4 + 0.72, 0.028, {
        type: "triangle", attack: 0.32, pan: index ? 0.22 : -0.22, dest: this.bed,
      });
      this.note(t + 0.08, 2.003 * f, beat * 4, 0.009, {
        attack: 0.48, pan: index ? -0.32 : 0.32, dest: this.bed,
      });
    }
    if ([0, 7, 12].includes(index)) {
      this.note(t, bass * 2.55, 0.58, index ? 0.041 : 0.069, { to: bass });
    }
    if (index === 3 || index === 10 || ([6, 15].includes(index) && Math.random() < 0.67 + this.energy * 0.22)) {
      const key = choose(chord.slice(1)) + choose([0, 12, 12]);
      this.note(t, hz(key), 1.32, 0.054, {
        type: "triangle",
        pan: Math.sin(this.step) * 0.64,
        attack: 0.018,
        dest: this.bed,
      });
    }
    if (index % 4 === 2 && Math.random() < 0.48) {
      this.note(t, 2800, 0.101, 0.023, { type: "noise", to: 930, pan: stereo(), dest: this.bed });
    }
    this.step++;
  }

  // Schedule a little ahead on the audio clock so the animation loop can
  // vary its frame rate without interrupting the overlapping grains.
  fill() {
    if (!this.audible) return;
    const c = this.ctx,
      now = c.currentTime,
      e = this.energy;
    this.beatAt = Math.max(now + 0.008, this.beatAt);
    while (this.beatAt < now + 0.23) {
      this.phraseStep(this.beatAt);
      this.beatAt += beat / 2;
    }
    this.energy *= 0.79;
    this.position += (this.target - this.position) * 0.052;
    const width = 335 + this.height * 330 + 135 * Math.sin(now * 0.22) + 2450 * e;
    this.filter.frequency.setTargetAtTime(width, now, 0.17);
    this.filter.Q.setTargetAtTime(0.64 + 2.5 * e, now, 0.25);
    const density = 7 + 24 * e;
    const size = 0.41 - 0.28 * e;
    this.next = Math.max(this.next, now);
    while (this.next < now + 0.19) {
      const position = clamp(this.position + stereo() * (0.026 + 0.13 * e));
      const buffer = this.bank[Math.min(3, Math.floor(position * 4))];
      const duration = size * (1 + 0.32 * stereo());
      const rate = choose([0.5, 1, 1, 1, 1, 2]) * (1 + stereo() * 0.003);
      const source = new AudioBufferSourceNode(c, { buffer, playbackRate: rate });
      this.play(
        source,
        this.next,
        duration,
        (0.16 + 0.058 * e) / Math.sqrt(size * density),
        stereo() * 0.7 + (this.position - 0.5) * 0.5,
        duration / 2,
        this.filter,
      );
      this.next += (1 + stereo() * 0.55) / density;
    }
    if (e > 0.35 && Math.random() < e * 0.33)
      this.tone(now + 0.02, choose([0, 0, 1480, 2217]), 0.009, 0.023, stereo());
  }

  play(source, t, duration, volume, pan, attack, dest = this.master, filter = null) {
    const c = this.ctx,
      amp = new GainNode(c);
    const stereoPan = new StereoPannerNode(c, { pan });
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(volume, t + attack);
    const long = duration > 2;
    if (long) amp.gain.linearRampToValueAtTime(volume * 0.72, t + duration * 0.72);
    if (long || attack >= duration * 0.4) amp.gain.linearRampToValueAtTime(0, t + duration);
    else amp.gain.exponentialRampToValueAtTime(0.00001, t + duration);
    if (filter) source.connect(filter);
    (filter || source).connect(amp).connect(stereoPan).connect(dest);
    if (source.buffer) source.start(t, Math.random() * 0.36);
    else source.start(t);
    source.stop(t + duration + 0.005);
    source.onended = () => {
      source.disconnect();
      filter?.disconnect();
      amp.disconnect();
      stereoPan.disconnect();
    };
  }

  note(t, frequency, duration, volume, options = {}) {
    const { type = "sine", to = frequency, attack = 0.005, pan = 0, dest = this.master } = options;
    const c = this.ctx;
    const noise = type === "noise";
    const source = noise
      ? new AudioBufferSourceNode(c, { buffer: this.noise })
      : new OscillatorNode(c, { type });
    const filter = noise ? new BiquadFilterNode(c, { type: "bandpass", Q: 1.6 }) : null;
    const pitch = (filter || source).frequency;
    pitch.setValueAtTime(frequency, t);
    if (to !== frequency) pitch.exponentialRampToValueAtTime(to, t + duration * 0.75);
    this.play(source, t, duration, volume, pan, attack, dest, filter);
  }

  tone(t, frequency, duration, volume, pan = 0, end = 0) {
    this.note(t, frequency || 2840, duration, volume, {
      type: frequency ? "sine" : "noise",
      to: end || frequency || 920,
      pan,
      attack: duration > 1 ? 0.008 : 0.0006,
    });
  }

  hover() {
    if (!this.audible || this.ctx.currentTime - this.lastHover < 0.085) return;
    const t = (this.lastHover = this.ctx.currentTime);
    this.tone(
      t,
      choose(pitches.slice(0, 4)),
      0.068,
      0.042,
      stereo() * 0.3,
    );
    this.tone(t + 0.018, 0, 0.026, 0.034, stereo() * 0.5);
  }

  click() {
    if (!this.audible || this.ctx.currentTime - this.lastClick < 0.078) return;
    const t = (this.lastClick = this.ctx.currentTime);
    this.note(t, 260, 0.166, 0.146, { type: "triangle", to: 62 });
    this.tone(t, 0, 0.022, 0.09);
    this.tone(t + 0.015, 740, 0.084, 0.041);
  }

  scramble(seconds = 0.4, volume = 0.5) {
    if (!this.audible) return;
    const t = this.ctx.currentTime;
    for (let dt = 0; dt < seconds; dt += choose([1 / 32, 1 / 24, 1 / 16])) {
      if (Math.random() < 0.58)
        this.tone(
          t + dt,
          choose([0, 0, ...pitches, 370]),
          0.004 + Math.random() * 0.018,
          0.042 * volume,
          stereo(),
        );
    }
  }

  cue(name) {
    if (!this.on || this.clue) return;
    if (!this.audible) {
      if (["activate", "success", "error"].includes(name)) {
        this.pending = { name, until: performance.now() + 8000 };
      }
      return;
    }
    const t = this.ctx.currentTime + 0.008;
    const interval = { activate: 0.45, success: 0.61, error: 0.43, glitch: 0.24 };
    if (t - (this.cues.get(name) ?? -10) < (interval[name] || 0.145)) return;
    this.cues.set(name, t);
    switch (name) {
      case "activate":
        this.tone(t, 122, 0.75, 0.1, 0, 44);
        this.note(t, 420, 0.36, 0.052, { type: "noise", to: 3600 });
        [54, 61, 66, 73].forEach((n, i) => {
          this.note(t + 0.04 + i * 0.18, hz(n), 1.32, 0.097 - i * 0.009, {
            type: "triangle",
            pan: (i - 1.5) * 0.27,
            attack: 0.012,
          });
        });
        this.note(t + 0.38, hz(69), 1.55, 0.035, { attack: 0.16, dest: this.bed });
        this.scramble(0.69, 0.44);
        break;
      case "success":
        [54, 61, 66, 73].forEach((n, i) => {
          this.note(t + i * 0.082, hz(n), 0.91, 0.085 - i * 0.009, {
            type: "triangle",
            pan: (i - 1.5) * 0.24,
          });
        });
        this.note(t + 0.25, hz(78), 1.25, 0.041, { attack: 0.056 });
        break;
      case "error":
        [0, 0.128].forEach((offset, i) => {
          this.note(t + offset, i ? 148 : 185, 0.29, 0.114, { to: i ? 86 : 137, type: "triangle" });
          this.note(t + offset, 1560, 0.092, 0.081, { type: "noise", to: 270 });
        });
        break;
      case "open":
        this.note(t, 240, 0.385, 0.082, { type: "noise", to: 2600 });
        this.tone(t, 185, 0.33, 0.063, 0, 554);
        this.tone(t + 0.088, 554, 0.34, 0.041);
        break;
      case "close":
        this.note(t, 1600, 0.23, 0.08, { type: "noise", to: 340 });
        this.tone(t, 415, 0.26, 0.071, 0, 139);
        break;
      case "glitch":
        [0, 0.026, 0.039, 0.098, 0.134].forEach((d, i) => {
          this.tone(t + d, choose([370, 554, 1108, 2217]), 0.036, 0.037, i % 2 ? -0.58 : 0.58);
          this.tone(t + d, 0, 0.025, 0.069, stereo() * 0.5);
        });
        break;
    }
  }

  setScene(name) {
    if (this.scene !== name) this.transition();
    this.scene = name;
  }

  transition() {
    if (!this.audible || this.ctx.currentTime - this.lastChange < 1.2) return;
    const c = this.ctx,
      t = (this.lastChange = c.currentTime);
    const source = new AudioBufferSourceNode(c, { buffer: this.noise, loop: true });
    const sweep = new BiquadFilterNode(c, { type: "bandpass", Q: 1.4 });
    const volume = new GainNode(c);
    sweep.frequency.setValueAtTime(150, t);
    sweep.frequency.exponentialRampToValueAtTime(2600, t + 0.5);
    sweep.frequency.exponentialRampToValueAtTime(140, t + 3);
    volume.gain.setValueAtTime(0.0001, t);
    volume.gain.exponentialRampToValueAtTime(0.095, t + 0.5);
    volume.gain.exponentialRampToValueAtTime(0.0001, t + 3);
    source.connect(sweep).connect(volume).connect(this.master);
    volume.connect(this.send);
    source.start(t);
    source.stop(t + 3);
    source.onended = () => {
      source.disconnect();
      sweep.disconnect();
      volume.disconnect();
    };
    this.tone(t + 0.5, 92.5, 1.65, 0.21, 0, 34.65);
    this.tone(t + 0.5, 0, 0.012, 0.09);
    this.tone(t + 1.45, 1480, 0.24, 0.018, -0.7);
    this.tone(t + 1.48, 2217, 0.28, 0.015, 0.7);
  }

  levels() {
    if (!this.audible) return quiet;
    this.analyser.getByteFrequencyData(this.bins);
    const m = this.meter,
      last = m.treble;
    let start = 1;
    for (const [band, hz] of bands) {
      const end = Math.min(this.bins.length, Math.ceil((hz * this.analyser.fftSize) / this.ctx.sampleRate));
      let sum = 0;
      for (let i = start; i < end; i++) sum += this.bins[i];
      m[band] = clamp(sum / (Math.max(1, end - start) * (band === "treble" ? 80 : 220)));
      start = end;
    }
    m.hit = Math.max(m.hit * 0.85, clamp((m.treble - last) * 4));
    return m;
  }
}
