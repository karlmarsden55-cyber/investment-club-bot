const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const MEMBERS = ['AY', 'JG', 'KM'];
function memberFor(id, env = process.env) {
  const matches = MEMBERS.filter(m => env[`STOCKLAB_MEMBER_${m}`] === id);
  return matches.length === 1 ? matches[0] : null;
}
function weekOf(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date);
  const get = type => Number(parts.find(p => p.type === type).value);
  const d = new Date(Date.UTC(get('year'), get('month') - 1, get('day')));
  d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7);
  return d.toISOString().slice(0, 10);
}
function filePath(env = process.env) {
  const dir = env.RAILWAY_VOLUME_MOUNT_PATH;
  if (!dir || !fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) throw new Error('Persistent nomination storage is not configured. Attach a Railway volume.');
  return path.join(dir, 'stocklab-nominations.json');
}
function readRegister(env = process.env) {
  const file = filePath(env);
  if (!fs.existsSync(file)) return [];
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!Array.isArray(data)) throw new Error('Nomination register is invalid.');
  return data;
}
function saveRegister(data, env = process.env) {
  const file = filePath(env);
  const temp = `${file}.${randomUUID()}.tmp`;
  try { fs.writeFileSync(temp, JSON.stringify(data, null, 2) + '\n', {mode: 0o600, flag: 'wx'}); fs.renameSync(temp, file); }
  finally { if (fs.existsSync(temp)) fs.unlinkSync(temp); }
}
function registerNomination({member, ticker, exchange, amount = 10, userId, now = new Date()}, env = process.env) {
  ticker = ticker.trim().toUpperCase(); exchange = exchange.trim().toUpperCase();
  if (!MEMBERS.includes(member) || memberFor(userId, env) !== member) throw new Error('Not an active member.');
  if (!/^[A-Z0-9][A-Z0-9.\-]{0,19}$/.test(ticker) || !/^[A-Z0-9][A-Z0-9.\-]{0,19}$/.test(exchange)) throw new Error('Use a valid ticker and exchange.');
  if (!Number.isFinite(amount) || amount <= 0 || amount > 10000 || Math.abs(amount * 100 - Math.round(amount * 100)) > 1e-6) throw new Error('Enter a positive GBP amount with at most two decimal places.');
  const data = readRegister(env), week = weekOf(now);
  if (data.some(n => n.week === week && n.status === 'pending')) throw new Error('A nomination is already registered for this week. Ask the admin to cancel it if it was a mistake.');
  const item = {id: randomUUID(), week, createdAt: now.toISOString(), member, ticker, exchange, amount, currency: 'GBP', type: 'weekly', status: 'pending', userId};
  data.push(item); saveRegister(data, env); return item;
}
function cancelNomination(week, env = process.env) {
  const data = readRegister(env), item = data.find(n => n.week === week && n.status === 'pending');
  if (!item) throw new Error('No pending nomination for that week.');
  item.status = 'cancelled'; item.cancelledAt = new Date().toISOString(); saveRegister(data, env); return item;
}
module.exports = {memberFor, weekOf, readRegister, registerNomination, cancelNomination};
