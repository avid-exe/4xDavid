const pages = [
  ['H', 'Home', '/'], ['A', 'About', '/about'], ['W', 'Work', '/#work'],
  ['D', 'Design', '/design'], ['R', 'Resume', '/resume'], ['E', 'Email', 'mailto:avid.jys@gmail.com']
];
const menu = document.createElement('dialog');
menu.className = 'jump-menu';
menu.setAttribute('aria-label', 'Keyboard shortcuts');
menu.innerHTML = '<form method="dialog"><span>Jump to</span><button>Close <kbd>Esc</kbd></button></form>';
for (const [key, title, url] of pages) {
  const link = document.createElement('a');
  link.href = url;
  link.innerHTML = title + '<kbd>' + key + '</kbd>';
  link.addEventListener('click', () => menu.close());
  menu.append(link);
}
document.body.append(menu);
const hint = document.createElement('button');
hint.className = 'jump-hint';
hint.textContent = 'Shortcuts (?)';
hint.onclick = () => menu.showModal();
document.querySelector('footer')?.append(hint);
menu.onclick = e => { if (e.target === menu) menu.close(); };
document.addEventListener('keydown', e => {
  if (e.repeat || e.isComposing || e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented ||
      e.target.closest('input,textarea,select,[contenteditable]')) return;
  if (menu.open) {
    const pressed = e.key.toUpperCase();
    const target = pages.find(([key]) => key === (pressed === 'C' ? 'E' : pressed));
    if (target) {
      e.preventDefault();
      menu.close();
      location.assign(target[2]);
    } else if (e.key === '?') menu.close();
  } else if (e.key === '?' && !document.querySelector('dialog[open],.lightbox')) {
    e.preventDefault();
    menu.showModal();
  }
});
