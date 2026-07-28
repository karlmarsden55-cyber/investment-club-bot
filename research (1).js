const { config } = require('../config/env');
const { fetchJson } = require('../utils/http');
const { stripText } = require('../utils/formatting');

async function fetchNews(resolved) {
  const items = [];
  await Promise.all([
    fetchFinnhubNews(resolved).then(rows => items.push(...rows)),
    fetchEodhdNews(resolved).then(rows => items.push(...rows))
  ]);

  const deduped = new Map();
  for (const item of items) {
    if (!item.headline) continue;
    const key = item.headline.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    if (!deduped.has(key)) deduped.set(key, item);
  }

  return [...deduped.values()]
    .sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0))
    .slice(0, 30);
}

async function fetchFinnhubNews(resolved) {
  if (!config.finnhubApiKey || !resolved.finnhubSymbol || resolved.region !== 'US') return [];
  try {
    const to = new Date();
    const from = new Date();
    from.setDate(from.getDate() - 60);
    const url = `https://finnhub.io/api/v1/company-news?symbol=${encodeURIComponent(resolved.finnhubSymbol)}&from=${from.toISOString().slice(0, 10)}&to=${to.toISOString().slice(0, 10)}&token=${encodeURIComponent(config.finnhubApiKey)}`;
    const data = await fetchJson(url);
    if (!Array.isArray(data)) return [];
    return data.slice(0, 40).map(article => ({
      date: article.datetime ? new Date(article.datetime * 1000).toISOString().slice(0, 10) : '',
      headline: article.headline || '',
      summary: stripText(article.summary, 700),
      source: article.source || 'Finnhub',
      url: article.url || ''
    }));
  } catch (error) {
    console.error('Finnhub news failed:', error.message);
    return [];
  }
}

async function fetchEodhdNews(resolved) {
  if (!config.eodhdApiKey || !resolved.eodhdSymbol) return [];
  try {
    const url = `https://eodhd.com/api/news?s=${encodeURIComponent(resolved.eodhdSymbol)}&offset=0&limit=40&api_token=${encodeURIComponent(config.eodhdApiKey)}&fmt=json`;
    const data = await fetchJson(url);
    if (!Array.isArray(data)) return [];
    return data.map(article => ({
      date: article.date || '',
      headline: article.title || article.headline || '',
      summary: stripText(article.content || article.summary, 700),
      source: article.source || 'EODHD',
      url: article.link || article.url || ''
    }));
  } catch (error) {
    console.error('EODHD news failed:', error.message);
    return [];
  }
}

module.exports = { fetchNews };
