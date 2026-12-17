const { Client, GatewayIntentBits, REST, Routes } = require('discord.js');
const { config, validateConfig } = require('./src/config/env');
const { commands } = require('./src/commands/definitions');
const { handleStockCommand } = require('./src/commands/stock');
const { handleResearchCommand } = require('./src/commands/research');
const { handleClubCommand } = require('./src/commands/nominations');

validateConfig();

const client = new Client({ intents: [GatewayIntentBits.Guilds] });

client.once('clientReady', async () => {
  console.log(`Logged in as ${client.user.tag}`);
  console.log(`FINNHUB_API_KEY present: ${Boolean(config.finnhubApiKey)}`);
  console.log(`EODHD_API_KEY present: ${Boolean(config.eodhdApiKey)}`);
  console.log(`OPENAI_API_KEY present: ${Boolean(config.openaiApiKey)}`);
  console.log(`OPENAI_MODEL: ${config.openaiModel}`);

  try {
    const rest = new REST({ version: '10' }).setToken(config.discordToken);
    await rest.put(
      Routes.applicationGuildCommands(config.clientId, config.guildId),
      { body: commands }
    );
    console.log('Slash commands registered');
  } catch (error) {
    console.error('Slash command registration failed:', error);
  }
});

client.on('interactionCreate', async interaction => {
  if (!interaction.isChatInputCommand()) return;

  try {
    if (interaction.commandName === 'stock') {
      await handleStockCommand(interaction);
      return;
    }

    if (interaction.commandName === 'research') {
      await handleResearchCommand(interaction);
      return;
    }
    if (['whoami', 't212test', 'nominate', 'pending', 'nominations', 'cancelnomination', 'sync'].includes(interaction.commandName)) {
      await handleClubCommand(interaction);
    }
  } catch (error) {
    console.error(`${interaction.commandName} command failed:`, error);

    const message = 'Something went wrong while processing that command. Please try again.';
    if (interaction.deferred || interaction.replied) {
      await interaction.editReply(message).catch(() => {});
    } else {
      await interaction.reply({ content: message, ephemeral: true }).catch(() => {});
    }
  }
});

client.login(config.discordToken).catch(error => {
  console.error('Bot login failed:', error);
  process.exitCode = 1;
});
