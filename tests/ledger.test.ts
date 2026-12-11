import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Ledger} from '../src/ledger.ts';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
function fixture(){const l=new Ledger(':memory:');l.addAccount({code:'100',name:'Arka',type:'asset'});l.addAccount({code:'300',name:'Kapitali',type:'equity'});return l;}
const entry={date:'2026-12-01',memo:'Kapital',lines:[{account:'100',debit:10000,credit:0},{account:'300',debit:0,credit:10000}]};
test('balanced posting and reversal',()=>{const l=fixture();try{const id=l.post(entry);assert.equal(l.snapshot().trial[0].balance,10000);l.reverse(id,'2026-12-02');assert.equal(l.snapshot().trial[0].balance,0);assert.throws(()=>l.reverse(id,'2026-12-03'));}finally{l.close();}});
test('unbalanced and unknown account roll back',()=>{const l=fixture();try{assert.throws(()=>l.post({...entry,lines:[entry.lines[0],{...entry.lines[1],credit:99}]}));assert.throws(()=>l.post({...entry,lines:[entry.lines[0],{...entry.lines[1],account:'999'}]}));assert.equal(l.snapshot().entries.length,0);}finally{l.close();}});
test('period locking and invalid dates',()=>{const l=fixture();try{l.lock('2026-12-01');assert.throws(()=>l.post(entry));assert.throws(()=>l.post({...entry,date:'2026-02-30'}));assert.throws(()=>l.lock('2026-11-01'));}finally{l.close();}});
test('backup is readable and includes committed entries',()=>{const l=fixture(),dir=mkdtempSync(join(tmpdir(),'sidonance-'));try{l.post(entry);const path=join(dir,'backup.sqlite');l.backup(path);const b=new Ledger(path);try{assert.equal(b.snapshot().entries.length,1);}finally{b.close();}}finally{l.close();rmSync(dir,{recursive:true,force:true});}});