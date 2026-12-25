// Ordered dither on a low-resolution canvas. Only the top of the page moves.
const sky = document.createElement('div');
sky.className = 'paper-sky';
sky.setAttribute('aria-hidden','true');
const canvas = document.createElement('canvas');
sky.append(canvas);
document.body.prepend(sky);
const ctx = canvas.getContext('2d');
const root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const fine = matchMedia('(hover:hover) and (pointer:fine) and (min-width:641px)');
const matrix = [0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];
let frame, timer, visible = false, scale, profile, pixels, shades;
let mouseX = 0, mouseY = 0, hover = false, lens = 0;

function resize() {
  profile = root.dataset.look === 'profile';
  scale = Math.max(profile ? 2 : 3, sky.clientWidth / 1000);
  canvas.width = Math.ceil(sky.clientWidth / scale);
  canvas.height = Math.ceil(sky.clientHeight / scale);
  pixels = ctx.createImageData(canvas.width, canvas.height);
  // Resolve the current avatar colours once per theme or size change.
  const css = getComputedStyle(root);
  const colors = profile
    ? [css.getPropertyValue('--text'),css.getPropertyValue('--cape'),css.getPropertyValue('--gold')]
    : [css.getPropertyValue('--profile-accent') || '#f56464'];
  colors.forEach((color,x) => {
    ctx.fillStyle = color.trim();
    ctx.fillRect(x,0,1,1);
  });
  shades = ctx.getImageData(0,0,colors.length,1).data;
  lens = 0;
  sync();
}

function paint(now) {
  const time = reduced.matches ? 0 : now * .00022;
  const w = canvas.width, h = canvas.height;
  const data = pixels.data;
  lens += ((hover && fine.matches && !reduced.matches ? 1 : 0) - lens) * .36;
  // Sample rolling contours once per small tile, then interpolate between them.
  const tile = 12, count = Math.ceil(w/tile)+1;
  const field = new Float32Array(count * (Math.ceil(h/tile)+1));
  for (let i=0; i<field.length; i++) {
    const x = (i%count)*tile*scale/85, y = Math.floor(i/count)*tile*scale/85;
    field[i] = .29 + .16*Math.sin(x + 1.6*Math.cos(y+time) + time)
      + .12*Math.cos(2.2*y - x*.6 - time) + .09*Math.sin(2.6*x + y*1.7 + time);
  }
  for (let y=0; y<h; y++) {
    const dy = y*scale - mouseY, fy = (y%tile)/tile;
    const row = Math.floor(y/tile)*count;
    for (let x=0; x<w; x++) {
      const at = row + Math.floor(x/tile), fx = (x%tile)/tile;
      const left = field[at]*(1-fy) + field[at+count]*fy;
      const right = field[at+1]*(1-fy) + field[at+count+1]*fy;
      let density = left + (right-left)*fx;
      const dx = x*scale - mouseX;
      if (lens>.01 && Math.abs(dx)<150 && Math.abs(dy)<150) {
        const radius = Math.sqrt(dx*dx+dy*dy);
        density += lens*Math.max(0,1-radius/150)*(.23+.36*Math.cos(radius*.19-now*.006));
      }
      const offset = (y*w+x)*4;
      if (density*16 < matrix[(y%4)*4+x%4]+.5) {
        data[offset+3] = 0;
        continue;
      }
      const color = x < w/2 ? 4 : 8;
      const mix = profile ? Math.max(0,Math.min(1,(density-.37)*3,Math.abs(x/w-.5)*5)) : 0;
      for (let c=0;c<3;c++) {
        data[offset+c] = mix ? shades[c]*(1-mix) + shades[color+c]*mix : shades[c];
      }
      data[offset+3] = profile ? 96 : 75;
    }
  }
  ctx.putImageData(pixels,0,0);
  if (visible && !document.hidden && !reduced.matches) {
    timer = setTimeout(() => { frame = requestAnimationFrame(paint); }, lens>.01 ? 35 : 72);
  }
}
function sync() {
  cancelAnimationFrame(frame);
  clearTimeout(timer);
  if (visible && !document.hidden && pixels) paint(performance.now());
}
new ResizeObserver(resize).observe(sky);
new MutationObserver(resize).observe(root,{attributes:true,attributeFilter:['data-look','style']});
new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting;
  if (!visible) hover = false;
  sync();
}).observe(sky);
document.addEventListener('visibilitychange',sync);
reduced.addEventListener('change',resize);
window.addEventListener('pointermove',e => {
  if (!visible || !fine.matches || reduced.matches) return;
  mouseX = e.pageX;
  mouseY = e.pageY;
  hover = mouseY < sky.clientHeight*.55;
},{passive:true});
root.addEventListener('pointerleave',() => { hover = false; });
