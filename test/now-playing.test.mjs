import test from 'node:test';
import assert from 'node:assert/strict';
import {createPlayer} from '../api/now-playing.js';

const track = {
  type: 'track', id: 'example', name: 'Low Orbit',
  artists: [{name: 'David'}], album: {images: [{url: 'large'}, {url: 'small'}]}
};

function setup(t, ...responses) {
  const token = Response.json({access_token: 'mock', expires_in: 3600});
  const queue = [token, ...responses];
  const calls = [];
  t.mock.method(globalThis, 'fetch', async url => {
    calls.push(url);
    return queue.shift();
  });
  const player = createPlayer({client_id: 'example', refresh_token: 'mock'});
  return {player, calls};
}

test('an unlinked player makes no requests', async t => {
  const {calls} = setup(t);
  assert.deepEqual(await createPlayer({})(), {status: 'unlinked'});
  assert.equal(calls.length, 0);
});

test('simultaneous visitors share the current track request and cache', async t => {
  const {player, calls} = setup(t, Response.json({is_playing: true, item: track}));
  const [first, second] = await Promise.all([player(), player()]);
  assert.deepEqual(first, {
    isPlaying: true, title: 'Low Orbit', artist: 'David', albumArt: 'small',
    songUrl: 'https://open.spotify.com/track/example'
  });
  assert.deepEqual(second, first);
  assert.deepEqual(await player(), first);
  assert.equal(calls.length, 2);
});

test('idle playback falls back to the latest track', async t => {
  const {player, calls} = setup(t, new Response(null, {status: 204}),
    Response.json({items: [{track}]}));
  const result = await player();
  assert.equal(result.title, track.name);
  assert.equal(result.isPlaying, false);
  assert.match(calls[2], /recently-played\?limit=1$/);
});

test('the cached position advances without passing the track end', async t => {
  let now = 10000;
  t.mock.method(Date, 'now', () => now);
  const {player, calls} = setup(t, Response.json({
    is_playing: true, progress_ms: 90000, item: {...track, duration_ms: 100000}
  }));
  assert.equal((await player()).progressMs, 90000);
  now += 4000;
  assert.equal((await player()).progressMs, 94000);
  now += 7000;
  assert.equal((await player()).progressMs, 100000);
  assert.equal(calls.length, 2);
});

test('rate limiting returns a safe status without retrying immediately', async t => {
  const {player, calls} = setup(t, new Response(null, {status: 429, headers: {'retry-after': '60'}}));
  assert.deepEqual(await player(), {status: 'unavailable'});
  assert.deepEqual(await player(), {status: 'unavailable'});
  assert.equal(calls.length, 2);
});
