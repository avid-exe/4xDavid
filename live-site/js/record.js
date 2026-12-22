// Repeating beat grid. Each loud onset votes for a position in one beat.
// Circular averaging keeps peaks immediately before and after zero together.
export function beatGrid(bpm) {
  const period = 60000 / bpm;
  const rate = 2 * Math.PI / period;
  let x = 0, y = 0, offset = 0, previous = -Infinity;
  return {
    onset(position) {
      if (position - previous < period * .58) return;
      previous = position;
      x = x * .86 + Math.cos(position * rate);
      y = y * .86 + Math.sin(position * rate);
      if (Math.hypot(x, y) > 2.3) offset = Math.atan2(y, x);
    },
    power(position) {
      const phase = position * rate - offset;
      return ((1 + Math.cos(phase)) / 2) ** 3;
    }
  };
}

export function makeRing(record) {
  const waves = record.querySelectorAll('.record-wave');
  const vinyl = record.querySelector('.vinyl');
  const cover = vinyl.querySelector('img');
  function paintCover() {
    const url = cover.currentSrc;
    if (!cover.hidden && cover.naturalWidth && /^https:\/\/i\.scdn\.co\/image\/[a-z0-9]+$/i.test(url)) {
      record.style.setProperty('--sleeve', 'url("' + url + '")');
    } else {
      record.style.removeProperty('--sleeve');
    }
  }
  cover.addEventListener('load', paintCover);
  cover.addEventListener('error', paintCover);
  paintCover();
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let visible = false, playing = false, seed = 0, song, endTimer, started = 0;
  let grid, tempo;
  let socket, retry, frame, last = 0, peak = 0, floor = 0, ceiling = 0, pulse = 0, lastPacket = -Infinity;

  const bands = new Float32Array(12);
  const hits = new Float32Array(12);
  let spectral = false;

  // Mirror the spectrum, with bass at the bottom and treble at the top.
  function contour(a) {
    const index = Math.abs(Math.atan2(Math.cos(a), Math.sin(a))) * 11 / Math.PI;
    const lo = Math.floor(index);
    const blend = (1 - Math.cos(Math.PI * (index - lo))) / 2;
    return bands[lo] * (1 - blend) + bands[Math.min(11,lo+1)] * blend;
  }

  function draw(time, power, mix) {
    const angle = seed % 17 + time * 0.002;
    vinyl.style.scale = String(1 + 0.06 * power);
    record.style.setProperty('--energy', power.toFixed(2));
    waves.forEach((wave, layer) => {
      const path = [];
      for (let i = 0; i < 64; i++) {
        const a = Math.PI * i / 32;
        const crest = .5 + .31 * Math.sin(a * (4 + seed % 3) + angle + layer * 2)
          + .19 * Math.cos(9 * a - angle * 2 + layer);
        const ambient = power + (layer ? 1.2 + 4.6 * power : 1.6 + 5.5 * power) * crest;
        const level = contour(a + (layer ? .13 : 0));
        const r = 20.7 + ambient * (1 - mix) + mix * (.35 + level * (layer ? 5.3 : 6.8));
        path.push((28 + r * Math.cos(a)).toFixed(2) + 'px ' + (28 + r * Math.sin(a)).toFixed(2) + 'px');
      }
      wave.style.clipPath = 'polygon(' + path.join(',') + ')';
    });
  }

  function tick(now) {
    frame = 0;
    if (now - last >= 30) {
      const elapsed = now - last;
      last = now;
      const age = now - lastPacket;
      const position = now - started;
      const wave = .24 + .76 * grid.power(position);
      const live = Math.min(1, Math.max(0, (800 - age) / 450));
      pulse = Math.max(age < 100 ? peak : 0, pulse * Math.exp(-elapsed / 145));
      const mix = playing && spectral ? live : 0;
      for (let i=0;i<bands.length;i++) {
        bands[i] = Math.max(hits[i], bands[i] * Math.exp(-elapsed / 95));
      }
      hits.fill(0);
      const bass = Math.max(bands[0],bands[1],bands[2]);
      const kick = .75 * bass + .25 * Math.max(...bands);
      const strength = Math.max(wave * (1 - live * (tempo ? .25 : .75)), pulse);
      draw(position, playing ? strength * (1 - mix) + kick * mix : .15 + .45 * wave, mix);
    }
    frame = requestAnimationFrame(tick);
  }

  function connect() {
    const ws = new WebSocket('wss://www.4xdavid.me/api/pulse');
    ws.binaryType = 'arraybuffer';
    socket = ws;
    ws.onmessage = event => {
      if (socket !== ws || ![1,12].includes(event.data.byteLength)) return;
      spectral = event.data.byteLength === 12;
      if (spectral) {
        const levels = new Uint8Array(event.data);
        const now = performance.now();
        if (now - lastPacket > 500) bands.fill(0);
        for (let i=0;i<levels.length;i++) hits[i] = Math.max(hits[i], levels[i] / 255);
        const bass = Math.max(...hits.subarray(0,3));
        if (tempo && bass > .75 && peak < .5) grid.onset(now - started);
        peak = bass;
        lastPacket = now;
        return;
      }
      const level = new Uint8Array(event.data)[0] / 255;
      // Mastered tracks can have just a few steps of variation at the meter.
      // Follow the local range, with a noise floor to keep silence still.
      if (performance.now() - lastPacket > 500) floor = ceiling = level;
      floor = Math.min(level, floor + .04 * (level - floor));
      ceiling = Math.max(level, ceiling + .025 * (level - ceiling));
      const attack = (level - floor) / Math.max(3 / 255, ceiling - floor);
      if (tempo && attack > .65 && peak < .55 && level > .05) grid.onset(performance.now() - started);
      peak = Math.min(1, level * 20) * (.12 + .88 * attack);
      lastPacket = performance.now();
    };
    ws.onclose = () => {
      if (socket !== ws) return;
      socket = null;
      retry = setTimeout(refresh, 3000 + Math.random() * 2000);
    };
  }

  function refresh() {
    clearTimeout(retry);
    record.classList.toggle('active', playing);
    vinyl.classList.toggle('spinning', playing);
    if (song && visible && !document.hidden && !still.matches) {
      if (!frame) frame = requestAnimationFrame(tick);
      if (playing && !socket && window.WebSocket) connect();
      if (!playing && socket) {
        socket.close();
        socket = null;
      }
      return;
    }
    socket?.close();
    socket = null;
    cancelAnimationFrame(frame);
    frame = peak = pulse = floor = ceiling = 0;
    lastPacket = -Infinity;
    record.style.removeProperty('--energy');
    vinyl.style.removeProperty('scale');
    waves.forEach(w => w.style.removeProperty('clip-path'));
  }
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    refresh();
  }).observe(record);
  still.addEventListener('change', refresh);
  document.addEventListener('visibilitychange', refresh);
  return data => {
    clearTimeout(endTimer);
    const now = performance.now();
    const changed = song !== data.songUrl || playing !== !!data.isPlaying;
    const seek = Number.isFinite(data.progressMs) && Math.abs(now - started - data.progressMs) > 250;
    if (changed || seek || Number.isFinite(data.progressMs)) started = now - (data.progressMs || 0);
    playing = !!data.isPlaying;
    if (playing && Number.isFinite(data.progressMs)) {
      endTimer = setTimeout(() => { playing = false; refresh(); }, Math.max(0, data.durationMs - data.progressMs));
    }
    if (changed || seek || tempo !== data.bpm) {
      lastPacket = -Infinity;
      peak = pulse = 0;
      bands.fill(0);
      hits.fill(0);
      if (!data.albumArt || cover.currentSrc !== data.albumArt) record.style.removeProperty('--sleeve');
      song = data.songUrl;
      seed = 0;
      for (const c of song || '') seed = (seed * 31 + c.charCodeAt(0)) >>> 0;
      tempo = data.bpm;
      grid = beatGrid(tempo || 78 + seed % 32);
    }
    refresh();
  };
}
