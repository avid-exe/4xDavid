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
    return {isPlaying:!!playing, title:track.name, artist:track.artists.map(a=>a.name).join(', '),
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
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Content-Type','application/json');
  res.end(JSON.stringify(await player()));
}
