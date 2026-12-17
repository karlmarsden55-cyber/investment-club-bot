const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {memberFor, weekOf, registerNomination, readRegister, cancelNomination} = require('../src/services/nominations');
const {testConnection} = require('../src/services/trading212');

test('nomination persists, rejects duplicates and non-members, allows cancellation and correction', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'stocklab-'));
  try {
    const env = {RAILWAY_VOLUME_MOUNT_PATH: dir, STOCKLAB_MEMBER_AY:'1', STOCKLAB_MEMBER_JG:'2', STOCKLAB_MEMBER_KM:'3'};
    const input = {member:'KM', userId:'3', ticker:'ies', exchange:'lse', now:new Date('2026-12-17T10:00:00Z')};
    assert.equal(memberFor('4', env), null);
    assert.equal(weekOf(input.now), '2026-12-14');
    assert.equal(weekOf(new Date('2026-07-05T23:30:00Z')), '2026-07-06');
    assert.throws(() => registerNomination({...input, userId:'4'},env));
    const n = registerNomination(input, env);
    assert.equal(n.amount,10); assert.equal(n.ticker,'IES');
    assert.deepEqual(readRegister(env),[n]);
    assert.throws(() => registerNomination(input,env), /already registered/);
    cancelNomination(n.week,env);
    registerNomination({...input,ticker:'PL',exchange:'NYSE'},env);
    assert.deepEqual(readRegister(env).map(n => n.status),['cancelled','pending']);
    assert.throws(() => readRegister({}),/storage/);
  } finally {fs.rmSync(dir,{recursive:true,force:true});}
});

test('API connection checks only official GET endpoints and returns no private payload', async () => {
  const calls=[];
  const results=await testConnection(async (url,options)=> {
    calls.push([url,options]);
    return {ok:true,json:async()=>url.includes('instruments') ? [{secret:'personal'}] : {items:[{secret:'personal'}]}};
  },{T212_API_KEY:'test',T212_API_SECRET:'secret'});
  assert.equal(calls.length,4);
  for (const [url,opts] of calls) {assert.ok(url.startsWith('https://live.trading212.com/api/v0/equity/')); assert.equal(opts.method,'GET'); assert.equal(opts.redirect,'error');}
  assert.ok(results.every(r=>r.status==='OK')); assert.ok(!JSON.stringify(results).includes('personal'));
  await assert.rejects(testConnection(async()=>{throw new Error('must not call');},{T212_API_KEY:'test',T212_API_SECRET:'secret',T212_BASE_URL:'https://example.com'}),/Unexpected/);
  const failed=await testConnection(async()=>({ok:false,status:403}),{T212_API_KEY:'test',T212_API_SECRET:'secret'});
  assert.ok(failed.every(r=>r.status==='HTTP 403'));
});
