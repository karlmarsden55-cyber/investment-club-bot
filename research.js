const { config } = require('../config/env');
const { manualTickerMap } = require('../config/tickers');
const { fetchJson } = require('../utils/http');
const { formatMarketCap } = require('../utils/formatting');
const { buildPerformance, emptyPerformance } = require('./performance');

async function resolveTicker(userTicker) {
  const candidates = buildTickerCandidates(userTicker);
  console.log(`--- LOOKUP FOR ${userTicker} ---`);
  console.log(`Candidates: ${JSON.stringify(candidates)}`);

  for (const candidate of candidates) {
    const history = await safeEodhdHistory(candidate.eodhd);
    const finnhub = await safeFinnhubBundle(candidate.finnhub);
    const hasHistory = history.length >= 5;
    const hasFinnhub = Boolean(finnhub.profile.name || finnhub.quote.c);

    if (!hasHistory && !hasFinnhub) continue;

    const latestPrice = hasHistory ? Number(history[history.length - 1].close) : Number(finnhub.quote.c || 0);
    return {
      source: hasHistory ? 'EODHD price history + Finnhub company data' : 'Finnhub',
      symbol: candidate.display,
      eodhdSymbol: candidate.eodhd,
      finnhubSymbol: candidate.finnhub,
      name: finnhub.profile.name || candidate.display,
      price: latestPrice || null,
      currency: finnhub.profile.currency || '',
      marketCap: finnhub.profile.marketCapitalization
        ? formatMarketCap(finnhub.profile.marketCapitalization)
        : 'N/A',
      performance: hasHistory ? buildPerformance(history) : emptyPerformance(),
      analystText: buildAnalystText(finnhub.recommendation[0]),
      region: candidate.region,
      history
    };
  }

  return null;
}

async function safeEodhdHistory(symbol) {
  if (!config.eodhdApiKey || !symbol) return [];
  try {
    const to = new Date();
    const from = new Date();
    from.setDate(from.getDate() - 430);
    const url = `https://eodhd.com/api/eod/${encodeURIComponent(symbol)}?from=${from.toISOString().slice(0, 10)}&to=${to.toISOString().slice(0, 10)}&period=d&api_token=${encodeURIComponent(config.eodhdApiKey)}&fmt=json`;
    const data = await fetchJson(url);
    if (!Array.isArray(data)) return [];
    return data.map(row => ({ date: row.date, close: Number(row.adjusted_close || row.close) }))
      .filter(row => row.date && Number.isFinite(row.close) && row.close > 0)
      .sort((a, b) => new Date(a.date) - new Date(b.date));
  } catch (error) {
    console.error(`EODHD history failed for ${symbol}:`, error.message);
    return [];
  }
}

async function safeFinnhubBundle(symbol) {
  const empty = { quote: {}, profile: {}, recommendation: [] };
  if (!config.finnhubApiKey || !symbol) return empty;
  const token = encodeURIComponent(config.finnhubApiKey);
  const endpoints = [
    `https://finnhub.io/api/v1/quote?symbol=${encodeURIComponent(symbol)}&token=${token}`,
    `https://finnhub.io/api/v1/stock/profile2?symbol=${encodeURIComponent(symbol)}&token=${token}`,
    `https://finnhub.io/api/v1/stock/recommendation?symbol=${encodeURIComponent(symbol)}&token=${token}`
  ];
  const [quote, profile, recommendation] = await Promise.all(
    endpoints.map(url => fetchJson(url).catch(() => null))
  );
  return {
    quote: quote || {},
    profile: profile || {},
    recommendation: Array.isArray(recommendation) ? recommendation : []
  };
}

function buildAnalystText(analyst) {
  if (!analyst) return 'No analyst data available';
  const counts = {
    strongBuy: Number(analyst.strongBuy) || 0,
    buy: Number(analyst.buy) || 0,
    hold: Number(analyst.hold) || 0,
    sell: Number(analyst.sell) || 0,
    strongSell: Number(analyst.strongSell) || 0
  };
  const total = Object.values(counts).reduce((sum, value) => sum + value, 0);
  if (!total) return 'No analyst data available';
  const positive = counts.strongBuy + counts.buy;
  const negative = counts.sell + counts.strongSell;
  const consensus = positive > counts.hold && positive > negative ? 'Buy' : negative > positive && negative > counts.hold ? 'Sell' : 'Neutral';
  return `Consensus: ${consensus}\nStrong Buy: ${counts.strongBuy}\nBuy: ${counts.buy}\nHold: ${counts.hold}\nSell: ${counts.sell}\nStrong Sell: ${counts.strongSell}`;
}

function buildTickerCandidates(userTicker) {
  const raw = String(userTicker).trim().toUpperCase();
  if (manualTickerMap[raw]) return [{ display: raw, ...manualTickerMap[raw] }];
  if (raw.includes(':')) {
    const [exchange, ticker] = raw.split(':');
    return [{ display: ticker, eodhd: mapExchangeToEodhd(exchange, ticker), finnhub: mapExchangeToFinnhub(exchange, ticker), region: mapExchangeToRegion(exchange) }];
  }
  if (raw.endsWith('.L')) return [{ display: raw.replace('.L', ''), eodhd: `${raw.replace('.L', '')}.LSE`, finnhub: raw, region: 'UK' }];
  if (raw.endsWith('.DE')) return [{ display: raw.replace('.DE', ''), eodhd: `${raw.replace('.DE', '')}.XETRA`, finnhub: raw, region: 'EU' }];
  if (raw.endsWith('.MC')) return [{ display: raw.replace('.MC', ''), eodhd: raw, finnhub: raw, region: 'EU' }];
  return [
    { display: raw, eodhd: `${raw}.US`, finnhub: raw, region: 'US' },
    { display: raw, eodhd: `${raw}.LSE`, finnhub: `${raw}.L`, region: 'UK' },
    { display: raw, eodhd: `${raw}.XETRA`, finnhub: `${raw}.DE`, region: 'EU' },
    { display: raw, eodhd: `${raw}.MC`, finnhub: `${raw}.MC`, region: 'EU' }
  ];
}

function mapExchangeToEodhd(exchange, ticker) {
  const ex = exchange.toUpperCase();
  if (['LON', 'LSE', 'XLON'].includes(ex)) return `${ticker}.LSE`;
  if (['ETR', 'XETR'].includes(ex)) return `${ticker}.XETRA`;
  if (['BME', 'XMAD'].includes(ex)) return `${ticker}.MC`;
  if (['NASDAQ', 'NYSE'].includes(ex)) return `${ticker}.US`;
  return `${ticker}.${ex}`;
}
function mapExchangeToFinnhub(exchange, ticker) {
  const ex = exchange.toUpperCase();
  if (['LON', 'LSE', 'XLON'].includes(ex)) return `${ticker}.L`;
  if (['ETR', 'XETR'].includes(ex)) return `${ticker}.DE`;
  if (['BME', 'XMAD'].includes(ex)) return `${ticker}.MC`;
  return ticker;
}
function mapExchangeToRegion(exchange) {
  const ex = exchange.toUpperCase();
  if (['NASDAQ', 'NYSE'].includes(ex)) return 'US';
  if (['LON', 'LSE', 'XLON'].includes(ex)) return 'UK';
  return 'EU';
}

module.exports = { resolveTicker };
