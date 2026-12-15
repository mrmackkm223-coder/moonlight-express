// Low Water. All excitation, resonances and ambience are generated locally.
const rate = 24000;
const between = (lo, hi) => lo + (hi - lo) * Math.random();
const noise = () => 2 * Math.random() - 1;
const radians = 2 * Math.PI / rate;

// Short mono textures. Different noise pitch bands distinguish cloth, grit and impact.
function texture(ctx, seconds, draw) {
  const buffer = ctx.createBuffer(1, Math.ceil(seconds * rate), rate);
  const pcm = buffer.getChannelData(0);

  function rub(at, duration, level, low, high, rise = 0.003) {
    const start = Math.floor(at * rate);
    const count = Math.min(pcm.length - start, Math.ceil(duration * rate));
    const a = 1 - Math.exp(-radians * high), b = 1 - Math.exp(-radians * low);
    let fast = 0, slow = 0, env = level;
    const attack = rise * rate, fall = Math.exp(-5 / Math.max(1, count - attack));
    for (let j = 0; j < count; j++) {
      fast += a * (noise() - fast);
      slow += b * (fast - slow);
      if (j > attack) env *= fall;
      pcm[start + j] += (fast - slow) * env * Math.min(1, j / attack, (count - j) / 24);
    }
  }

  function ring(at, duration, level, hz, end = hz) {
    const start = Math.floor(at * rate);
    const count = Math.min(pcm.length - start, Math.ceil(duration * rate));
    const fall = Math.exp(-6 / count), slide = (end - hz) * radians / count;
    let phase = 0, speed = hz * radians;
    for (let j = 0; j < count; j++) {
      phase += speed;
      speed += slide;
      pcm[start + j] += Math.sin(phase) * level * Math.min(1, j / 24, (count - j) / 24);
      level *= fall;
    }
  }

  draw(rub, ring);
  return buffer;
}

function foot(ctx, other) {
  return texture(ctx, other ? 1.18 : 0.68, (rub, ring) => {
    const pitch = other ? between(0.76, 0.83) : between(0.92, 1.1);
    const heel = 0.011, toe = other ? between(0.13, 0.16) : between(0.069, 0.105);
    rub(0, 0.24, 0.067, 510, 3700, 0.019);
    rub(toe + 0.062, 0.24, 0.043, 560, 3000, 0.067);
    for (const [at, force] of [[heel, 1], [toe, other ? 0.72 : between(0.34, 0.6)]]) {
      const f = pitch * between(0.97, 1.03);
      rub(at, 0.14, 0.63 * force, 85, 460, 0.004);
      rub(at, 0.055, 0.19 * force, 680, other ? 2700 : 4800, 0.0015);
      ring(at, 0.17, 0.14 * force, 126 * f, 89 * f);
      ring(at + 0.002, 0.257, 0.104 * force, 182 * f);
      ring(at, 0.112, 0.083 * force, 337 * f);
      ring(at, 0.07, 0.039 * force, 573 * f);
    }
    // Loose sand shifts through the roll of the shoe.
    for (let i = 0; i < 13; i++) {
      const at = between(0.007, toe + 0.04);
      rub(at, between(0.006, 0.021), between(0.019, 0.075), 1230, 6900, 0.0006);
    }

    // A loaded board slips in small, gradually separating releases.
    if (other || Math.random() < 0.43) {
      const at = toe + between(0.017, 0.052);
      const span = other ? between(0.52, 0.72) : between(0.085, 0.24);
      const base = other ? between(310, 357) : between(436, 621);
      const level = other ? 0.102 : 0.047;
      rub(at, span + 0.1, level, 260, 1830, span * 0.27);
      for (let t = 0; t < span;) {
        const x = t / span;
        const weight = level * Math.sin(Math.PI * x) * between(0.48, 1);
        const f = base * (1.05 + 0.22 * Math.sin(4.6 * x)) * between(0.94, 1.06);
        ring(at + t, 0.054, weight, f, f * 0.92);
        ring(at + t, 0.038, weight * 0.44, f * 2.37);
        rub(at + t, 0.026, weight * 1.35, 310, 3520, 0.001);
        t += (0.007 + 0.031 * x * x) * between(0.67, 1.47);
      }
      if (other) {
        rub(at + span, 0.078, 0.14, 180, 1940);
        ring(at + span, 0.188, 0.052, 158);
      }
    }
  });
}

function voice(ctx, buffer, output, at, level, speed = 1) {
  const source = ctx.createBufferSource();
  const gain = ctx.createGain();
  source.buffer = buffer;
  source.playbackRate.value = speed;
  gain.gain.value = level;
  source.connect(gain).connect(output);
  source.start(at);
}

function side(ctx, output, position) {
  if (!ctx.createStereoPanner) return output;
  const pan = ctx.createStereoPanner();
  pan.pan.value = position;
  pan.connect(output);
  return pan;
}

function shore(ctx, out) {
  const start = ctx.currentTime;
  const left = side(ctx, out, -0.72), right = side(ctx, out, 0.72);
  // Each raw noise bed has its own period. Slower independent contours shape gusts and surf.
  function bed(destination, period, hz, width, level, pace) {
    const source = ctx.createBufferSource(), band = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    const buffer = ctx.createBuffer(1, Math.floor(period * rate), rate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = noise();
    source.buffer = buffer;
    source.loop = true;
    band.type = "bandpass";
    band.Q.value = width;
    band.frequency.value = hz;
    gain.gain.value = level * 0.6;
    for (let t = 0; t < 100;) {
      t += pace * between(0.52, 1.51);
      const gust = Math.random();
      gain.gain.linearRampToValueAtTime(level * (0.22 + 0.78 * gust), start + t);
      band.frequency.linearRampToValueAtTime(hz * (0.63 + 0.72 * gust), start + t);
    }
    source.connect(band).connect(gain).connect(destination);
    source.start(start);
  }
  bed(left, 5.173, 218, 0.91, 0.115, 2.8);
  bed(right, 7.427, 185, 0.78, 0.108, 3.4);
  bed(right, 4.131, 934, 0.74, 0.023, 1.73);
  bed(left, 6.081, 1570, 0.88, 0.017, 1.21);

  // Irregular laps against the piles, with tiny rising air bubbles in the backwash.
  const waves = Array.from({ length: 4 }, () => texture(ctx, 1.85, (rub, ring) => {
    rub(0, 1.8, 0.17, 92, 650, between(0.25, 0.5));
    for (let i = 0; i < 11; i++) {
      const at = between(0.12, 1.02);
      rub(at, between(0.12, 0.56), between(0.016, 0.055), 621, 3570, between(0.018, 0.077));
      const hz = between(383, 1540);
      ring(at, between(0.022, 0.067), between(0.006, 0.022), hz, hz * 2.2);
    }
  }));
  for (let t = 0.15, i = 0; t < 100; i++, t += between(1.3, 3.82)) {
    voice(ctx, waves[i % waves.length], Math.random() < 0.5 ? left : right,
          start + t, between(0.25, 0.57), between(0.72, 1.18));
  }
}

function ferryBell(ctx, out, at) {
  const strike = texture(ctx, 0.36, (rub, ring) => {
    rub(0, 0.075, 0.31, 350, 6200, 0.001);
    rub(0.004, 0.145, 0.23, 110, 810);
    ring(0.002, 0.084, 0.095, 1781, 1270);
    ring(0.007, 0.25, 0.107, 273);
  });
  voice(ctx, strike, out, at, 1);
  // Slightly split bronze modes beat as the bright upper partials fall away.
  const modes = [
    [206.4, 0.104, 7.9, 0.58], [414, 0.168, 7.7, 0.86], [496.3, 0.095, 5.1, 1.24],
    [620.7, 0.047, 3.7, 1.7], [834.3, 0.122, 4.1, 1.11], [1128, 0.043, 2.7, 2.4],
    [1411, 0.036, 2.05, 3.7], [1727, 0.043, 1.6, 4.3], [2196, 0.027, 1.1, 5.8],
    [2864, 0.024, 0.79, 6.2], [3461, 0.019, 0.49, 7.3], [4775, 0.015, 0.26, 9.1]
  ];
  const far = side(ctx, out, -0.48);
  for (const [hz, level, tail, split] of modes) {
    for (const twin of [false, true]) {
      const node = ctx.createOscillator(), amp = ctx.createGain();
      const onset = at + (twin ? 0.022 : between(0.001, 0.004));
      node.frequency.value = hz + (twin ? split : 0);
      amp.gain.setValueAtTime(0, onset);
      amp.gain.linearRampToValueAtTime(level * (twin ? 0.42 : 1), onset + 0.002 + 2.7 / hz);
      amp.gain.exponentialRampToValueAtTime(0.00015, onset + tail - 0.05);
      amp.gain.linearRampToValueAtTime(0, onset + tail);
      node.connect(amp).connect(twin ? far : out);
      node.start(onset);
      node.stop(onset + tail);
    }
  }
}

function scene(ctx, output) {
  const dry = ctx.createGain();
  dry.connect(output);
  // Short filtered reflections from the timber sides. No feedback or long reverb.
  for (const [time, level, pan] of [[0.037, 0.17, -0.69], [0.093, 0.098, 0.81]]) {
    const delay = ctx.createDelay(0.15), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
    delay.delayTime.value = time;
    filter.frequency.value = 2100;
    gain.gain.value = level;
    dry.connect(delay).connect(filter).connect(gain).connect(side(ctx, output, pan));
  }
  const feet = [side(ctx, dry, -0.18), side(ctx, dry, 0.18)];
  const bell = ctx.createGain();
  bell.gain.value = 0.54;
  bell.connect(dry);
  let behind, rearLevel = 1.6;
  try {
    behind = ctx.createPanner();
    behind.panningModel = "HRTF";
    behind.positionX.value = 0.77;
    behind.positionY.value = -0.32;
    behind.positionZ.value = 0.94;
    behind.connect(dry);
  } catch {
    behind = side(ctx, dry, 0.61);
    rearLevel = 1.04;
  }
  shore(ctx, output);
  let stride = 0;
  return {
    step(at) { voice(ctx, foot(ctx, false), feet[stride++ % 2], at, between(0.84, 1.08)); },
    echo(at) { voice(ctx, foot(ctx, true), behind, at, rearLevel); },
    bell(at) { ferryBell(ctx, bell, at); }
  };
}

export function createSound() {
  let ctx, master, sounds, timer;
  let muted = false, active = false, generation = 0;
  const last = { step: -1, echo: -2, bell: -7 };

  function fade() {
    if (!master) return;
    try {
      const open = active && !muted;
      master.gain.setTargetAtTime(open ? 0.93 : 0, ctx.currentTime, open ? 0.027 : 0.008);
    } catch { /* The audio device may already be closed. */ }
  }

  async function start() {
    const token = ++generation;
    clearTimeout(timer);
    try {
      if (!ctx || ctx.state === "closed") {
        const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
        if (!Audio) return false;
        ctx = new Audio();
        sounds = null;
        last.step = -1; last.echo = -2; last.bell = -7;
      }
      await ctx.resume();
      if (token !== generation || ctx.state !== "running") return false;
      if (!sounds) {
        master = ctx.createGain();
        master.gain.value = 0;
        // Linear makeup gain, with a soft ceiling even for simultaneous strikes.
        const guard = ctx.createWaveShaper();
        guard.curve = Float32Array.from({ length: 1025 }, (_, i) => {
          const x = 2.28 * (i / 512 - 1);
          const excess = Math.abs(x) - 0.62;
          return excess < 0 ? x : Math.sign(x) * (0.62 + 0.21 * Math.tanh(excess / 0.21));
        });
        guard.connect(master).connect(ctx.destination);
        sounds = scene(ctx, guard);
      }
      active = true;
      fade();
      return true;
    } catch {
      return false;
    }
  }

  function play(key, gap) {
    try {
      if (!active || muted || ctx.state !== "running") return;
      const t = ctx.currentTime;
      if (t - last[key] < gap) return;
      last[key] = t;
      sounds[key](t + 0.008);
    } catch { /* Gameplay remains available without sound. */ }
  }

  function pause() {
    active = false;
    generation++;
    fade();
    clearTimeout(timer);
    if (ctx) timer = setTimeout(() => {
      try { ctx.suspend().catch(() => {}); } catch { /* Already closed. */ }
    }, 70);
  }

  return {
    start, pause,
    step: () => play("step", 0.16),
    echo: () => play("echo", 1.1),
    bell: () => play("bell", 5.5),
    setMuted(value) { muted = Boolean(value); fade(); }
  };
}
