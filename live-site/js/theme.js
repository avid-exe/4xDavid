(() => {
  const root = document.documentElement;
  // Reserve the first-visit sound notice before the stylesheets load.
  let firstVisit = true;
  try {
    firstVisit = !localStorage.getItem('audio') && localStorage.getItem('soundNote3') !== 'seen';
  } catch {}
  root.classList.toggle('note', firstVisit || new URLSearchParams(location.search).has('note'));
  const key = 'david-theme';
  const looks = ['light', 'profile', 'dark'];
  const system = matchMedia('(prefers-color-scheme: dark)');
  let preference, frame;
  // Sample locally once per page. Group nearby hues and ignore shadows and grey pixels.
  function sampleAvatar() {
    const avatar = document.querySelector('.profile-avatar') || new Image();
    if (!avatar.src) avatar.src = document.querySelector('meta[property="og:image"]')?.content.replace(/^https?:\/\/[^/]+/, '') || '';
    avatar.decode().then(() => {
      const ctx = document.createElement('canvas').getContext('2d');
      ctx.drawImage(avatar, 0, 0, 40, 40);
      const pixels = ctx.getImageData(0, 0, 40, 40).data;
      const bins = Array(24).fill(0);
      for (let i = 0; i < pixels.length; i += 4) {
        const r = pixels[i], g = pixels[i+1], b = pixels[i+2];
        const high = Math.max(r,g,b), delta = high - Math.min(r,g,b);
        if (pixels[i+3] < 128 || high < 55 || delta < 24) continue;
        const hue = high === r ? (g-b)/delta : high === g ? 2+(b-r)/delta : 4+(r-g)/delta;
        bins[(Math.round(hue*4)+24)%24] += delta * delta;
      }
      const top = Math.max(...bins);
      const hue = bins.indexOf(top)*15;
      // Keep the avatar's strongest hue on the page, darkened for light text.
      const palette = [
        `hsl(${hue} ${top ? 77 : 0}% ${top && (hue <= 15 || hue >= 345) ? 22 : 19}%)`,
        `hsl(${hue} ${top ? 90 : 0}% 68%)`,
        `hsl(${(hue+46)%360} ${top ? 100 : 0}% 70%)`
      ];
      setPalette(palette);
      try { localStorage.setItem('david-palette-v3', JSON.stringify(palette)); } catch {}
    }).catch(() => {}); // The built-in palette also works when offline.
  }
  function setPalette(colors) {
    ['page','accent','highlight'].forEach((name,i) => {
      if (CSS.supports('color',colors[i])) root.style.setProperty('--profile-'+name,colors[i]);
    });
  }
  try { setPalette(JSON.parse(localStorage.getItem('david-palette-v3') || '[]')); } catch {}
  function apply() {
    const look = looks.includes(preference) ? preference : system.matches ? 'dark' : 'light';
    if (root.dataset.look !== look) {
      root.classList.add('theme-changing');
      root.dataset.look = look;
      root.dataset.theme = look === 'light' ? 'light' : 'dark';
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(() => root.classList.remove('theme-changing'));
      });
    }
    const button = document.querySelector('.theme-toggle');
    if (button) {
      const next = looks[(looks.indexOf(look)+1)%looks.length];
      const names = {light:'Paper', profile:'Profile', dark:'Night'};
      button.title = 'Look: ' + names[look];
      button.setAttribute('aria-label', names[look] + ' theme. Switch to ' + names[next]);
    }
  }
  function sync() {
    try { preference = localStorage.getItem(key); } catch {}
    apply();
  }
  sync();
  addEventListener('pageshow', sync);
  addEventListener('storage', e => { if (!e.key || e.key === key) sync(); });
  system.addEventListener('change', apply);
  document.addEventListener('DOMContentLoaded', () => {
    apply();
    sampleAvatar();
    import('/js/sky.js').catch(() => {});
    document.querySelector('.theme-toggle')?.addEventListener('click', () => {
      preference = looks[(looks.indexOf(root.dataset.look)+1)%looks.length];
      try { localStorage.setItem(key, preference); } catch {}
      apply();
    });
  });
})();
