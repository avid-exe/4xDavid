import test from 'node:test';
import assert from 'node:assert/strict';
import {makeRing, beatGrid} from '../live-site/js/record.js';

test('120 BPM repeats every 500 ms and follows a consistent off-grid attack', () => {
  const grid = beatGrid(120);
  assert.equal(grid.power(500), 1);
  assert.equal(grid.power(750), 0);
  for (const t of [125,625,1125,1625]) grid.onset(t);
  assert.ok(grid.power(2125) > .99);
  assert.ok(grid.power(2375) < .01);
});

test('the ring follows live peaks and keeps softer motion for the last song', t => {
  let frame, meter, visible, energy, motion;
  const style = {
    setProperty(key, value) { if (key === '--energy') energy = Number(value); },
    removeProperty(key) { if (key === '--energy') energy = undefined; }
  };
  const stub = {style, classList:{toggle(){}}, addEventListener(){}, querySelector(){return stub;},
    querySelectorAll(){return [stub,stub];}};
  const globals = {
    window:{WebSocket:true}, document:stub,
    matchMedia:()=>({matches:false,addEventListener(_,cb){motion=cb;}}),
    IntersectionObserver:class {constructor(fn){visible=fn;} observe(){}},
    WebSocket:class {constructor(){meter=this;} close(){}},
    requestAnimationFrame:fn=>{frame=fn;return 1;}, cancelAnimationFrame:()=>{frame=null;}
  };
  Object.assign(globalThis,globals);
  t.after(()=>{ for(const key in globals) delete globalThis[key]; });
  let now=10000;
  t.mock.method(performance,'now',()=>now);
  const render=makeRing(stub);
  const song={songUrl:'test',isPlaying:true,bpm:120};
  render(song);
  visible([{isIntersecting:true}]);
  frame(now);
  const first=energy;
  frame(now+=200);
  assert.notEqual(energy,first);
  for(const level of [12,230]) meter.onmessage({data:Uint8Array.of(level).buffer});
  frame(now+=40);
  assert.equal(energy,1);
  frame(now+=1000);
  assert.ok(energy>=.24 && energy<1);
  const spectrum = new Uint8Array(12);
  spectrum[0]=255;
  meter.onmessage({data:spectrum.buffer});
  frame(now+=40);
  assert.equal(energy,1);
  const bassPath=style.clipPath;
  spectrum.fill(0);
  spectrum[11]=255;
  meter.onmessage({data:spectrum.buffer});
  frame(now+=200);
  assert.notEqual(style.clipPath,bassPath);
  assert.ok(energy<.4);
  spectrum.fill(0);
  meter.onmessage({data:spectrum.buffer});
  frame(now+=300);
  assert.ok(energy<.03);
  render({...song,isPlaying:false});
  frame(now+=500);
  assert.ok(energy>0 && energy<.7);
  render({});
  assert.equal(frame,null);
  assert.equal(energy,undefined);
});
