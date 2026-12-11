import {DatabaseSync} from 'node:sqlite';
import type {Account,AccountType,JournalInput,Entry,Trial,Line,Snapshot} from './types.ts';

import type {Partner,Warehouse,Item,InvoiceInput,Invoice,PaymentInput,Payment,Stock,BusinessSnapshot,InvoiceLine} from './business-types.ts';
const TYPES:AccountType[]=['asset','liability','equity','revenue','expense'];
const MAX=100_000_000_000;
function checkDate(value:string){
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))throw Error('Data nuk është e vlefshme.');
 const d=new Date(value+'T00:00:00Z');
 if(!Number.isFinite(d.getTime())||d.toISOString().slice(0,10)!==value)throw Error('Data nuk është e vlefshme.');
}
function clean(s:string,n:number){if(typeof s!=='string'||!s.trim()||s.trim().length>n)throw Error('Plotësoni të dhënat e kërkuara.');return s.trim();}
export class Ledger {
 readonly db:DatabaseSync;
 constructor(path:string){
  this.db=new DatabaseSync(path);
  this.db.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL;');
  const v=Number(this.db.prepare('PRAGMA user_version').get()?.user_version);
  if(v>2)throw Error('Databaza është nga një version më i ri.');
  if(v===0)this.db.exec(`BEGIN;
  CREATE TABLE accounts(code TEXT PRIMARY KEY,name TEXT NOT NULL,type TEXT NOT NULL CHECK(type IN ('asset','liability','equity','revenue','expense')));
  CREATE TABLE entries(id INTEGER PRIMARY KEY,date TEXT NOT NULL,memo TEXT NOT NULL,reversal_of INTEGER UNIQUE REFERENCES entries(id),created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
  CREATE TABLE lines(id INTEGER PRIMARY KEY,entry_id INTEGER NOT NULL REFERENCES entries(id),account TEXT NOT NULL REFERENCES accounts(code),debit INTEGER NOT NULL CHECK(debit>=0),credit INTEGER NOT NULL CHECK(credit>=0),CHECK((debit>0 AND credit=0) OR (credit>0 AND debit=0)));
  CREATE INDEX lines_account ON lines(account);CREATE INDEX entries_date ON entries(date);
  CREATE TABLE settings(key TEXT PRIMARY KEY,value TEXT NOT NULL);
  INSERT INTO settings VALUES ('company','Kompania ime'),('locked','');
  CREATE TABLE audit(id INTEGER PRIMARY KEY,action TEXT NOT NULL,detail TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
  PRAGMA user_version=1; COMMIT;`);
  if(v<2){
  if(v===1&&path!==':memory:')this.backup(path+'.before-v2-'+Date.now()+'.sqlite');
  this.db.exec(`BEGIN;
   CREATE TABLE partners(code TEXT PRIMARY KEY,name TEXT NOT NULL,kind TEXT NOT NULL CHECK(kind IN ('customer','supplier','both')),taxId TEXT NOT NULL,address TEXT NOT NULL,terms INTEGER NOT NULL CHECK(terms>=0));
   CREATE TABLE warehouses(code TEXT PRIMARY KEY,name TEXT NOT NULL);
   CREATE TABLE items(code TEXT PRIMARY KEY,name TEXT NOT NULL,kind TEXT NOT NULL CHECK(kind IN ('goods','service')),unit TEXT NOT NULL,inventory TEXT REFERENCES accounts(code),income TEXT NOT NULL REFERENCES accounts(code),expense TEXT NOT NULL REFERENCES accounts(code));
   CREATE TABLE stock(warehouse TEXT NOT NULL REFERENCES warehouses(code),item TEXT NOT NULL REFERENCES items(code),quantity INTEGER NOT NULL CHECK(quantity>=0),value INTEGER NOT NULL CHECK(value>=0),PRIMARY KEY(warehouse,item));
   CREATE TABLE invoices(id INTEGER PRIMARY KEY,kind TEXT NOT NULL CHECK(kind IN ('sale','purchase')),number TEXT NOT NULL,date TEXT NOT NULL,due TEXT NOT NULL,partner TEXT NOT NULL REFERENCES partners(code),warehouse TEXT REFERENCES warehouses(code),control TEXT NOT NULL REFERENCES accounts(code),net INTEGER NOT NULL,tax INTEGER NOT NULL,total INTEGER NOT NULL,entry_id INTEGER NOT NULL UNIQUE REFERENCES entries(id),UNIQUE(kind,partner,number));
   CREATE TABLE invoice_lines(id INTEGER PRIMARY KEY,invoice INTEGER NOT NULL REFERENCES invoices(id),item TEXT NOT NULL REFERENCES items(code),quantity INTEGER NOT NULL,price INTEGER NOT NULL,vat INTEGER NOT NULL,net INTEGER NOT NULL,tax INTEGER NOT NULL,cost INTEGER NOT NULL);
   CREATE TABLE payments(id INTEGER PRIMARY KEY,invoice INTEGER NOT NULL REFERENCES invoices(id),date TEXT NOT NULL,number TEXT NOT NULL UNIQUE,cash TEXT NOT NULL REFERENCES accounts(code),amount INTEGER NOT NULL CHECK(amount>0),entry_id INTEGER NOT NULL UNIQUE REFERENCES entries(id));
   PRAGMA user_version=2; COMMIT;`);
  }
 }
 private txn<T>(fn:()=>T):T{this.db.exec('BEGIN IMMEDIATE');try{const r=fn();this.db.exec('COMMIT');return r;}catch(e){this.db.exec('ROLLBACK');throw e;}}
 private audit(action:string,detail:string){this.db.prepare('INSERT INTO audit(action,detail) VALUES (?,?)').run(action,detail);}
 private setting(key:string){return String(this.db.prepare('SELECT value FROM settings WHERE key=?').get(key)?.value??'');}
 addAccount(a:Account){const code=clean(a.code,32),name=clean(a.name,160);if(!/^[A-Za-z0-9._-]+$/.test(code)||!TYPES.includes(a.type))throw Error('Kodi ose lloji i llogarisë nuk është i vlefshëm.');this.txn(()=>{this.db.prepare('INSERT INTO accounts VALUES (?,?,?)').run(code,name,a.type);this.audit('account.create',code);});}
 private insert(j:JournalInput,reversal:number|null){
  checkDate(j.date);if(j.date<=this.setting('locked'))throw Error('Periudha është e mbyllur.');
  const memo=clean(j.memo,500);if(!Array.isArray(j.lines)||j.lines.length<2||j.lines.length>500)throw Error('Duhen 2–500 rreshta.');
  let d=0,c=0;
  for(const l of j.lines){if(!l||!Number.isSafeInteger(l.debit)||!Number.isSafeInteger(l.credit)||l.debit<0||l.credit<0||l.debit>MAX||l.credit>MAX||((l.debit===0)===(l.credit===0)))throw Error('Vendosni një shumë pozitive vetëm në debit ose kredit.');if(!this.db.prepare('SELECT 1 FROM accounts WHERE code=?').get(l.account))throw Error('Llogaria nuk ekziston.');d+=l.debit;c+=l.credit;}
  if(d!==c||d===0||d>MAX)throw Error('Debiti dhe krediti duhet të jenë të barabartë.');
  const id=Number(this.db.prepare('INSERT INTO entries(date,memo,reversal_of) VALUES (?,?,?)').run(j.date,memo,reversal).lastInsertRowid);
  const q=this.db.prepare('INSERT INTO lines(entry_id,account,debit,credit) VALUES (?,?,?,?)');
  for(const l of j.lines)q.run(id,l.account,l.debit,l.credit);
  this.audit(reversal?'journal.reverse':'journal.post',String(id));return id;
 }
 post(j:JournalInput){return this.txn(()=>this.insert(j,null));}
 entryLines(id:number):Line[]{return this.db.prepare('SELECT account,debit,credit FROM lines WHERE entry_id=? ORDER BY id').all(id) as unknown as Line[];}
 reverse(id:number,date:string){return this.txn(()=>{if(this.db.prepare('SELECT 1 FROM invoices WHERE entry_id=? UNION SELECT 1 FROM payments WHERE entry_id=?').get(id,id))throw Error('Dokumenti duhet të korrigjohet nga moduli i origjinës; stornimi i tij nuk është ende i disponueshëm.');const e=this.db.prepare('SELECT * FROM entries WHERE id=?').get(id);if(!e||e.reversal_of!==null||this.db.prepare('SELECT 1 FROM entries WHERE reversal_of=?').get(id))throw Error('Veprimi nuk mund të stornëhet.');if(date<String(e.date))throw Error('Data e stornimit nuk mund të jetë më e hershme.');return this.insert({date,memo:'Stornim #'+id,lines:this.entryLines(id).map(l=>({account:l.account,debit:l.credit,credit:l.debit}))},id);});}
 lock(date:string){checkDate(date);this.txn(()=>{if(date<=this.setting('locked'))throw Error('Data duhet të jetë pas mbylljes ekzistuese.');this.db.prepare("UPDATE settings SET value=? WHERE key='locked'").run(date);this.audit('period.lock',date);});}
 company(name:string){this.txn(()=>{this.db.prepare("UPDATE settings SET value=? WHERE key='company'").run(clean(name,160));this.audit('company.rename',name);});}
 snapshot():Snapshot{
 const accounts=this.db.prepare('SELECT * FROM accounts ORDER BY code').all() as unknown as Account[];
 const entries=this.db.prepare('SELECT e.id,e.date,e.memo,e.reversal_of,SUM(l.debit) AS total FROM entries e JOIN lines l ON l.entry_id=e.id GROUP BY e.id ORDER BY e.date DESC,e.id DESC').all() as unknown as Entry[];
 const trial=this.db.prepare('SELECT a.code,a.name,a.type,COALESCE(SUM(l.debit),0) AS debit,COALESCE(SUM(l.credit),0) AS credit,COALESCE(SUM(l.debit-l.credit),0) AS balance FROM accounts a LEFT JOIN lines l ON l.account=a.code GROUP BY a.code ORDER BY a.code').all() as unknown as Trial[];
 return {accounts,entries,trial,lockedThrough:this.setting('locked'),company:this.setting('company')};
 }
 private accountType(code:string,type:AccountType){if(!this.db.prepare('SELECT 1 FROM accounts WHERE code=? AND type=?').get(code,type))throw Error('Llogaria '+code+' nuk ka llojin e duhur.');}
 private code(value:string){const x=clean(value,32);if(!/^[A-Za-z0-9._-]+$/.test(x))throw Error('Kodi nuk është i vlefshëm.');return x;}
 partner(p:Partner){if(!['customer','supplier','both'].includes(p.kind)||!Number.isInteger(p.terms)||p.terms<0||p.terms>3650)throw Error('Kartela nuk është e vlefshme.');this.txn(()=>{this.db.prepare('INSERT INTO partners VALUES (?,?,?,?,?,?)').run(this.code(p.code),clean(p.name,160),p.kind,String(p.taxId??'').trim().slice(0,64),String(p.address??'').trim().slice(0,500),p.terms);this.audit('partner.create',p.code);});}
 warehouse(w:Warehouse){this.txn(()=>{this.db.prepare('INSERT INTO warehouses VALUES (?,?)').run(this.code(w.code),clean(w.name,160));this.audit('warehouse.create',w.code);});}
 item(i:Item){if(!['goods','service'].includes(i.kind))throw Error('Lloji i artikullit nuk është i vlefshëm.');this.accountType(i.income,'revenue');this.accountType(i.expense,'expense');if(i.kind==='goods')this.accountType(i.inventory,'asset');this.txn(()=>{this.db.prepare('INSERT INTO items VALUES (?,?,?,?,?,?,?)').run(this.code(i.code),clean(i.name,160),i.kind,clean(i.unit,30),i.kind==='goods'?i.inventory:null,i.income,i.expense);this.audit('item.create',i.code);});}
 business():BusinessSnapshot{
 const all=<T>(sql:string)=>this.db.prepare(sql).all() as unknown as T[];
 return {partners:all<Partner>('SELECT * FROM partners ORDER BY code'),warehouses:all<Warehouse>('SELECT * FROM warehouses ORDER BY code'),items:all<Item>("SELECT code,name,kind,unit,COALESCE(inventory,'') AS inventory,income,expense FROM items ORDER BY code"),invoices:all<Invoice>("SELECT i.*,COALESCE(SUM(p.amount),0) AS paid FROM invoices i LEFT JOIN payments p ON p.invoice=i.id GROUP BY i.id ORDER BY i.date DESC,i.id DESC"),payments:all<Payment>('SELECT * FROM payments ORDER BY date DESC,id DESC'),stock:all<Stock>('SELECT * FROM stock ORDER BY warehouse,item')};
 }
 invoiceLines(id:number){return this.db.prepare('SELECT item,quantity,price,vat,net,tax,cost FROM invoice_lines WHERE invoice=? ORDER BY id').all(id);}
 invoice(i:InvoiceInput){return this.txn(()=>{
  if(!['sale','purchase'].includes(i.kind))throw Error('Lloji i faturës nuk është i vlefshëm.');
  checkDate(i.date);checkDate(i.due);if(i.due<i.date)throw Error('Afati nuk mund të paraprijë faturën.');
  const sale=i.kind==='sale',number=clean(i.number,64);
  const p=this.db.prepare('SELECT kind FROM partners WHERE code=?').get(i.partner);
  if(!p||!(p.kind==='both'||p.kind===(sale?'customer':'supplier')))throw Error('Zgjidhni partnerin e duhur.');
  this.accountType(i.control,sale?'asset':'liability');
  if(!Array.isArray(i.lines)||!i.lines.length||i.lines.length>100)throw Error('Duhen 1–100 rreshta.');
  if(i.warehouse&&!this.db.prepare('SELECT 1 FROM warehouses WHERE code=?').get(i.warehouse))throw Error('Magazina nuk ekziston.');
  const lines:Line[]=[],details:(InvoiceLine&{net:number;tax:number;cost:number})[]=[];
  let net=0,tax=0;
  const add=(account:string,debit:number,credit:number)=>{if(debit||credit)lines.push({account,debit,credit});};
  for(const l of i.lines){
   if(!Number.isSafeInteger(l.quantity)||l.quantity<1||l.quantity>1_000_000||!Number.isSafeInteger(l.price)||l.price<1||l.price>MAX||!Number.isInteger(l.vat)||l.vat<0||l.vat>10000)throw Error('Sasia, çmimi ose TVSH-ja nuk është e vlefshme.');
   const it=this.db.prepare('SELECT * FROM items WHERE code=?').get(l.item);if(!it)throw Error('Artikulli nuk ekziston.');
   const n=l.quantity*l.price;if(!Number.isSafeInteger(n)||n>MAX)throw Error('Vlera tejkalon kufirin.');
   const t=Number((BigInt(n)*BigInt(l.vat)+5000n)/10000n);net+=n;tax+=t;if(net+tax>MAX)throw Error('Totali tejkalon kufirin.');
   let cost=0;
   if(it.kind==='goods'){
    if(!i.warehouse)throw Error('Zgjidhni magazinën.');
    const latest=this.db.prepare('SELECT MAX(date) AS date FROM invoices WHERE warehouse=?').get(i.warehouse)?.date;
    if(latest&&i.date<String(latest))throw Error('Nuk lejohen dokumente të prapadatuara në këtë magazinë.');
    const st=this.db.prepare('SELECT quantity,value FROM stock WHERE warehouse=? AND item=?').get(i.warehouse,l.item);
    const qty=Number(st?.quantity??0),value=Number(st?.value??0);
    if(sale){if(qty<l.quantity)throw Error('Stok i pamjaftueshëm: '+l.item);cost=Number((BigInt(value)*BigInt(l.quantity)+BigInt(qty)/2n)/BigInt(qty));if(l.quantity===qty)cost=value;add(String(it.expense),cost,0);add(String(it.inventory),0,cost);}
    else{cost=n;add(String(it.inventory),n,0);}
    const q=sale?qty-l.quantity:qty+l.quantity,v=sale?value-cost:value+cost;
    if(q>1_000_000_000||v>MAX)throw Error('Kufiri i stokut është tejkaluar.');
    this.db.prepare('INSERT INTO stock VALUES (?,?,?,?) ON CONFLICT(warehouse,item) DO UPDATE SET quantity=excluded.quantity,value=excluded.value').run(i.warehouse,l.item,q,v);
   }else if(!sale)add(String(it.expense),n,0);
   if(sale)add(String(it.income),0,n);
   details.push({...l,net:n,tax:t,cost});
  }
  if(tax){this.accountType(i.vatAccount,sale?'liability':'asset');add(i.vatAccount,sale?0:tax,sale?tax:0);}
  add(i.control,sale?net+tax:0,sale?0:net+tax);
  const entry=this.insert({date:i.date,memo:(sale?'Shitje ':'Blerje ')+number+' / '+i.partner,lines},null);
  const id=Number(this.db.prepare('INSERT INTO invoices(kind,number,date,due,partner,warehouse,control,net,tax,total,entry_id) VALUES (?,?,?,?,?,?,?,?,?,?,?)').run(i.kind,number,i.date,i.due,i.partner,i.warehouse||null,i.control,net,tax,net+tax,entry).lastInsertRowid);
  const stmt=this.db.prepare('INSERT INTO invoice_lines(invoice,item,quantity,price,vat,net,tax,cost) VALUES (?,?,?,?,?,?,?,?)');
  for(const l of details)stmt.run(id,l.item,l.quantity,l.price,l.vat,l.net,l.tax,l.cost);
  this.audit('invoice.post',String(id));return id;
 });}
 payment(p:PaymentInput){return this.txn(()=>{
  checkDate(p.date);const i=this.db.prepare('SELECT i.*,COALESCE(SUM(p.amount),0) AS paid FROM invoices i LEFT JOIN payments p ON p.invoice=i.id WHERE i.id=? GROUP BY i.id').get(p.invoice);
  if(!i||p.date<String(i.date)||!Number.isSafeInteger(p.amount)||p.amount<=0||p.amount>Number(i.total)-Number(i.paid))throw Error('Pagesa ose fatura nuk është e vlefshme.');
  this.accountType(p.cash,'asset');if(p.cash===i.control)throw Error('Llogaria e likuidimit duhet të jetë e ndryshme.');
  const sale=i.kind==='sale',number=clean(p.number,64),a=p.amount,control=String(i.control);
  const entry=this.insert({date:p.date,memo:(sale?'Arkëtim ':'Pagesë ')+number,lines:[{account:p.cash,debit:sale?a:0,credit:sale?0:a},{account:control,debit:sale?0:a,credit:sale?a:0}]},null);
  const id=Number(this.db.prepare('INSERT INTO payments(invoice,date,number,cash,amount,entry_id) VALUES (?,?,?,?,?,?)').run(p.invoice,p.date,number,p.cash,a,entry).lastInsertRowid);this.audit('payment.post',String(id));return id;
 });}
 backup(path:string){this.db.prepare('VACUUM INTO ?').run(path);}
 close(){this.db.close();}
}