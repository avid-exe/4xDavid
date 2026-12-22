import test from 'node:test';
import assert from 'node:assert/strict';
import {makeRing} from '../live-site/js/record.js';

test('the ring animates without a helper, follows live peaks and settles on pause', t => {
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
  const song={songUrl:'test',isPlaying:true};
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
  render({...song,isPlaying:false});
  assert.equal(frame,null);
  assert.equal(energy,undefined);
});
