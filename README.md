# David’s portfolio

[www.4xdavid.me](https://www.4xdavid.me/)

Run `npm ci` from this folder using Node.js 24. The production build uses Sharp to make lightweight WebP previews. The gallery opens the originals at full resolution.

- `npm run dev` serves the site at http://127.0.0.1:4173.
- `npm run check` checks page links, images, fonts, script imports and the design list.
- `npm run build` recreates `dist/` for static hosting. Publish only that folder. The host must resolve extensionless URLs such as `/work/atlas` to their HTML files.

## Where to edit

| Location | Contents |
| --- | --- |
| `live-site/index.html` | Intro, project cards, background and contact |
| `live-site/about.html` | Personal interests, sticker collage and selected artwork |
| `live-site/media/about/` | Posters and covers for the About page. Update the matching links in `about.html`. |
| `live-site/media/audio/` | Sound effects and Low Orbit, the opt-in ambient loop played at 5% gain |
| `live-site/resume.html` | Resume source. Run `python scripts/render-resume.py` on Windows with ReportLab and Arial after editing to refresh `live-site/resume.pdf`. |
| `live-site/work/` | One HTML file per project and the old Volt redirect |
| `live-site/css/` | Base styles in styles.css and portfolio overrides in personal.css |
| `live-site/js/` | Theme initialization, page interactions and animated project cards |
| `live-site/media/design/dd-tech/` | DD-TECH designs. Drop PNG, JPEG or WebP files here and refresh. Rebuild before publishing. |
| `live-site/media/design/freestyle/` | Personal designs for the Design page and homepage reel. |
| `live-site/media/design/photography/` | Photos for the Design page only. |
| `live-site/design.html` | Gallery sections and navigation. Add PNG, JPEG or WebP files to the three folders above, refresh locally and rebuild before publishing. |
| `live-site/media/stickers/` | Sticker artwork. Register new stickers and their placement slots in js/app.js. |
| `live-site/media/` | Project screenshots and other artwork |
| `live-site/icons/`, `fonts/`, `vendor/` | Project logos, local fonts and browser libraries |
| `scripts/` | Local server, build, design discovery and checks |

Keep original designs in the source folder. Anything in `dist/` is replaced on build.

The About me navigation sound uses [Nikovax’s Audio, Popular Sound Effects for Audio Edits](https://youtu.be/jMhJdcNA-1g?t=19), effect #6, Alien Digital Glitch (18.91–21.94 s).

## Spotify

Run npm run dev and open http://127.0.0.1:4173/spotify/setup. Register the exact callback http://127.0.0.1:4173/spotify/callback on your Spotify Web API app. Only the public Client ID goes into the form. Spotify asks for current and recent listening permissions. The local server saves .spotify.local.json outside live-site and dist. Keep this file private. To disconnect, revoke access in Spotify, remove this local file and restart the server.

Static hosting alone cannot run the player API. On Vercel use this repository as the project root, build with npm run build and serve dist with api/now-playing.js. Set SPOTIFY_CLIENT_ID and SPOTIFY_REFRESH_TOKEN privately in the hosting environment using the client_id and refresh_token from your local setup. Repeat authorization when Spotify access expires and update the hosted values. Never commit credentials.

## Optional Spotify pulse on Windows

With the desktop Spotify app playing, run `npm run pulse` from the project root with the .NET 8 SDK installed. Stop with Ctrl+C. No startup task is installed. On supported Windows systems the helper uses process loopback for Spotify alone. It analyzes a rolling 46 ms window in memory and publishes twelve volume levels from bass to treble, about 25 to 35 times per second. No microphone, audio files or audio upload. If process loopback is unavailable it uses Spotify's single output meter. Live frequency levels directly shape the ring. When the feed is missing, the site estimates beats using the track tempo and playback clock. The server sends only the public track ID to [ReccoBeats](https://reccobeats.com/docs/apis/get-audio-features) for BPM. The ring estimates beat positions from tempo and playback time. Live peaks help align the beat and vary its strength. Tracks without tempo data use a decorative pulse between live peaks. Last played uses a softer animation, and reduced motion disables both. Visitors need no software.

Keep a unique random publisher key in the ignored local file `.env.pulse.local` (raw text) and in Vercel Production as `PULSE_SECRET`. Never publish this file. The helper connects only to the production endpoint. The relay is ephemeral. Visitors on another instance may see the playback-clock animation. No levels are stored.
