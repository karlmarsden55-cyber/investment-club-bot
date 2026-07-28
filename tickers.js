const { resolveTicker } = require('../services/tickerResolver');
const { fetchNews } = require('../services/news');
const { generateResearchReport } = require('../services/research');
const { splitDiscordMessage } = require('../utils/formatting');

async function handleResearchCommand(interaction) {
  const ticker = interaction.options.getString('ticker').toUpperCase().trim();
  await interaction.deferReply();
  const resolved = await resolveTicker(ticker);
  if (!resolved) {
    await interaction.editReply(`Could not find reliable data for ${ticker}.`);
    return;
  }

  const news = await fetchNews(resolved);
  const report = await generateResearchReport(resolved, ticker, news);
  const chunks = splitDiscordMessage(report);
  await interaction.editReply(chunks[0]);
  for (const chunk of chunks.slice(1)) await interaction.followUp(chunk);
}

module.exports = { handleResearchCommand };
