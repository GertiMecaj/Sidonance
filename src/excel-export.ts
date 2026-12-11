import ExcelJS from 'exceljs';
import type {Ledger} from './ledger.ts';
import type {AccountType} from './types.ts';
import type {Invoice} from './business-types.ts';
import {exportScopes,type ExportScope} from './export-types.ts';

type Cell=string|number|Date|null;
type Column={label:string;width:number;format?:string};
const col=(label:string,width=20,format?:string):Column=>({label,width,format});
const currency=(label:string)=>col(label+' (ALL)',19,'#,##0.00;[Red](#,##0.00);0.00');
const day=(label:string)=>col(label,15,'yyyy-mm-dd');
const date=(value:string)=>new Date(value+'T00:00:00.000Z');
const money=(minor:number)=>minor/100;
const types:Record<AccountType,string>={asset:'Aktive',liability:'Detyrime',equity:'Kapital',revenue:'Të ardhura',expense:'Shpenzime'};
const kind=(v:string)=>v==='sale'?'Shitje':'Blerje';
const partnerKind=(v:string)=>v==='both'?'Klient / Furnitor':v==='customer'?'Klient':'Furnitor';
const localDate=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')};

export function buildExcel(ledger:Ledger,scope:ExportScope){
 if(!exportScopes.includes(scope))throw Error('Raporti nuk është i vlefshëm.');
 const s=ledger.snapshot(),b=ledger.business(),book=new ExcelJS.Workbook();
 book.creator='Sidonance';book.created=new Date();book.title='Sidonance – '+s.company;
 const matches=(x:ExportScope)=>scope==='all'||scope===x;
 const party=new Map(b.partners.map(p=>[p.code,p.name]));
 const item=new Map(b.items.map(p=>[p.code,p.name]));
 const account=new Map(s.accounts.map(a=>[a.code,a.name]));
 const invoice=new Map(b.invoices.map(i=>[i.id,i]));
 const warehouse=new Map(b.warehouses.map(w=>[w.code,w.name]));
 function sheet(name:string,columns:Column[],rows:Cell[][],description='Të dhënat e regjistruara në momentin e eksportit.',total?:Cell[]){
  if(rows.length+4+(total?1:0)>1_048_576)throw Error('Raporti '+name+' tejkalon kufirin e rreshtave në Excel.');
  const ws=book.addWorksheet(name,{views:[{state:'frozen',ySplit:4}],properties:{defaultRowHeight:19}});
  columns.forEach((c,i)=>{const x=ws.getColumn(i+1);x.width=c.width;if(c.format)x.numFmt=c.format;});
  for(const [row,value] of [[1,name],[2,s.company+' | ALL | '+localDate()],[3,description]] as const){
   ws.mergeCells(row,1,row,columns.length);const cell=ws.getCell(row,1);cell.value=value;
   cell.font={name:'Calibri',size:row===1?16:11,bold:row===1,color:{argb:row===1?'FFFFFFFF':'FF424A7B'}};
   if(row===1){cell.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF401133'}};ws.getRow(row).height=29;}
  }
  const header=ws.addRow(columns.map(c=>c.label));header.height=25;
  header.eachCell(cell=>{cell.font={name:'Calibri',bold:true,color:{argb:'FF401133'}};cell.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FFBCD5AA'}};cell.alignment={vertical:'middle',wrapText:true};});
  for(const values of rows){const row=ws.addRow(values);row.eachCell({includeEmpty:true},(cell,index)=>{cell.font={name:'Calibri',color:{argb:'FF28212B'}};if(row.number%2===0)cell.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FFF1EAE9'}};if(columns[index-1]?.format)cell.numFmt=columns[index-1].format!;});}
  ws.autoFilter={from:{row:4,column:1},to:{row:Math.max(4,4+rows.length),column:columns.length}};
  if(total){const row=ws.addRow(total);row.eachCell({includeEmpty:true},(cell,index)=>{cell.font={bold:true,color:{argb:'FFFFFFFF'}};cell.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF424A7B'}};if(columns[index-1]?.format)cell.numFmt=columns[index-1].format!;});}
 }
 if(scope==='all')sheet('Përmbledhje',[col('Treguesi',38),col('Vlera',35)],[['Kompania',s.company],['Data e eksportit',localDate()],['Monedha','ALL'],['Periudha e mbyllur deri më',s.lockedThrough||'—'],['Llogari',s.accounts.length],['Veprime kontabël',s.entries.length],['Fatura shitjeje',b.invoices.filter(i=>i.kind==='sale').length],['Fatura blerjeje',b.invoices.filter(i=>i.kind==='purchase').length],['Partnerë',b.partners.length],['Artikuj',b.items.length],['Magazina',b.warehouses.length]],'Eksport i të dhënave operative; jo kopje rezervë e databazës.');
 if(matches('accounts'))sheet('Plani kontabël',[col('Kodi'),col('Emërtimi',42),col('Lloji')],s.accounts.map(a=>[a.code,a.name,types[a.type]]));
 if(matches('journal')){
  sheet('Ditari',[col('Nr. veprimi',15),day('Data'),col('Përshkrimi',52),currency('Shuma'),col('Stornim i nr.',18)],s.entries.map(e=>[e.id,date(e.date),e.memo,money(e.total),e.reversal_of]));
  sheet('Rreshtat e ditarit',[col('Nr. veprimi',15),day('Data'),col('Përshkrimi',45),col('Kodi i llogarisë'),col('Llogaria',40),currency('Debit'),currency('Kredit')],s.entries.flatMap(e=>ledger.entryLines(e.id).map(l=>[e.id,date(e.date),e.memo,l.account,account.get(l.account)??'',money(l.debit),money(l.credit)])));
 }
 if(matches('trial')){
  const d=s.trial.reduce((n,a)=>n+a.debit,0),c=s.trial.reduce((n,a)=>n+a.credit,0);
  sheet('Bilanci provues',[col('Kodi'),col('Llogaria',42),col('Lloji'),currency('Debit'),currency('Kredit'),currency('Saldo D-K')],s.trial.map(a=>[a.code,a.name,types[a.type],money(a.debit),money(a.credit),money(a.balance)]),'Bilanci kumulativ i të gjitha veprimeve. Saldo = Debit − Kredit.',['TOTALI',null,null,money(d),money(c),money(d-c)]);
 }
 for(const [scopeId,partyType,label,invoiceType] of [['customers','customer','Klientët','sale'],['suppliers','supplier','Furnitorët','purchase']] as const){
  if(!matches(scopeId))continue;
  sheet(label,[col('Kodi'),col('Emërtimi',42),col('Lloji'),col('NUIS / NIPT'),col('Adresa',48),col('Afati (ditë)'),currency('Saldo e hapur')],b.partners.filter(p=>p.kind===partyType||p.kind==='both').map(p=>[p.code,p.name,partnerKind(p.kind),p.taxId,p.address,p.terms,money(b.invoices.filter(i=>i.partner===p.code&&i.kind===invoiceType).reduce((n,i)=>n+i.total-i.paid,0))]));
 }
 if(matches('items'))sheet('Artikujt',[col('Kodi'),col('Emërtimi',40),col('Lloji'),col('Njësia'),col('Llogaria e inventarit',25),col('Llogaria e të ardhurave',26),col('Llogaria e kostos',25)],b.items.map(i=>[i.code,i.name,i.kind==='goods'?'Mall':'Shërbim',i.unit,i.inventory,i.income,i.expense]));
 if(matches('stock')){
  sheet('Magazinat',[col('Kodi'),col('Emërtimi',45)],b.warehouses.map(w=>[w.code,w.name]));
  sheet('Gjendja e stokut',[col('Kodi i magazinës'),col('Magazina',35),col('Kodi i artikullit'),col('Artikulli',38),col('Sasia'),currency('Vlera')],b.stock.map(x=>[x.warehouse,warehouse.get(x.warehouse)??'',x.item,item.get(x.item)??'',x.quantity,money(x.value)]),'Gjendja aktuale, kosto mesatare lëvizëse.');
 }
 function invoices(name:string,list:Invoice[]){
  sheet(name,[col('ID',12),col('Numri'),day('Data'),day('Afati'),col('Kodi i partnerit'),col('Partneri',36),col('Magazina'),col('Llogaria'),currency('Neto'),currency('TVSH'),currency('Totali'),currency('Likuiduar'),currency('Mbetur'),col('Nr. veprimi',16)],list.map(i=>[i.id,i.number,date(i.date),date(i.due),i.partner,party.get(i.partner)??'',i.warehouse??'',i.control,money(i.net),money(i.tax),money(i.total),money(i.paid),money(i.total-i.paid),i.entry_id]),'Dokumente të brendshme, jo të fiskalizuara.');
  sheet('Rreshtat - '+name,[col('ID fature',12),col('Numri'),day('Data'),col('Kodi i artikullit'),col('Artikulli',35),col('Sasia'),currency('Çmimi pa TVSH'),col('TVSH',14,'0.00%'),currency('Neto'),currency('TVSH'),currency('Kosto')],list.flatMap(i=>ledger.invoiceLines(i.id).map(l=>[i.id,i.number,date(i.date),String(l.item),item.get(String(l.item))??'',Number(l.quantity),money(Number(l.price)),Number(l.vat)/10000,money(Number(l.net)),money(Number(l.tax)),money(Number(l.cost))])));
 }
 if(matches('sales'))invoices('Shitjet',b.invoices.filter(i=>i.kind==='sale'));
 if(matches('purchases'))invoices('Blerjet',b.invoices.filter(i=>i.kind==='purchase'));
 if(matches('payments'))sheet('Arka dhe banka',[col('ID',12),col('Numri'),day('Data'),col('Lloji'),col('ID fature'),col('Nr. fature'),col('Partneri',36),col('Llogaria'),currency('Shuma'),col('Nr. veprimi')],b.payments.map(p=>{const i=invoice.get(p.invoice);return [p.id,p.number,date(p.date),i?.kind==='sale'?'Arkëtim':'Pagesë',p.invoice,i?.number??'',party.get(i?.partner??'')??'',p.cash,money(p.amount),p.entry_id];}));
 if(matches('open'))sheet('Detyrimet',[col('Lloji'),col('Kodi i partnerit'),col('Partneri',35),col('Numri'),day('Data'),day('Afati'),currency('Totali'),currency('Likuiduar'),currency('Mbetur'),col('Statusi')],b.invoices.filter(i=>i.total>i.paid).map(i=>[kind(i.kind),i.partner,party.get(i.partner)??'',i.number,date(i.date),date(i.due),money(i.total),money(i.paid),money(i.total-i.paid),i.due<localDate()?'Në vonesë':'Në afat']));
 return book;
}
