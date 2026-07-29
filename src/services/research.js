const { createResponse } = require('./openai');
const { classifyMovement } = require('./performance');
const { formatPercent, stripText } = require('../utils/formatting');

async function generateResearchReport(resolved, requestedTicker, news) {
  const movement = classifyMovement(resolved.performance);
  const rankedNews = await rankNews(resolved, movement, news);
  const evidence = rankedNews.length ? rankedNews : news.slice(0, 6);

  const newsText = evidence.length
    ? evidence
        .map(
          (item, index) =>
            `${index + 1}. ${item.date || 'Date unavailable'} | ${
              item.source || 'Source unavailable'
            }
Headline: ${item.headline}
Summary: ${stripText(item.summary, 220)}
URL: ${item.url || 'Unavailable'}`
        )
        .join('\n\n')
    : 'No usable recent news was returned by the connected sources.';

  const prompt = `You are an evidence-led analyst writing a concise investment briefing for a UK investment club.

The reader should be able to understand the situation in around 30 seconds.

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
- Treat the supplied performance figures as authoritative.
- Never replace, recalculate or contradict the supplied performance figures.
- Explain why the stock has moved rather than simply describing the company.
- Distinguish confirmed catalysts from plausible contributing factors.
- Never claim an article caused the move merely because it is recent.
- Never invent a catalyst or force a narrative.
- If the evidence is weak, explicitly say that no single catalyst adequately explains the move.
- Ignore trivial partnerships, generic opinion pieces and unrelated sector commentary unless they genuinely explain the move.
- Do not provide an AI-generated Buy, Sell or Hold recommendation.
- Every sentence must add new information.
- Avoid repeating the same point in different words.
- Prefer specific facts over generic investment language.
- Keep the entire report below 500 words.
- Use only the supplied analyst data for the analyst consensus section.
- Never invent analyst figures.
- If an analyst figure is unavailable, write "Not available".
- Do not add any headings or sections beyond those specified below.

Use EXACTLY this Discord-friendly structure:

📈 **[COMPANY] ([SYMBOL])**

📊 **Snapshot**
• 4-week performance: [4W]
• 13-week performance: [13W]
• 52-week performance: [52W]

━━━━━━━━━━━━━━

📰 **Why has it moved?**

Maximum three sentences.

Lead with the strongest evidence.

Explain whether the principal driver is confirmed, likely, possible or unclear.

If there is no convincing explanation, explicitly state that no single catalyst adequately explains the move.

━━━━━━━━━━━━━━

🟢 **Bull case**

Exactly three concise bullet points.

━━━━━━━━━━━━━━

🔴 **Bear case**

Exactly three concise bullet points.

━━━━━━━━━━━━━━

⚠️ **The thesis changes if...**

Maximum two concise bullet points describing developments that would materially strengthen or weaken the investment case.

━━━━━━━━━━━━━━

💬 **So what?**

Maximum two sentences explaining why the developments matter to a long-term investor.

━━━━━━━━━━━━━━

🏁 **Bottom line**

Exactly one sentence summarising the balance of the evidence.

━━━━━━━━━━━━━━

⭐ **Evidence quality**

Choose exactly one:

★★★★★
★★★★☆
★★★☆☆
★★☆☆☆
★☆☆☆☆

Then give one concise sentence explaining the rating.

Use these definitions:

★★★★★ = The available evidence clearly explains the move.
★★★★☆ = Strong evidence explains most of the move, with minor uncertainty.
★★★☆☆ = The explanation is plausible but incomplete.
★★☆☆☆ = Evidence linking developments to the move is weak.
★☆☆☆☆ = Little credible evidence explains the move.

━━━━━━━━━━━━━━

📊 **Analyst consensus**

Using only the supplied analyst data, show:

• Buy: [number or Not available]
• Hold: [number or Not available]
• Sell: [number or Not available]
• Average target price: [value or Not available]
• Implied upside/downside: [percentage or Not available]

Finish with exactly one sentence stating whether analyst sentiment appears broadly bullish, neutral, bearish or unavailable.`;

  const report = await createResponse(prompt, 1000);

  if (!report) {
    throw new Error('OpenAI returned an empty research report.');
  }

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

  const prompt = `Rank the news items by how useful they are for explaining ${resolved.name}'s ${movement.focus}.

Its authoritative 4-week return is ${formatPercent(
    resolved.performance.week4
  )}.

Return ONLY a JSON array containing up to 6 integer IDs, ordered from most relevant to least relevant.

Select genuine potential catalysts such as:
- earnings
- guidance
- regulation
- litigation
- financing
- major contracts
- management changes
- analyst actions
- significant sector shocks

Exclude:
- generic commentary
- opinion pieces
- trivial partnerships
- weakly related stories

Do not select an item simply because it is recent.

If none of the items genuinely help explain the move, return [].

NEWS ITEMS
${JSON.stringify(compact)}`;

  try {
    const text = await createResponse(prompt, 150);
    const match = text.match(/\[[\s\S]*?\]/);

    if (!match) return [];

    const ids = JSON.parse(match[0]);

    if (!Array.isArray(ids)) return [];

    return ids
      .map((id) => news[Number(id) - 1])
      .filter(Boolean)
      .slice(0, 6);
  } catch (error) {
    console.error(
      'News ranking failed; using newest stories:',
      error.message
    );

    return [];
  }
}

module.exports = { generateResearchReport };