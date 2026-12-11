import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Ledger} from '../src/ledger.ts';
import type {InvoiceInput} from '../src/business-types.ts';
function setup(){
 const l=new Ledger(':memory:');
 for(const [code,type] of [['stock','asset'],['ar','asset'],['cash','asset'],['input','asset'],['ap','liability'],['output','liability'],['sales','revenue'],['cost','expense']] as const)l.addAccount({code,name:code,type});
 l.partner({code:'P',name:'Partner',kind:'both',taxId:'',address:'',terms:30});l.warehouse({code:'W',name:'Magazina'});
 l.item({code:'I',name:'Mall',kind:'goods',unit:'copë',inventory:'stock',income:'sales',expense:'cost'});
 return l;
}
const purchase:InvoiceInput={kind:'purchase',number:'B1',date:'2026-12-01',due:'2026-12-31',partner:'P',warehouse:'W',control:'ap',vatAccount:'input',lines:[{item:'I',quantity:10,price:1000,vat:2000}]};
const sale:InvoiceInput={...purchase,kind:'sale',number:'S1',date:'2026-12-02',control:'ar',vatAccount:'output',lines:[{item:'I',quantity:3,price:2000,vat:2000}]};
test('purchase sale and partial receipt reconcile ledger, inventory and debt',()=>{const l=setup();try{l.invoice(purchase);const id=l.invoice(sale);l.payment({invoice:id,date:'2026-12-03',number:'M1',cash:'cash',amount:3000});const b=l.business();assert.equal(b.stock[0].quantity,7);assert.equal(b.stock[0].value,7000);assert.equal(b.invoices.find(i=>i.id===id)?.total,7200);assert.equal(b.invoices.find(i=>i.id===id)?.paid,3000);const t=l.snapshot().trial;assert.equal(t.find(x=>x.code==='ar')?.balance,4200);assert.equal(t.find(x=>x.code==='cost')?.balance,3000);assert.equal(t.reduce((a,x)=>a+x.balance,0),0);assert.throws(()=>l.reverse(b.invoices.find(i=>i.id===id)!.entry_id,'2026-12-03'));}finally{l.close();}});
test('insufficient stock, duplicate document, invalid date and overpayment rollback',()=>{const l=setup();try{assert.throws(()=>l.invoice(sale));assert.equal(l.business().invoices.length,0);l.invoice(purchase);assert.throws(()=>l.invoice(purchase));assert.equal(l.business().stock[0].quantity,10);const id=l.invoice(sale);assert.throws(()=>l.payment({invoice:id,date:'2026-12-03',number:'M1',cash:'cash',amount:7201}));assert.throws(()=>l.invoice({...purchase,number:'B2',date:'2026-11-30'}));assert.equal(l.business().stock[0].quantity,7);assert.equal(l.business().payments.length,0);}finally{l.close();}});
