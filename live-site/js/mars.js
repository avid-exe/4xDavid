const mars = document.querySelector('.collage-item img[alt="Mars"]')?.parentElement;
if (mars) mars.dataset.mars = 'true';

const style = document.createElement('link');
style.rel = 'stylesheet';
style.href = '/css/mars.css';
document.head.append(style);

let down, note;
function postcard() {
  if (note?.open) return;
  if (!note) {
    note = document.createElement('dialog');
    note.className = 'mars-note';
    note.setAttribute('aria-labelledby', 'postcard-title');
    note.setAttribute('aria-describedby', 'postcard-message');
    note.innerHTML = `
      <div class="orbit"><img src="/media/stickers/mars.svg" width="144" height="144" alt=""></div>
      <p class="signal">Ilesa <span aria-hidden="true">→</span> Mars</p>
      <h2 id="postcard-title" tabindex="-1" autofocus>My first night on Mars</h2>
      <p id="postcard-message">I packed the camera. Forgot the tripod. If the stars look a little blurry, now you know why.</p>
      <p class="signed">— David</p>
      <form method="dialog"><button><span aria-hidden="true">←</span> Back to Earth</button></form>`;
    note.addEventListener('close', () => document.dispatchEvent(new Event('mars-close')));
    note.addEventListener('pointerdown', e => {
      if (e.target !== note) return;
      const r = note.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) note.close();
    });
    document.body.append(note);
  }
  note.showModal();
  document.dispatchEvent(new Event('mars-open'));
}
document.addEventListener('pointerdown', e => {
  down = e.isPrimary && e.button === 0 && e.target.closest('[data-mars]') ? e : null;
}, true);
function moved(e) {
  return Math.hypot(e.pageX - down.pageX, e.pageY - down.pageY) >= 6;
}
document.addEventListener('pointermove', e => {
  if (down && e.pointerId === down.pointerId && moved(e)) down = null;
}, true);
document.addEventListener('pointercancel', () => { down = null; }, true);
document.addEventListener('pointerup', e => {
  if (!down || e.pointerId !== down.pointerId) return;
  const tapped = !moved(e) && e.timeStamp - down.timeStamp < 500;
  down = null;
  // Finish the sticker's release and compatibility click before showing the dialog.
  if (tapped) setTimeout(postcard, 0);
}, true);
