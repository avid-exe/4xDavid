(() => {
  const root = document.documentElement;
  // Reserve the first-visit sound notice before the stylesheets load.
  let firstVisit = true;
  try {
    firstVisit = !localStorage.getItem('audio') && localStorage.getItem('soundNote3') !== 'seen';
  } catch {}
  root.classList.toggle('note', firstVisit || new URLSearchParams(location.search).has('note'));
  const key = 'david-theme';
  const system = matchMedia('(prefers-color-scheme: dark)');
  let preference, frame;
  function apply() {
    const dark = preference ? preference === 'dark' : system.matches;
    const next = dark ? 'dark' : 'light';
    if (root.dataset.theme !== next) {
      root.classList.add('theme-changing');
      root.dataset.theme = next;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(() => root.classList.remove('theme-changing'));
      });
    }
    const button = document.querySelector('.theme-toggle');
    if (button) {
      button.title = dark ? 'Switch to light mode' : 'Switch to dark mode';
      button.setAttribute('aria-label', button.title);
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
    document.querySelector('.theme-toggle')?.addEventListener('click', () => {
      preference = root.dataset.theme === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem(key, preference); } catch {}
      apply();
    });
  });
})();
