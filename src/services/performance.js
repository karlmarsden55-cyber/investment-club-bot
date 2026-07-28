const PERIODS = { week4: 20, week13: 63, week26: 126, week52: 252 };

function buildPerformance(history) {
  if (!Array.isArray(history) || history.length < 5) return emptyPerformance();
  const latest = history[history.length - 1];
  const currentPrice = Number(latest.close);
  const values = {};

  for (const [key, tradingDaysAgo] of Object.entries(PERIODS)) {
    const index = Math.max(0, history.length - 1 - tradingDaysAgo);
    const oldPrice = Number(history[index] && history[index].close);
    values[key] = oldPrice > 0 && currentPrice > 0 ? ((currentPrice / oldPrice) - 1) * 100 : null;
  }

  return values;
}

function emptyPerformance() {
  return { week4: null, week13: null, week26: null, week52: null };
}

function classifyMovement(performance) {
  const value = Number(performance && performance.week4);
  if (!Number.isFinite(value)) return { label: 'DATA LIMITED', emoji: '⚪', focus: 'general context', magnitude: null };
  if (value >= 20) return { label: 'MAJOR RALLY', emoji: '🚀', focus: 'rally', magnitude: value };
  if (value >= 10) return { label: 'STRONG MOMENTUM', emoji: '📈', focus: 'rally', magnitude: value };
  if (value <= -20) return { label: 'MAJOR SELL-OFF', emoji: '🚨', focus: 'sell-off', magnitude: value };
  if (value <= -10) return { label: 'SIGNIFICANT WEAKNESS', emoji: '📉', focus: 'sell-off', magnitude: value };
  return { label: 'NO MAJOR RECENT MOVE', emoji: '➡️', focus: 'general context', magnitude: value };
}

module.exports = { buildPerformance, emptyPerformance, classifyMovement };
