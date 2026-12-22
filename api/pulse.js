import http from 'node:http';
import {WebSocketServer} from 'ws';

export function createRelay(secret) {
  const server = http.createServer((req, res) => res.writeHead(426).end());
  const hub = new WebSocketServer({server, maxPayload: 1, perMessageDeflate: false});
  let publisher;
  hub.on('connection', (socket, req) => {
    if (req.headers.authorization) {
      if (!secret || req.headers.authorization !== 'Bearer ' + secret) {
        socket.close(1008);
        return;
      }
      publisher?.close(1000);
      publisher = socket;
      socket.on('close', () => { if (publisher === socket) publisher = undefined; });
      socket.on('message', (bytes, binary) => {
        if (publisher !== socket || !binary || bytes.length !== 1) return socket.close(1008);
        for (const peer of hub.clients) {
          if (peer !== publisher && peer.readyState === 1 && !peer.bufferedAmount) peer.send(bytes);
        }
      });
      socket.send('ready');
    } else {
      if (req.headers.origin !== 'https://www.4xdavid.me') return socket.close(1008);
      socket.on('message', () => socket.close(1008));
    }
  });
  return server;
}

export default createRelay(process.env.PULSE_SECRET);
