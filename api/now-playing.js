const tokenURL = 'https://accounts.spotify.com/api/token';
export async function exchange(fields) {
  const response = await fetch(tokenURL, {
    method:'POST', body:new URLSearchParams(fields), signal:AbortSignal.timeout(8000)
  });
  if (!response.ok) throw new Error('Spotify authorization failed');
  return response.json();
}

export function createPlayer(credentials, save) {
  let token, expires = 0, next = 0, cached, pending, measuredAt;
  // Only the public track ID goes to the tempo catalog. Cache misses too.
  let lookup;
  async function tempo(id) {
    if (!/^[a-zA-Z0-9]{22}$/.test(id)) return;
    if (lookup?.id === id && lookup.until > Date.now()) return lookup.bpm;
    lookup = {id, until:Date.now() + 60000};
    try {
      const res = await fetch('https://api.reccobeats.com/v1/audio-features?ids=' + id,
        {signal:AbortSignal.timeout(1800)});
      if (!res.ok) return;
      const {content} = await res.json();
      const bpm = content?.find(item => item.href === 'https://open.spotify.com/track/' + id)?.tempo;
      lookup.until = Date.now() + 3600000;
      if (Number.isFinite(bpm) && bpm >= 30 && bpm <= 300) lookup.bpm = bpm;
      return lookup.bpm;
    } catch { return undefined; }
  }
  async function read(path) {
    const response = await fetch('https://api.spotify.com/v1/me/player/' + path, {
      headers:{Authorization:'Bearer ' + token}, signal:AbortSignal.timeout(6000)
    });
    if (response.status === 204) return null;
    if (response.status === 401) expires = 0;
    if (response.status === 429) next = Date.now() + 1000 * (Number(response.headers.get('retry-after')) || 60);
    if (!response.ok) throw new Error('Playback unavailable');
    return response.json();
  }
  async function update() {
    const {client_id,refresh_token} = credentials;
    if (!client_id || !refresh_token) return {status:'unlinked'};
    if (Date.now() >= expires) {
      const fresh = await exchange({grant_type:'refresh_token',client_id,refresh_token});
      token = fresh.access_token;
      expires = Date.now() + (fresh.expires_in - 60) * 1000;
      if (fresh.refresh_token && fresh.refresh_token !== refresh_token) {
        credentials.refresh_token = fresh.refresh_token;
        if (save) await save(credentials);
      }
    }
    const current = await read('currently-playing');
    measuredAt = Date.now();
    const playing = current?.is_playing && current.item?.type === 'track';
    const track = playing ? current.item : (await read('recently-played?limit=1'))?.items?.[0]?.track;
    if (!track?.id || track.is_local) return {status:'empty'};
    const bpm = await tempo(track.id);
    if (playing && Number.isFinite(current.progress_ms) && Number.isFinite(track.duration_ms)) {
      next = Math.min(next, measuredAt + Math.max(1000, track.duration_ms - current.progress_ms));
    }
    return {isPlaying:!!playing, title:track.name, artist:track.artists.map(a=>a.name).join(', '),
      ...(bpm ? {bpm} : {}),
      ...(playing && Number.isFinite(current.progress_ms) && Number.isFinite(track.duration_ms)
        ? {progressMs:current.progress_ms, durationMs:track.duration_ms} : {}),
      albumArt:track.album?.images?.at(-1)?.url, songUrl:'https://open.spotify.com/track/'+encodeURIComponent(track.id)};
  }
  async function snapshot() {
    if (pending) return pending;
    if (Date.now() < next) return cached;
    next = Date.now()+15000;
    pending = update().catch(()=>{
      next = Math.max(next,Date.now()+30000);
      return {status:'unavailable'};
    }).then(data => cached=data).finally(()=>{ pending=null; });
    return pending;
  }
  return async () => {
    const data = await snapshot();
    if (data.progressMs == null) return data;
    const elapsed = Math.max(0, Date.now() - measuredAt);
    return {...data, progressMs:Math.min(data.durationMs, data.progressMs + elapsed)};
  };
}

const player = createPlayer({client_id:process.env.SPOTIFY_CLIENT_ID,refresh_token:process.env.SPOTIFY_REFRESH_TOKEN});
export default async function handler(req,res) {
  const before = Date.now();
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Content-Type','application/json');
  const data = await player();
  res.setHeader('Server-Timing', 'player;dur=' + (Date.now() - before));
  res.end(JSON.stringify(data));
}
