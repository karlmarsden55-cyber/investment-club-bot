const { resolveTicker } = require('../services/tickerResolver');
const { formatPercent } = require('../utils/formatting');

async function handleStockCommand(interaction) {
  const ticker = interaction.options.getString('ticker').toUpperCase().trim();
  await interaction.deferReply();
  const resolved = await resolveTicker(ticker);
  if (!resolved) {
    await interaction.editReply(`Could not find reliable data for ${ticker}.`);
    return;
  }

  const price = resolved.price === null ? 'N/A' : `${resolved.currency ? `${resolved.currency} ` : ''}${resolved.price}`;
  const message = `🔍 **STOCK SNAPSHOT**\n\n**${resolved.name} (${resolved.symbol})**\nRequested: ${ticker}\nSource: ${resolved.source}\n\n💰 Current Price: ${price}\n🏢 Market Cap: ${resolved.marketCap}\n\n📊 **Performance**\n4W: ${formatPercent(resolved.performance.week4)}\n13W: ${formatPercent(resolved.performance.week13)}\n26W: ${formatPercent(resolved.performance.week26)}\n52W: ${formatPercent(resolved.performance.week52)}\n\n📈 **Analyst View**\n${resolved.analystText}`;
  await interaction.editReply(message);
}

module.exports = { handleStockCommand };
