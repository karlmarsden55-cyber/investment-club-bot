const { SlashCommandBuilder } = require('discord.js');

const commands = [
  new SlashCommandBuilder()
    .setName('stock')
    .setDescription('Get a quick stock snapshot')
    .addStringOption(option =>
      option.setName('ticker').setDescription('Ticker symbol, e.g. PLTR, CWR, REL').setRequired(true)
    ),
  new SlashCommandBuilder()
    .setName('research')
    .setDescription('Explain a stock move and produce an investment-club research brief')
    .addStringOption(option =>
      option.setName('ticker').setDescription('Ticker symbol, e.g. PLTR, CWR, REL').setRequired(true)
    ),
  new SlashCommandBuilder().setName('whoami').setDescription('Privately show your Discord user ID'),
  new SlashCommandBuilder().setName('t212test').setDescription('Admin: privately test Trading 212 read access'),
  new SlashCommandBuilder().setName('nominate').setDescription('Register a weekly stock nomination (no trade placed)')
    .addStringOption(o => o.setName('ticker').setDescription('Stock ticker, e.g. IES').setRequired(true).setMaxLength(20))
    .addStringOption(o => o.setName('exchange').setDescription('Exchange, e.g. LSE, NYSE, NASDAQ').setRequired(true).setMaxLength(20))
    .addNumberOption(o => o.setName('amount').setDescription('Total club purchase in GBP, default £10').setMinValue(0.01).setMaxValue(10000)),
  new SlashCommandBuilder().setName('sync').setDescription('Admin: privately preview possible Trading 212 nomination matches'),
  new SlashCommandBuilder().setName('pending').setDescription('View nominations awaiting reconciliation'),
  new SlashCommandBuilder().setName('nominations').setDescription('View recent registered nominations'),
  new SlashCommandBuilder().setName('cancelnomination').setDescription('Admin: cancel a pending nomination')
    .addStringOption(o => o.setName('week').setDescription('Week commencing YYYY-MM-DD, defaults to current week').setMaxLength(10))
].map(command => command.toJSON());

module.exports = { commands };
