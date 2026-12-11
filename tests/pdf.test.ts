import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Ledger} from '../src/ledger.ts';
import {reportHtml,invoiceHtml} from '../src/pdf-export.ts';
test('report HTML contains escaped text, Albanian labels, and print layout',()=>{
 const l=new Ledger(':memory:');
 try{
  l.company('Kompania <script>');l.addAccount({code:'001',name:'<img src=x>',type:'asset'});l.addAccount({code:'002',name:'Kapitali',type:'equity'});
  l.post({date:'2026-12-01',memo:'Kapital',lines:[{account:'001',debit:12345,credit:0},{account:'002',debit:0,credit:12345}]});
  const html=reportHtml(l,'trial');
  assert.match(html,/Bilanci provues/);assert.match(html,/A4 landscape/);assert.match(html,/&lt;img src=x&gt;/);assert.doesNotMatch(html,/<img src=x>/);assert.match(html,/001/);assert.match(html,/TOTALI/);assert.match(html,/123[.,]45/);
  assert.match(reportHtml(l,'all'),/Gjendja e stokut/);
 }finally{l.close();}
});
test('individual invoice HTML uses recorded totals and non-fiscal label',()=>{
 const l=new Ledger(':memory:');
 try{
  for(const [code,type] of [['ar','asset'],['vat','liability'],['sales','revenue'],['cost','expense']] as const)l.addAccount({code,name:code,type});
  l.partner({code:'P',name:'Partner & Co',kind:'customer',taxId:'0012',address:'Tiranë',terms:30});
  l.item({code:'S',name:'Shërbim',kind:'service',unit:'orë',inventory:'',income:'sales',expense:'cost'});
  const id=l.invoice({kind:'sale',number:'001',date:'2026-12-01',due:'2026-12-31',partner:'P',warehouse:'',control:'ar',vatAccount:'vat',lines:[{item:'S',quantity:2,price:1000,vat:2000}]});
  const html=invoiceHtml(l,id);assert.match(html,/A4 portrait/);assert.match(html,/JO E FISKALIZUAR/);assert.match(html,/Partner &amp; Co/);assert.match(html,/24[.,]00/);assert.match(html,/0012/);assert.throws(()=>invoiceHtml(l,id+1));
 }finally{l.close();}
});