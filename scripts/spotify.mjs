import {randomBytes,createHash} from 'node:crypto';
import {readFile,writeFile,rename} from 'node:fs/promises';
import {createPlayer,exchange} from '../api/now-playing.js';
const origin='http://127.0.0.1:4173';
const redirect_uri=origin+'/spotify/callback';
const file='.spotify.local.json';
const random=()=>randomBytes(32).toString('base64url');
async function save(data){
  await writeFile(file+'.tmp',JSON.stringify(data),{mode:0o600});
  await rename(file+'.tmp',file);
}
let credentials = JSON.parse(await readFile(file,'utf8').catch(e=>{
  if(e.code!=='ENOENT') throw e;
  return '{}';
}));
let player=createPlayer(credentials,save);
let pending;
export async function spotify(req,res){
  const url=new URL(req.url,origin);
  res.setHeader('Cache-Control','no-store');
  if(url.pathname==='/api/now-playing'){
    res.setHeader('Content-Type','application/json');
    return res.end(JSON.stringify(await player()));
  }
  // Chrome sends a null Origin on form posts under no-referrer.
  res.setHeader('Referrer-Policy',url.pathname==='/spotify/setup' && req.method==='GET' ? 'same-origin' : 'no-referrer');
  res.setHeader('Content-Security-Policy',"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'");
  res.setHeader('Content-Type','text/html; charset=utf-8');
  if(req.headers.host!==new URL(origin).host) return res.writeHead(403).end();
  function page(body){
    res.end(`<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><title>Spotify · David</title><style>html{color-scheme:light dark}body{max-width:510px;margin:10vh auto;padding:20px;font:16px/1.6 system-ui}code,input{display:block;padding:10px;border:1px solid #8886;border-radius:6px;overflow-wrap:anywhere}input{width:100%;box-sizing:border-box}button{margin-top:18px;border:0;background:#1ed760;color:black;padding:12px 20px;border-radius:30px;font-weight:bold}</style>${body}`);
  }
  if(url.pathname==='/spotify/setup' && req.method==='GET'){
    return page(`<h1>Connect Spotify</h1><p>Use your Premium account to create a Web API app in the <a href="https://developer.spotify.com/dashboard" target="_blank" rel="noopener">Spotify dashboard</a>.</p><p>Register this exact redirect URI</p><code>${redirect_uri}</code><p>After you approve, visitors can see your current or most recent track, artist and cover. This only requests read access.</p><form method="post"><label>Public Client ID<input required name="id" pattern="[a-zA-Z0-9]{32}" autocomplete="off"></label><button>Continue to Spotify</button></form>`);
  }
  if(url.pathname==='/spotify/setup' && req.method==='POST' && req.headers.origin===origin){
    let body='';
    for await(const chunk of req){body+=chunk;if(body.length>512)return res.writeHead(413).end();}
    const client_id=new URLSearchParams(body).get('id');
    if(!/^[a-zA-Z0-9]{32}$/.test(client_id))return res.writeHead(400).end('Invalid Client ID');
    const state=random(), code_verifier=random();
    pending={state,code_verifier,client_id,until:Date.now()+600000};
    const params=new URLSearchParams({client_id,redirect_uri,state,response_type:'code',
      scope:'user-read-currently-playing user-read-recently-played',code_challenge_method:'S256',
      code_challenge:createHash('sha256').update(code_verifier).digest('base64url')});
    return res.writeHead(303,{'Set-Cookie':'spotify_state='+state+'; HttpOnly; SameSite=Lax; Path=/spotify; Max-Age=600',Location:'https://accounts.spotify.com/authorize?'+params}).end();
  }
  if(url.pathname==='/spotify/callback' && pending && pending.until>Date.now() &&
      url.searchParams.get('state')===pending.state && req.headers.cookie?.split('; ').includes('spotify_state='+pending.state)){
    const {code_verifier,client_id}=pending;
    pending=null;
    try{
      const code=url.searchParams.get('code');
      if(!code) throw new Error();
      const {refresh_token}=await exchange({grant_type:'authorization_code',code,client_id,redirect_uri,code_verifier});
      if(!refresh_token)throw new Error();
      await save({client_id,refresh_token});
      player=createPlayer({client_id,refresh_token},save);
      return res.writeHead(303,{Location:'/#connect'}).end();
    }catch{}
  }
  page('<p>Spotify was not connected. <a href="/spotify/setup">Try again</a></p>');
}
