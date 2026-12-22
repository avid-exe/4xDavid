const mars = document.querySelector('.collage-item img[alt="Mars"]')?.parentElement;
if (mars) mars.dataset.mars = 'true';
let down;
function postcard() {
  let note = document.querySelector('.mars-note');
  if (!note) {
    const style = document.createElement('link');
    style.rel = 'stylesheet';
    style.href = '/css/mars.css';
    document.head.append(style);
    note = document.createElement('dialog');
    note.className = 'mars-note';
    note.setAttribute('aria-labelledby','postcard-title');
    note.innerHTML = '<div class="orbit"><img src="/media/stickers/mars.svg" alt=""></div>' +
      '<p class="signal">Ilesa → Mars</p><h2 id="postcard-title">A postcard from my first night on Mars</h2>' +
      '<p>I packed the camera. Forgot the tripod. If the stars look a little blurry, now you know why.</p>' +
      '<p>— David</p><form method="dialog"><button>Back to Earth</button></form>';
    note.onclick = e => { if (e.target === note) note.close(); };
    document.body.append(note);
  }
  note.showModal();
}
document.addEventListener('pointerdown', e => {
  down = e.target.closest('[data-mars]') && e.button === 0 ? e : null;
}, true);
document.addEventListener('pointerup', e => {
  if (down && down.pointerId === e.pointerId && Math.hypot(e.pageX-down.pageX,e.pageY-down.pageY)<6) {
    setTimeout(postcard, 0);
  }
  down = null;
}, true);
