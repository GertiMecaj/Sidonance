import {test} from 'node:test';
import assert from 'node:assert/strict';
import ExcelJS from 'exceljs';
import {Ledger} from '../src/ledger.ts';
import {buildExcel} from '../src/excel-export.ts';
test('native xlsx round trip preserves account codes, money and literal strings',async()=>{
 const l=new Ledger(':memory:');
 try{
  l.addAccount({code:'001',name:'=1+1',type:'asset'});l.addAccount({code:'002',name:'Kapitali',type:'equity'});
  l.post({date:'2026-12-01',memo:'Kapital',lines:[{account:'001',debit:12345,credit:0},{account:'002',debit:0,credit:12345}]});
  const book=buildExcel(l,'all'),loaded=new ExcelJS.Workbook();await loaded.xlsx.load(await book.xlsx.writeBuffer());
  assert.equal(loaded.worksheets.length,16);
  const accounts=loaded.getWorksheet('Plani kontabël')!;assert.equal(accounts.getCell('A5').value,'001');assert.equal(accounts.getCell('B5').value,'=1+1');
  const trial=loaded.getWorksheet('Bilanci provues')!;assert.equal(trial.getCell('D5').value,123.45);assert.equal(trial.getCell('E6').value,123.45);assert.equal(trial.getCell('F7').value,0);
  const journal=loaded.getWorksheet('Rreshtat e ditarit')!;assert.equal(journal.getCell('F5').value,123.45);assert.ok(journal.getCell('B5').value instanceof Date);
  assert.equal(buildExcel(l,'sales').worksheets.length,2);
 }finally{l.close();}
});
test('invoice and stock export reconcile numeric VAT and outstanding',()=>{
 const l=new Ledger(':memory:');
 try{
  for(const [code,type] of [['stock','asset'],['ar','asset'],['ap','liability'],['vat','liability'],['sales','revenue'],['cost','expense']] as const)l.addAccount({code,name:code,type});
  l.partner({code:'P',name:'Partner',kind:'both',taxId:'001234',address:'Tiranë',terms:30});l.warehouse({code:'W',name:'Magazina'});l.item({code:'I',name:'Mall',kind:'goods',unit:'copë',inventory:'stock',income:'sales',expense:'cost'});
  l.invoice({kind:'purchase',number:'B1',date:'2026-12-01',due:'2026-12-31',partner:'P',warehouse:'W',control:'ap',vatAccount:'',lines:[{item:'I',quantity:10,price:1000,vat:0}]});
  l.invoice({kind:'sale',number:'S1',date:'2026-12-02',due:'2026-12-31',partner:'P',warehouse:'W',control:'ar',vatAccount:'vat',lines:[{item:'I',quantity:3,price:2000,vat:2000}]});
  const w=buildExcel(l,'all');assert.equal(w.getWorksheet('Shitjet')!.getCell('K5').value,72);assert.equal(w.getWorksheet('Rreshtat - Shitjet')!.getCell('H5').value,0.2);assert.equal(w.getWorksheet('Gjendja e stokut')!.getCell('E5').value,7);assert.equal(w.getWorksheet('Gjendja e stokut')!.getCell('F5').value,70);
 }finally{l.close();}
});