const { createResponse } = require('./openai');
const { classifyMovement } = require('./performance');
const { formatPercent, stripText } = require('../utils/formatting');

async function generateResearchReport(resolved, requestedTicker, news) {
  const movement = classifyMovement(resolved.performance);
  const rankedNews = await rankNews(resolved, movement, news);
  const evidence = rankedNews.length ? rankedNews : news.slice(0, 6);
  const newsText = evidence.length
    ? evidence.map((item, index) => `${index + 1}. ${item.date || 'Date unavailable'} | ${item.source || 'Source unavailable'}\nHeadline: ${item.headline}\nSummary: ${stripText(item.summary, 450)}\nURL: ${item.url || 'Unavailable'}`).join('\n\n')
    : 'No usable recent news was returned by the connected sources.';

  const prompt = `You are an evidence-led analyst writing for a UK investment club. Explain price movements without inventing causes. This is research support, not financial advice.

STOCK
Requested ticker: ${requestedTicker}
Company: ${resolved.name}
Resolved symbol: ${resolved.symbol}
Current price: ${resolved.price ?? 'N/A'} ${resolved.currency || ''}
Market cap: ${resolved.marketCap}

AUTHORITATIVE PRICE PERFORMANCE FROM EODHD DAILY HISTORY
4W: ${formatPercent(resolved.performance.week4)}
13W: ${formatPercent(resolved.performance.week13)}
26W: ${formatPercent(resolved.performance.week26)}
52W: ${formatPercent(resolved.performance.week52)}
Classification: ${movement.label}

ANALYST DATA
${resolved.analystText}

MOST RELEVANT AVAILABLE NEWS
${newsText}

RULES
- Treat the supplied performance figures as authoritative. Never replace, recalculate or contradict them.
- Lead with the price move and investigate why it happened.
- Distinguish confirmed catalysts from plausible contributing factors.
- Do not claim an article caused the move merely because it is recent.
- If evidence is weak, say that no single catalyst adequately explains the move.
- Ignore trivial partnerships, generic opinion pieces and unrelated sector commentary unless they genuinely help explain the move.
- Do not give a buy, sell or hold instruction.
- Keep the whole report under about 1,250 words.

Use this exact Discord-friendly structure:

🧠 **RESEARCH BRIEF: [COMPANY] ([SYMBOL])**

${movement.emoji} **${movement.label}**
One sentence stating the 4-week move and the longer-term context.

⚡ **What appears to be driving the move?**
A clear explanation. Label the principal driver as Confirmed, Likely, Possible, or Unclear. Do not force a narrative.

📰 **Key evidence**
Three to five concise bullets linking developments to the price action. Include dates where useful.

🧱 **Temporary setback or structural issue?**
Give a balanced assessment and state what evidence supports it.

🟢 **Bull case**
Three concise bullets.

🔴 **Bear case**
Three concise bullets.

🎯 **Investment club discussion**
- If already owned: what should members monitor?
- If considering it: what needs checking before forming a view?
- What evidence would materially strengthen or weaken the thesis?

🔎 **What the club should check next**
Three practical, specific questions.

🏁 **Bottom line**
Two to four sentences.

📡 **Explanation confidence: [High/Medium/Low]**
One sentence explaining the confidence level.

⚠️ **Data note**
Briefly mention any unavailable or limited data.`;

  const report = await createResponse(prompt, 1700);
  if (!report) throw new Error('OpenAI returned an empty research report.');
  return report;
}

async function rankNews(resolved, movement, news) {
  if (!news.length) return [];
  const compact = news.slice(0, 25).map((item, index) => ({
    id: index + 1,
    date: item.date,
    headline: item.headline,
    summary: stripText(item.summary, 220),
    source: item.source
  }));

  const prompt = `Rank news items by how useful they are for explaining ${resolved.name}'s ${movement.focus}. Its authoritative 4-week return is ${formatPercent(resolved.performance.week4)}. Return ONLY a JSON array containing up to 6 integer IDs, most relevant first. Select genuine catalysts such as earnings, guidance, regulation, litigation, financing, major contracts, management changes, analyst actions or sector shocks. Exclude generic commentary and weakly related stories. If none are genuinely relevant, return [].\n\n${JSON.stringify(compact)}`;

  try {
    const text = await createResponse(prompt, 150);
    const match = text.match(/\[[\s\S]*?\]/);
    if (!match) return [];
    const ids = JSON.parse(match[0]);
    if (!Array.isArray(ids)) return [];
    return ids.map(id => news[Number(id) - 1]).filter(Boolean).slice(0, 6);
  } catch (error) {
    console.error('News ranking failed; using newest stories:', error.message);
    return [];
  }
}

module.exports = { generateResearchReport };
