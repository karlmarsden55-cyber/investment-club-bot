function formatPercent(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return 'N/A';
  return `${number >= 0 ? '+' : ''}${number.toFixed(2)}%`;
}

function formatMarketCap(marketCapMillions, currency = '$') {
  const value = Number(marketCapMillions);
  if (!Number.isFinite(value) || value <= 0) return 'N/A';
  const absolute = value * 1_000_000;
  if (absolute >= 1_000_000_000_000) return `${currency}${(absolute / 1_000_000_000_000).toFixed(2)}tn`;
  if (absolute >= 1_000_000_000) return `${currency}${(absolute / 1_000_000_000).toFixed(2)}bn`;
  if (absolute >= 1_000_000) return `${currency}${(absolute / 1_000_000).toFixed(2)}m`;
  return `${currency}${absolute.toLocaleString('en-GB')}`;
}

function stripText(text, maxLength = 500) {
  const cleaned = String(text || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  return cleaned.length > maxLength ? `${cleaned.slice(0, maxLength)}…` : cleaned;
}

function splitDiscordMessage(text, maxLength = 1900) {
  const chunks = [];
  let remaining = String(text || '').trim();
  while (remaining.length > maxLength) {
    let splitAt = remaining.lastIndexOf('\n\n', maxLength);
    if (splitAt < maxLength * 0.5) splitAt = remaining.lastIndexOf('\n', maxLength);
    if (splitAt < maxLength * 0.5) splitAt = maxLength;
    chunks.push(remaining.slice(0, splitAt).trim());
    remaining = remaining.slice(splitAt).trim();
  }
  if (remaining) chunks.push(remaining);
  return chunks;
}

module.exports = { formatPercent, formatMarketCap, stripText, splitDiscordMessage };
