import {DatabaseSync} from 'node:sqlite';
import type {Account,AccountType,JournalInput,Entry,Trial,Line,Snapshot} from './types.ts';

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
  if(v>1)throw Error('Databaza është nga një version më i ri.');
  if(v===0)this.db.exec(`BEGIN;
  CREATE TABLE accounts(code TEXT PRIMARY KEY,name TEXT NOT NULL,type TEXT NOT NULL CHECK(type IN ('asset','liability','equity','revenue','expense')));
  CREATE TABLE entries(id INTEGER PRIMARY KEY,date TEXT NOT NULL,memo TEXT NOT NULL,reversal_of INTEGER UNIQUE REFERENCES entries(id),created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
  CREATE TABLE lines(id INTEGER PRIMARY KEY,entry_id INTEGER NOT NULL REFERENCES entries(id),account TEXT NOT NULL REFERENCES accounts(code),debit INTEGER NOT NULL CHECK(debit>=0),credit INTEGER NOT NULL CHECK(credit>=0),CHECK((debit>0 AND credit=0) OR (credit>0 AND debit=0)));
  CREATE INDEX lines_account ON lines(account);CREATE INDEX entries_date ON entries(date);
  CREATE TABLE settings(key TEXT PRIMARY KEY,value TEXT NOT NULL);
  INSERT INTO settings VALUES ('company','Kompania ime'),('locked','');
  CREATE TABLE audit(id INTEGER PRIMARY KEY,action TEXT NOT NULL,detail TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
  PRAGMA user_version=1; COMMIT;`);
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
 reverse(id:number,date:string){return this.txn(()=>{const e=this.db.prepare('SELECT * FROM entries WHERE id=?').get(id);if(!e||e.reversal_of!==null||this.db.prepare('SELECT 1 FROM entries WHERE reversal_of=?').get(id))throw Error('Veprimi nuk mund të stornëhet.');if(date<String(e.date))throw Error('Data e stornimit nuk mund të jetë më e hershme.');return this.insert({date,memo:'Stornim #'+id,lines:this.entryLines(id).map(l=>({account:l.account,debit:l.credit,credit:l.debit}))},id);});}
 lock(date:string){checkDate(date);this.txn(()=>{if(date<=this.setting('locked'))throw Error('Data duhet të jetë pas mbylljes ekzistuese.');this.db.prepare("UPDATE settings SET value=? WHERE key='locked'").run(date);this.audit('period.lock',date);});}
 company(name:string){this.txn(()=>{this.db.prepare("UPDATE settings SET value=? WHERE key='company'").run(clean(name,160));this.audit('company.rename',name);});}
 snapshot():Snapshot{
 const accounts=this.db.prepare('SELECT * FROM accounts ORDER BY code').all() as unknown as Account[];
 const entries=this.db.prepare('SELECT e.id,e.date,e.memo,e.reversal_of,SUM(l.debit) AS total FROM entries e JOIN lines l ON l.entry_id=e.id GROUP BY e.id ORDER BY e.date DESC,e.id DESC').all() as unknown as Entry[];
 const trial=this.db.prepare('SELECT a.code,a.name,a.type,COALESCE(SUM(l.debit),0) AS debit,COALESCE(SUM(l.credit),0) AS credit,COALESCE(SUM(l.debit-l.credit),0) AS balance FROM accounts a LEFT JOIN lines l ON l.account=a.code GROUP BY a.code ORDER BY a.code').all() as unknown as Trial[];
 return {accounts,entries,trial,lockedThrough:this.setting('locked'),company:this.setting('company')};
 }
 backup(path:string){this.db.prepare('VACUUM INTO ?').run(path);}
 close(){this.db.close();}
}