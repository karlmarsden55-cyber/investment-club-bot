const config = {
  discordToken: process.env.DISCORD_TOKEN,
  clientId: process.env.CLIENT_ID,
  guildId: process.env.GUILD_ID,
  finnhubApiKey: process.env.FINNHUB_API_KEY,
  eodhdApiKey: process.env.EODHD_API_KEY,
  openaiApiKey: process.env.OPENAI_API_KEY,
  openaiModel: process.env.OPENAI_MODEL || 'gpt-4.1-mini'
};

function validateConfig() {
  const required = [
    ['DISCORD_TOKEN', config.discordToken],
    ['CLIENT_ID', config.clientId],
    ['GUILD_ID', config.guildId]
  ];

  const missing = required.filter(([, value]) => !value).map(([name]) => name);
  if (missing.length) {
    throw new Error(`Missing required Railway variables: ${missing.join(', ')}`);
  }

  if (!config.finnhubApiKey && !config.eodhdApiKey) {
    throw new Error('At least one market-data key is required: FINNHUB_API_KEY or EODHD_API_KEY.');
  }
}

module.exports = { config, validateConfig };
