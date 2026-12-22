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
  let socket, retry, frame, last = 0, peak = 0, floor = 0, ceiling = 0, pulse = 0, lastPacket = -Infinity;

  function draw(time, power) {
    const angle = seed % 17 + time * 0.002;
    vinyl.style.scale = String(1 + 0.06 * power);
    record.style.setProperty('--energy', power.toFixed(2));
    waves.forEach((wave, layer) => {
      const path = [];
      for (let i = 0; i < 64; i++) {
        const a = Math.PI * i / 32;
        const crest = .5 + .31 * Math.sin(a * (4 + seed % 3) + angle + layer * 2)
          + .19 * Math.cos(9 * a - angle * 2 + layer);
        const r = 21 + power + (layer ? 1 + 3.7 * power : 1.5 + 4.5 * power) * crest;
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
      // The playback clock provides decorative motion, not measured beats.
      // Crossfade to it if the desktop meter goes away mid-track.
      const position = (now - started) / 1000;
      const phase = position * (1.15 + (seed % 55) / 100) * Math.PI * 2;
      const wave = .24 + .74 * ((1 + Math.cos(phase)) / 2) ** 2;
      const mix = Math.min(1, Math.max(0, (age - 350) / 450));
      pulse = Math.max(age < 100 ? peak : 0, pulse * Math.exp(-elapsed / 145));
      draw(position * 1000, pulse + (wave - pulse) * mix);
    }
    frame = requestAnimationFrame(tick);
  }

  function connect() {
    const ws = new WebSocket('wss://www.4xdavid.me/api/pulse');
    ws.binaryType = 'arraybuffer';
    socket = ws;
    ws.onmessage = event => {
      if (socket !== ws || event.data.byteLength !== 1) return;
      const level = new Uint8Array(event.data)[0] / 255;
      // Mastered tracks can have just a few steps of variation at the meter.
      // Follow the local range, with a noise floor to keep silence still.
      if (performance.now() - lastPacket > 500) floor = ceiling = level;
      floor = Math.min(level, floor + .04 * (level - floor));
      ceiling = Math.max(level, ceiling + .025 * (level - ceiling));
      const attack = (level - floor) / Math.max(3 / 255, ceiling - floor);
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
    if (playing && visible && !document.hidden && !still.matches) {
      if (!frame) frame = requestAnimationFrame(tick);
      if (!socket && window.WebSocket) connect();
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
    if (!playing || song !== data.songUrl || Number.isFinite(data.progressMs)) {
      started = performance.now() - (data.progressMs || 0);
    }
    playing = !!data.isPlaying;
    if (playing && Number.isFinite(data.progressMs)) {
      endTimer = setTimeout(() => { playing = false; refresh(); }, Math.max(0, data.durationMs - data.progressMs));
    }
    if (song !== data.songUrl) {
      lastPacket = -Infinity;
      if (!data.albumArt || cover.currentSrc !== data.albumArt) record.style.removeProperty('--sleeve');
      song = data.songUrl;
      seed = 0;
      for (const c of song || '') seed = (seed * 31 + c.charCodeAt(0)) >>> 0;
    }
    refresh();
  };
}
