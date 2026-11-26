import test from 'node:test';
import assert from 'node:assert/strict';
import { quote, unitPrice, DELIVERY, PricingError } from '../src/pricing.js';
const product = {id:1,name:'Тестовый букет',price:12500,sized:0,hidden:0};
const db = {prepare(sql){
  if(sql.startsWith('SELECT * FROM products'))return {get(id){return id===1?product:null}};
  if(sql.startsWith('SELECT 1 FROM showcase'))return {get(storeId,id){return storeId==='store-a'&&id===1?{ok:1}:null}};
  throw new Error('Unexpected query '+sql);
}};
test('fixed 25 BYN delivery',()=>{ assert.equal(DELIVERY.fee,2500); const q=quote(db,[{productId:1,size:'s',qty:2,addons:['card']}],null,false,'store-a');assert.equal(q.subtotal,25300);assert.equal(q.delivery,2500);assert.equal(q.total,27800); });
test('bouquet count does not increase add-on count',()=>{ const q=quote(db,[{productId:1,size:'s',qty:3,addons:['ribbon']}],null,false,'store-a');assert.equal(q.lines[0].unit,12500);assert.equal(q.lines[0].sum,37750);assert.equal(q.lines[0].addonDetails[0].qty,1); });
test('reject incompatible wrapping',()=>{assert.throws(()=>unitPrice(product,'s',['wrap-kraft','wrap-premium']), PricingError)});
test('reject product from another store',()=>{assert.throws(()=>quote(db,[{productId:1,size:'s',qty:1,addons:[]}],null,false,'store-b'),/нет в выбранном магазине/)});
test('reject unknown add-on',()=>{assert.throws(()=>unitPrice(product,'s',['bad-addon']),PricingError)});
test('itemized bouquet and addon amounts match final line total',()=>{
 const q=quote(db,[{productId:1,size:'s',qty:2,addons:['card','ribbon']}],null,false,'store-a');
 const line=q.lines[0];
 assert.equal(line.baseUnit,12500);
 assert.equal(line.baseSum,25000);
 assert.deepEqual(line.addonDetails.map(a=>[a.id,a.sum]),[['card',300],['ribbon',250]]);
 assert.equal(line.baseSum+line.addonDetails.reduce((s,a)=>s+a.sum,0),line.sum);
 assert.equal(q.subtotal,line.sum);
});

test('selected addon count is independent and fully itemized',()=>{const q=quote(db,[{productId:1,size:'s',qty:5,addons:['card'],addonCounts:{card:2}}],null,false,'store-a');assert.equal(q.lines[0].baseSum,62500);assert.equal(q.lines[0].addonDetails[0].sum,600);assert.equal(q.subtotal,63100);});
test('pickup is free even for low value order',()=>{const q=quote(db,[{productId:1,size:'s',qty:1,addons:[]}],null,false,'store-a','pickup');assert.equal(q.delivery,0);assert.equal(q.total,12500);});
test('reject add-on injected without selection',()=>{assert.throws(()=>quote(db,[{productId:1,size:'s',qty:1,addons:[],addonCounts:{card:2}}],null,false,'store-a'),/Некорректный список/);});
