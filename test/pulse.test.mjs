import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {WebSocket} from 'ws';
import {createRelay} from '../api/pulse.js';

test('only a signed-in publisher can broadcast volume and 12-band levels', {timeout:5000}, async t => {
  const server = createRelay('test-only');
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  const clients = [];
  t.after(() => { clients.forEach(client => client.terminate()); server.close(); });
  function connect(token) {
    const client = new WebSocket('ws://127.0.0.1:' + server.address().port, {
      origin: 'https://www.4xdavid.me',
      headers: token ? {Authorization:'Bearer '+token} : {}
    });
    clients.push(client);
    return client;
  }
  assert.equal((await once(connect('wrong'),'close'))[0],1008);
  const viewer = connect();
  await once(viewer,'open');
  const source = connect('test-only');
  assert.equal(String((await once(source,'message'))[0]), 'ready');
  source.send(Buffer.from([159]));
  assert.deepEqual((await once(viewer,'message'))[0], Buffer.from([159]));
  const bands = Buffer.from([255,121,98,35,0,20,120,220,230,210,90,14]);
  source.send(bands);
  assert.deepEqual((await once(viewer,'message'))[0], bands);
  source.send(Buffer.alloc(2));
  assert.equal((await once(source,'close'))[0],1008);
  viewer.send(Buffer.from([100]));
  assert.equal((await once(viewer,'close'))[0],1008);
});
