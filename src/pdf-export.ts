import type {Ledger} from './ledger.ts';
import type {ExportScope} from './export-types.ts';
import {buildExcel} from './excel-export.ts';
const escapeHtml=(v:unknown)=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
const cash=(n:number)=>new Intl.NumberFormat('sq-AL',{minimumFractionDigits:2,maximumFractionDigits:2}).format(n);
function doc(title:string,body:string,landscape:boolean){
 return '<!doctype html><html lang="sq"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src &apos;none&apos;; style-src &apos;unsafe-inline&apos;; base-uri &apos;none&apos;; form-action &apos;none&apos;"><title>'+escapeHtml(title)+'</title><style>'+
 '@page{size:A4 '+(landscape?'landscape':'portrait')+';margin:13mm 11mm 15mm}*{box-sizing:border-box}body{font-family:"Segoe UI",Arial,sans-serif;color:#28212b;margin:0;font-size:10pt}h1{font-size:21pt;color:#401133;margin:0 0 5mm}h2{font-size:13pt;color:#401133;margin:6mm 0 2mm}p{margin:2mm 0;line-height:1.4}.brand{font-size:11pt;letter-spacing:1.7px;font-weight:700;color:#424A7B;border-bottom:2px solid #401133;padding-bottom:3mm;margin-bottom:4mm}.meta{color:#424A7B;font-size:9pt;margin-bottom:4mm}.report+ .report{break-before:page}table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:8.5pt}thead{display:table-header-group}th,td{padding:2mm 1.4mm;border-bottom:0.3mm solid #ded3d9;text-align:left;vertical-align:top;overflow-wrap:anywhere}th{background:#BCD5AA;color:#401133;font-weight:700}tbody tr:nth-child(even){background:#F1EAE9}tr{break-inside:avoid}.number{text-align:right;font-variant-numeric:tabular-nums}.total td{font-weight:700;background:#E4E5ED;color:#401133}.wide table{font-size:7pt}.wide th,.wide td{padding:1.5mm 1mm}.facts{display:grid;grid-template-columns:1fr 1fr;gap:4mm;border:1px solid #ded3d9;padding:4mm;margin:5mm 0}.facts p{margin:0 0 2mm}.totals{width:53%;margin:5mm 0 5mm auto;break-inside:avoid}.disclaimer{color:#424A7B;border-top:1px solid #ded3d9;padding-top:3mm;font-size:9pt}'+
 '</style></head><body>'+body+'</body></html>';
}
function renderCell(value:unknown,format:string|undefined){
 if(value instanceof Date)return value.toISOString().slice(0,10);
 if(typeof value==='number'){
  if(format?.includes('%'))return cash(value*100)+'%';
  if(format?.includes('0.00'))return cash(value);
  return String(value);
 }
 return String(value??'');
}
export function reportHtml(ledger:Ledger,scope:ExportScope){
 const book=buildExcel(ledger,scope);
 const body=book.worksheets.map(ws=>{
  const count=ws.getRow(4).cellCount;
  const widths=Array.from({length:count},(_,i)=>ws.getColumn(i+1).width??20);
  const sum=widths.reduce((a,b)=>a+b,0);
  const cols='<colgroup>'+widths.map(w=>'<col style="width:'+(w/sum*100).toFixed(2)+'%">').join('')+'</colgroup>';
  const row=(n:number,tag:'th'|'td')=>Array.from({length:count},(_,i)=>{const cell=ws.getCell(n,i+1);const numeric=typeof cell.value==='number'&&tag==='td';return '<'+tag+(numeric?' class="number"':'')+'>'+escapeHtml(renderCell(cell.value,cell.numFmt))+'</'+tag+'>';}).join('');
  let rows='';
  for(let n=5;n<=ws.rowCount;n++)rows+='<tr'+(ws.getCell(n,1).value==='TOTALI'?' class="total"':'')+'>'+row(n,'td')+'</tr>';
  if(!rows)rows='<tr><td colspan="'+count+'">Nuk ka të dhëna.</td></tr>';
  return '<section class="report'+(count>9?' wide':'')+'"><div class="brand">SIDONANCE / RAPORT</div><h1>'+escapeHtml(ws.name)+'</h1><div class="meta">'+escapeHtml(ws.getCell('A2').value)+'<br>'+escapeHtml(ws.getCell('A3').value)+'</div><table>'+cols+'<thead><tr>'+row(4,'th')+'</tr></thead><tbody>'+rows+'</tbody></table></section>';
 }).join('');
 return doc('Sidonance – Raport',body,true);
}
export function invoiceHtml(ledger:Ledger,id:number){
 if(!Number.isSafeInteger(id)||id<1)throw Error('Fatura nuk është e vlefshme.');
 const s=ledger.snapshot(),b=ledger.business(),i=b.invoices.find(v=>v.id===id);
 if(!i)throw Error('Fatura nuk ekziston.');
 const p=b.partners.find(v=>v.code===i.partner),w=b.warehouses.find(v=>v.code===i.warehouse),items=new Map(b.items.map(v=>[v.code,v]));
 const e=escapeHtml,amount=(n:number)=>cash(n/100),sale=i.kind==='sale';
 const row=(v:unknown[])=>'<tr>'+v.map((x,j)=>'<td'+(j>=2?' class="number"':'')+'>'+e(x)+'</td>').join('')+'</tr>';
 const rows=ledger.invoiceLines(id).map(l=>{const item=items.get(String(l.item));return row([l.item,item?.name??'',l.quantity,amount(Number(l.price)),cash(Number(l.vat)/100)+'%',amount(Number(l.net)),amount(Number(l.tax)),amount(Number(l.net)+Number(l.tax))]);}).join('');
 const title='Faturë '+(sale?'shitjeje':'blerjeje');
 const body='<div class="brand">SIDONANCE / DOKUMENT I BRENDSHËM</div><h1>'+title+' #'+e(i.number)+'</h1><p>JO E FISKALIZUAR · ALL</p><div class="facts"><div><h2>Kompania</h2><p>'+e(s.company)+'</p><h2>'+(sale?'Klienti':'Furnitori')+'</h2><p>'+e(p?.name??i.partner)+'</p><p>NUIS / NIPT: '+e(p?.taxId??'')+'</p><p>'+e(p?.address??'')+'</p></div><div><h2>Dokumenti</h2><p>Data: '+e(i.date)+'</p><p>Afati: '+e(i.due)+'</p><p>Magazina: '+e(w?.name??'—')+'</p><p>Veprimi kontabël: #'+i.entry_id+'</p></div></div><table><colgroup><col style="width:10%"><col style="width:24%"><col style="width:8%"><col style="width:12%"><col style="width:10%"><col style="width:12%"><col style="width:12%"><col style="width:12%"></colgroup><thead><tr>'+['Kodi','Artikulli','Sasia','Çmimi','TVSH %','Neto','TVSH','Totali'].map(v=>'<th>'+v+'</th>').join('')+'</tr></thead><tbody>'+rows+'</tbody></table><table class="totals"><tbody>'+[['Neto',i.net],['TVSH',i.tax],['Totali',i.total],['Likuiduar',i.paid],['Mbetur',i.total-i.paid]].map(([label,n])=>'<tr class="'+(label==='Totali'?'total':'')+'"><td>'+e(label)+'</td><td class="number">'+amount(Number(n))+'</td></tr>').join('')+'</tbody></table><p class="disclaimer">Dokument i brendshëm kontabël. Nuk zëvendëson faturën e fiskalizuar kur ajo kërkohet ligjërisht.</p>';
 return doc(title,body,false);
}