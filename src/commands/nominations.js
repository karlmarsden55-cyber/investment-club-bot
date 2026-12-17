const { MessageFlags } = require('discord.js');
const { memberFor, weekOf, readRegister, registerNomination, cancelNomination } = require('../services/nominations');
const { testConnection } = require('../services/trading212');
const { fetchOrderPreview, buildPreview, formatPreview } = require('../services/syncPreview');
let syncBusy = false, lastSync = 0;
const privateReply = (interaction, content) => interaction.reply({content, flags: MessageFlags.Ephemeral, allowedMentions: {parse: []}});
const isAdmin = interaction => Boolean(process.env.STOCKLAB_MEMBER_KM) && interaction.user.id === process.env.STOCKLAB_MEMBER_KM;
async function handleClubCommand(interaction) {
  if (interaction.guildId !== process.env.GUILD_ID) return privateReply(interaction, 'This command is restricted to the club server.');
  const cmd = interaction.commandName;
  if (cmd === 'whoami') return privateReply(interaction, `Your Discord user ID: ${interaction.user.id}`);
  if (cmd === 't212test') {
    if (!isAdmin(interaction)) return privateReply(interaction, 'Admin only.');
    await interaction.deferReply({flags: MessageFlags.Ephemeral});
    try {
      const results = await testConnection();
      await interaction.editReply('**Trading 212 read-only connection test**\n' + results.map(r => `${r.name}: ${r.status}`).join('\n') + '\nNo transactions imported or account details displayed.');
    } catch { await interaction.editReply('Connection not configured. Check the Trading 212 Railway variables.'); }
    return;
  }
  if (cmd === 'sync') {
    if (!isAdmin(interaction)) return privateReply(interaction, 'Admin only.');
    if (syncBusy || Date.now() - lastSync < 60000) return privateReply(interaction, 'A sync is running or was just requested. Try again in a minute.');
    syncBusy = true; lastSync = Date.now();
    try {
      await interaction.deferReply({flags: MessageFlags.Ephemeral});
      const result = await fetchOrderPreview();
      const preview = buildPreview(result.items, readRegister());
      await interaction.editReply({content:formatPreview(result,preview),allowedMentions:{parse:[]}});
    } catch(e) {
      // Never log private history, credentials or raw provider errors.
      const status = /^Trading 212 HTTP \d{3}$/.test(e.message) ? e.message : 'Check API configuration, volume and connection.';
      if(interaction.deferred) await interaction.editReply('Sync preview failed. ' + status).catch(()=>{});
    } finally {syncBusy = false;}
    return;
  }
  if (cmd === 'nominate') {
    const member = memberFor(interaction.user.id);
    if (!member) return privateReply(interaction, 'Only active registered members (AY, JG, KM) can nominate.');
    let item;
    try { item = registerNomination({member, userId: interaction.user.id, ticker: interaction.options.getString('ticker', true), exchange: interaction.options.getString('exchange', true), amount: interaction.options.getNumber('amount') ?? 10}); }
    catch (e) { return privateReply(interaction, e.message.startsWith('A nomination') || e.message.startsWith('Use a valid') || e.message.startsWith('Enter a positive') ? e.message : 'Could not save the nomination. Ask the admin to check persistent storage.'); }
    return interaction.reply({content: `📈 **Weekly nomination registered**\n**${item.ticker} (${item.exchange})** • ${item.member}\nClub amount: £${item.amount.toFixed(2)}\nWeek commencing: ${item.week}\nStatus: Awaiting purchase / reconciliation\nNo trade has been placed.`, allowedMentions: {parse: []}});
  }
  if (cmd === 'cancelnomination') {
    if (!isAdmin(interaction)) return privateReply(interaction, 'Admin only.');
    try { const item = cancelNomination(interaction.options.getString('week') || weekOf()); return privateReply(interaction, `Cancelled ${item.ticker} (${item.week}). The historical record is retained.`); }
    catch { return privateReply(interaction, 'No pending nomination for that week, or storage is unavailable.'); }
  }
  if (cmd === 'nominations' || cmd === 'pending') {
    try {
      const list = readRegister().filter(n => cmd !== 'pending' || n.status === 'pending').slice(-15).reverse();
      return privateReply(interaction, list.length ? '**' + (cmd === 'pending' ? 'Pending nominations' : 'Recent nominations') + '**\n' + list.map(n => `${n.week} • ${n.member} • ${n.ticker} (${n.exchange}) • £${n.amount.toFixed(2)} • ${n.status}`).join('\n') + '\nLatest 15 entries. Use /sync for a private preview (admin only). No automatic imports.' : 'No nominations recorded yet.');
    } catch { return privateReply(interaction, 'Nomination storage unavailable. Ask the admin to check the Railway volume.'); }
  }
}
module.exports = { handleClubCommand };
