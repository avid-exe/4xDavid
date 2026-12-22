import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {WebSocket} from 'ws';
import {createRelay} from '../api/pulse.js';

test('only a signed-in publisher can broadcast single-byte levels', {timeout:5000}, async t => {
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
  viewer.send(Buffer.from([100]));
  assert.equal((await once(viewer,'close'))[0],1008);
});
