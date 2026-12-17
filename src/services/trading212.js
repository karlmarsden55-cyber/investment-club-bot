// Read-only connection checks. No order-placement endpoints are implemented.
const BASE_URL = 'https://live.trading212.com/api/v0';
const ENDPOINTS = {
  orders: '/equity/history/orders?limit=1',
  dividends: '/equity/history/dividends?limit=1',
  transactions: '/equity/history/transactions?limit=1',
  instruments: '/equity/metadata/instruments'
};
async function testConnection(fetchImpl = fetch, env = process.env) {
  if (!env.T212_API_KEY || !env.T212_API_SECRET) throw new Error('Trading 212 credentials not configured.');
  if ((env.T212_BASE_URL || BASE_URL).replace(/\/$/, '') !== BASE_URL) throw new Error('Unexpected Trading 212 base URL.');
  const authorization = 'Basic ' + Buffer.from(`${env.T212_API_KEY}:${env.T212_API_SECRET}`).toString('base64');
  const results = [];
  for (const [name, path] of Object.entries(ENDPOINTS)) {
    try {
      const response = await fetchImpl(BASE_URL + path, {method: 'GET', headers: {Authorization: authorization, Accept: 'application/json'}, redirect: 'error', signal: AbortSignal.timeout(12000)});
      // Never log or return private account data or response bodies.
      if (response.ok) {
        const data = await response.json();
        results.push({name, status: (name === 'instruments' ? Array.isArray(data) : Array.isArray(data?.items)) ? 'OK' : 'Unexpected response format'});
      } else {
        results.push({name, status: `HTTP ${response.status}`});
        if (response.body) await response.body.cancel().catch(() => {});
      }
    } catch { results.push({name, status: 'Connection error or timeout'}); }
  }
  return results;
}
module.exports = { testConnection };
