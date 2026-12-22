export function makeRing(record) {
  const waves = record.querySelectorAll('.record-wave');
  const vinyl = record.querySelector('.vinyl');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let visible = false, playing = false, seed = 0, song, endTimer;
  let socket, retry, frame, last = 0, peak = 0, floor = 0, ceiling = 0, pulse = 0, lastPacket = 0;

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
      if (now - lastPacket > 100) peak = 0;
      pulse = Math.max(peak, pulse * Math.exp(-elapsed / 145));
      draw(now, pulse);
    }
    if (pulse > .01 || peak > .01) frame = requestAnimationFrame(tick);
    else draw(0, 0);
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
      if (!frame && peak > .01) frame = requestAnimationFrame(tick);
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
      if (!socket) connect();
      return;
    }
    socket?.close();
    socket = null;
    cancelAnimationFrame(frame);
    frame = peak = pulse = floor = ceiling = 0;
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
    playing = !!data.isPlaying;
    if (playing && Number.isFinite(data.progressMs)) {
      endTimer = setTimeout(() => { playing = false; refresh(); }, Math.max(0, data.durationMs - data.progressMs));
    }
    if (song !== data.songUrl) {
      song = data.songUrl;
      seed = 0;
      for (const c of song || '') seed = (seed * 31 + c.charCodeAt(0)) >>> 0;
    }
    refresh();
  };
}
