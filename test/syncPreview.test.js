const {test} = require('node:test');
const assert = require('node:assert/strict');
const {fetchOrderPreview,buildPreview,formatPreview,tickerHint} = require('../src/services/syncPreview');
const env = {T212_API_KEY:'test',T212_API_SECRET:'secret'};
const n={ticker:'IES',exchange:'LSE',member:'KM',amount:10,week:'2026-12-14',createdAt:'2026-12-17T10:00:00Z',status:'pending'};
const buy=(ticker='IESl_EQ',amount=-9.99,time='2026-12-17T11:00:00Z')=>({order:{side:'BUY',status:'FILLED',type:'MARKET',instrument:{ticker,isin:'GB0000000000'}},fill:{type:'TRADE',filledAt:time,quantity:10,walletImpact:{currency:'GBP',netValue:amount}}});
test('possible candidates only, respects week and cancelled records, excludes sales and malformed entries',()=>{
 const sell=buy();sell.order.side='SELL';const foreign=buy();foreign.fill.walletImpact.currency='USD';
 const data=[buy(),buy('IES_UK_EQ',-20),buy('IESX_UK_EQ'),buy('IESl_EQ',-10,'2026-12-13T11:00:00Z'),sell,foreign,{}];
 const r=buildPreview(data,[n,{...n,status:'cancelled'}]);
 assert.equal(r.pendingCount,1);assert.equal(r.groups[0].candidates.length,2);assert.equal(r.groups[0].candidates[0].amountClose,true);assert.equal(r.groups[0].candidates[1].amountClose,false);
 assert.ok(!tickerHint('IESX_UK_EQ','IES'));assert.ok(formatPreview({items:data,pages:1,capped:false},r).includes('ownership need review'));
 assert.equal(buildPreview(data,[{...n,status:'cancelled'}]).groups.length,0);
});
test('pagination uses read-only official path and rejects foreign next page',async()=>{
 const calls=[];const r=await fetchOrderPreview(async(url,opt)=>{calls.push([url,opt]);return {ok:true,json:async()=>({items:[buy()],nextPagePath:calls.length===1?'/api/v0/equity/history/orders?cursor=123':null})}},env);
 assert.equal(r.items.length,2);assert.equal(r.pages,2);assert.equal(r.capped,false);assert.ok(calls.every(([url,opt])=>url.startsWith('https://live.trading212.com/api/v0/equity/history/orders?')&&opt.method==='GET'&&opt.redirect==='error'));
 let count=0;await assert.rejects(fetchOrderPreview(async()=>{count++;return {ok:true,json:async()=>({items:[],nextPagePath:'https://evil.example/api/v0/equity/history/orders'})}},env),/Unexpected pagination/);assert.equal(count,1);
});
test('bounded scan, no persistent mutations',async()=>{
 let count=0;const r=await fetchOrderPreview(async()=>({ok:true,json:async()=>({items:[],nextPagePath:`/api/v0/equity/history/orders?cursor=${++count}`})}),env);assert.equal(r.pages,5);assert.equal(r.capped,true);
});
