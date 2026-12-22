// Fixed Ilesa coordinates. No visitor location is collected.
const endpoint = 'https://api.open-meteo.com/v1/forecast?latitude=7.62&longitude=4.74&current=temperature_2m';
export default async function weather(req, res) {
  try {
    const response = await fetch(endpoint, {signal: AbortSignal.timeout(5000)});
    if (!response.ok) throw new Error();
    const {current} = await response.json();
    if (!Number.isFinite(current?.temperature_2m)) throw new Error();
    res.writeHead(200, {
      'Content-Type': 'application/json',
      'Cache-Control': 'public, max-age=300, s-maxage=900, stale-while-revalidate=300'
    });
    res.end(JSON.stringify({celsius: Math.round(current.temperature_2m)}));
  } catch {
    res.writeHead(503, {'Cache-Control':'no-store'}).end();
  }
}
