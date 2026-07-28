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
    )
].map(command => command.toJSON());

module.exports = { commands };
