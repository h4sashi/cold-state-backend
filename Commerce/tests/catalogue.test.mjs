import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import catalogue from '../config/game-catalogue.json' with {type:'json'};
import { productView } from '../services/catalogue.mjs';

const config={mode:'test',economyEnabled:true,paymentsEnabled:true};
const product={sku:'bundle:covert_pack',game_id:'cold-state',name:'COVERT PACK',category:'Bundles',
 description:'SWITCH + PAPYRUS + 500 bonus coins',art:'bundle',price_kobo:'201500',coin_cost:null,
 item_grants:['bundle:covert_pack','character:switch','character:papyrus'],test_only:true,enabled:true,mapping_approved:true};

test('public catalogue distinguishes real money, game coins, free items and unavailable prices',()=>{
 const paid=productView(product,config);assert.equal(paid.price,2015);assert.equal(paid.purchaseType,'cash');assert.equal(paid.enabled,true);
 assert.deepEqual(paid.images,['/portraits/switch.png','/portraits/papyrus.png']);
 assert.equal(productView(product,{...config,mode:'live',liveApproved:true}).enabled,false);
 assert.equal(productView(product,{...config,paymentsEnabled:false}).enabled,false);
 assert.equal(productView(product,{...config,economyEnabled:false}).enabled,false);
 const coin=productView({...product,price_kobo:null,coin_cost:'800',test_only:false},config);
 assert.equal(coin.purchaseType,'coins');assert.equal(coin.coinPrice,800);assert.equal(coin.price,null);assert.equal(coin.enabled,false);
 assert.equal(productView({...product,price_kobo:null,coin_cost:'0'},config).purchaseType,'included');
 assert.equal(productView({...product,price_kobo:null,coin_cost:null,preview_price_kobo:'123456'},config).purchaseType,'unavailable');
});

test('exported game shop includes actual bundle contents and never sells the free character',async()=>{
 assert.equal(catalogue.products.length,20);
 const offers=new Map(catalogue.products.map(p=>[p.sku,p]));
 assert.deepEqual(offers.get('bundle:covert_pack').itemGrants,['bundle:covert_pack','character:switch','character:papyrus']);
 assert.equal(offers.get('bundle:covert_pack').coinGrant,500);
 assert.deepEqual(offers.get('bundle:operator_pack').itemGrants,['bundle:operator_pack','character:kairo','character:rook']);
 assert.equal(offers.get('bundle:operator_pack').coinGrant,1000);
 assert.equal(offers.get('bundle:scout_kit').coinPrice,800);assert.equal(offers.get('bundle:scout_kit').coinGrant,100);
 assert.equal(offers.get('character:ahmed').coinPrice,0);assert.equal(offers.get('character:ahmed').priceKobo,null);
 assert.equal(offers.get('takedown:silent_approach').coinPrice,600);assert.equal(offers.get('takedown:close_quarters').coinPrice,null);
 assert.equal(catalogue.products.filter(p=>p.testOnly).length,8);
 assert.equal(offers.get('bundle:operator_pack').priceKobo,250000);
 assert.equal(offers.get('bundle:covert_pack').priceKobo,201500);
 assert.equal(offers.get('credits-100').priceKobo,200000);
 assert.ok(catalogue.products.filter(p=>p.priceKobo!==null).every(p=>p.priceKobo>=200000));
 const preview=JSON.parse(await readFile(new URL('../config/catalogue-preview.json',import.meta.url),'utf8'));
 assert.equal(preview.length,20);assert.ok(preview.every(p=>!p.enabled));
 assert.equal(preview.filter(p=>p.purchaseType==='coins').length,11);
 assert.equal(preview.filter(p=>p.purchaseType==='included').length,1);
});

test('takedown cash prices stay in the approved range with exact permanent grants and no live checkout',()=>{
 for(const [sku,price] of [['takedown:silent_approach',200000],['takedown:close_quarters',250000],['takedown:blade_work',300000]]) {
  const p=catalogue.products.find(p=>p.sku===sku);
  assert.equal(p.priceKobo,price);assert.ok(price>=200000&&price<=300000);
  assert.deepEqual(p.itemGrants,[sku]);assert.equal(p.coinGrant,0);assert.equal(p.testOnly,true);
  const row={...product,sku,price_kobo:String(price),coin_cost:p.coinPrice,item_grants:p.itemGrants};
  assert.equal(productView(row,config).price,price/100);assert.equal(productView(row,config).purchaseType,'cash');
  assert.equal(productView(row,{...config,mode:'live',liveApproved:true}).enabled,false);
 }
});
