// Phase 2A: read-only preview. No orders, ledger writes, or automatic approvals.
const { weekOf } = require('./nominations');
const BASE = 'https://live.trading212.com';
const PATH = '/api/v0/equity/history/orders';
const MAX_PAGES = 5;
function validatePageURL(value) {
  const url = new URL(value, BASE);
  if (url.origin !== BASE || url.pathname !== PATH || url.username || url.password || url.hash) throw new Error('Unexpected pagination URL');
  return url.href;
}
async function fetchOrderPreview(fetchImpl = fetch, env = process.env) {
  if (!env.T212_API_KEY || !env.T212_API_SECRET) throw new Error('Credentials missing');
  if ((env.T212_BASE_URL || BASE + '/api/v0').replace(/\/$/, '') !== BASE + '/api/v0') throw new Error('Unexpected base URL');
  const auth = 'Basic ' + Buffer.from(`${env.T212_API_KEY}:${env.T212_API_SECRET}`).toString('base64');
  let next = PATH + '?limit=50';
  const seen = new Set(), items = [];
  for (let page = 0; next && page < MAX_PAGES; page++) {
    const url = validatePageURL(next);
    if (seen.has(url)) throw new Error('Pagination loop');
    seen.add(url);
    const response = await fetchImpl(url,{method:'GET',headers:{Authorization:auth,Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(12000)});
    if (!response.ok) {
      if (response.body) await response.body.cancel().catch(()=>{});
      throw new Error(`Trading 212 HTTP ${response.status}`);
    }
    const body = await response.json();
    if (!Array.isArray(body?.items) || (body.nextPagePath != null && typeof body.nextPagePath !== 'string')) throw new Error('Unexpected orders response');
    items.push(...body.items);
    next = body.nextPagePath || null;
  }
  return {items, pages:seen.size, capped:Boolean(next)};
}
function clean(value, max=70) {
  return String(value ?? '').replace(/[^A-Za-z0-9 ._:/+\-]/g,'').slice(0,max);
}
// This is only a ticker hint, not proof of exchange or ISIN identity.
function tickerHint(raw, ticker) {
  raw = String(raw || ''); ticker = String(ticker || '').toUpperCase();
  if (!ticker) return false;
  if (raw.toUpperCase() === ticker) return true;
  // Current and older T212 identifiers: ABC_US_EQ and ABCl_EQ, respectively.
  const modern = raw.match(/^(.+?)_[A-Za-z0-9]+_(?:EQ|ETF)$/i);
  if (modern && modern[1].toUpperCase() === ticker) return true;
  const legacy = raw.match(/^(.+?)[a-z]_EQ$/);
  return Boolean(legacy && legacy[1].toUpperCase() === ticker);
}
function normalizeBuy(item) {
  const o = item?.order, f = item?.fill;
  if (o?.side !== 'BUY' || o?.status !== 'FILLED' || o?.type !== 'MARKET' || f?.type !== 'TRADE') return null;
  const ticker = o.instrument?.ticker || o.ticker;
  const time = Date.parse(f.filledAt), net = f.walletImpact?.netValue;
  if (typeof ticker !== 'string' || !Number.isFinite(time) || typeof net !== 'number' || !Number.isFinite(net) || net === 0 || f.walletImpact?.currency !== 'GBP' || typeof f.quantity !== 'number' || !(f.quantity > 0)) return null;
  return {ticker, isin: o.instrument?.isin || '', time, amount:Math.abs(net), quantity:f.quantity};
}
function buildPreview(items, nominations) {
  const buys = items.map(normalizeBuy).filter(Boolean);
  const pending = nominations.filter(n=>n.status==='pending');
  const groups = pending.map(n=> {
    const candidates = buys.filter(b=>tickerHint(b.ticker,n.ticker) && weekOf(new Date(b.time)) === n.week).map(b=>({...b, amountClose: Math.abs(Math.round(b.amount*100)-Math.round(n.amount*100)) <= 5, beforeNomination: b.time < Date.parse(n.createdAt)}));
    return {nomination:n,candidates};
  });
  return {buyCount:buys.length, pendingCount:pending.length, groups};
}
function formatPreview(result, preview) {
  let lines=['**Trading 212 — private sync preview**',`Retrieved ${result.items.length} history entries across ${result.pages} page(s).`,`${preview.buyCount} eligible GBP filled market-buy entries; ${preview.pendingCount} pending nominations.`,result.capped?'Scan limit reached: older entries were not checked.':'API returned no further page.','No transactions imported or marked as club/personal.'];
  if (!preview.pendingCount) lines.push('No pending nominations to match. Register the next genuine club selection to test matching.');
  for (const {nomination:n,candidates:c} of preview.groups.slice(-5)) {
    lines.push(`\n**${clean(n.ticker)} (${clean(n.exchange)}) · ${clean(n.member)} · £${n.amount.toFixed(2)} · ${clean(n.week)}**`,`${c.length} possible same-week ticker match(es). Exchange/ISIN and ownership need review.`);
    for (const b of c.slice(0,3)) lines.push(`${new Date(b.time).toISOString().slice(0,16).replace('T',' ')} UTC · ${clean(b.ticker)} · ${clean(b.isin)||'ISIN unavailable'} · £${b.amount.toFixed(2)}${b.amountClose?' (amount close)':''}${b.beforeNomination?' (before nomination)':''}`);
    if(c.length>3) lines.push('Additional candidates not displayed.');
  }
  if(preview.groups.length>5) lines.push('Only latest five pending nominations shown.');
  lines.push('\nPreview only: sales, dividends, split fills, corporate actions and late purchases are not reconciled.');
  return lines.join('\n').slice(0,1900);
}
module.exports={fetchOrderPreview,buildPreview,formatPreview,tickerHint,normalizeBuy};
