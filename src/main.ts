import {app,BrowserWindow,ipcMain,dialog,session} from 'electron';
import {join,extname} from 'node:path';
import {existsSync} from 'node:fs';
import {Ledger} from './ledger.ts';
import {buildExcel} from './excel-export.ts';
import {exportScopes,scopeNames,type ExportScope} from './export-types.ts';
import type {Account,JournalInput} from './types.ts';
let ledger:Ledger;
let win:BrowserWindow|null=null;
if(!app.requestSingleInstanceLock()){app.quit();}else{
app.on('second-instance',()=>{if(win){if(win.isMinimized())win.restore();win.focus();}});
app.whenReady().then(()=>{
 app.setAppUserModelId('al.sidonance.erp');
 ledger=new Ledger(join(app.getPath('userData'),'sidonance.sqlite'));
 session.defaultSession.webRequest.onBeforeRequest({urls:['http://*/*','https://*/*','ws://*/*','wss://*/*']},(_details,cb)=>cb({cancel:true}));
 session.defaultSession.setPermissionRequestHandler((_wc,_permission,cb)=>cb(false));
 session.defaultSession.setPermissionCheckHandler(()=>false);
 function handle(name:string,fn:(...args:any[])=>unknown){ipcMain.handle(name,(event,...args)=>{if(!win||event.sender!==win.webContents||event.senderFrame!==win.webContents.mainFrame)throw Error('Kërkesë e palejuar.');return fn(...args);});}
 handle('snapshot',()=>ledger.snapshot());
 handle('business',()=>ledger.business());
 handle('partner',p=>ledger.partner(p));
 handle('warehouse',w=>ledger.warehouse(w));
 handle('item',i=>ledger.item(i));
 handle('invoice',i=>ledger.invoice(i));
 handle('payment',p=>ledger.payment(p));
 handle('invoiceLines',id=>ledger.invoiceLines(id));
 handle('addAccount',(a:Account)=>ledger.addAccount(a));
 handle('post',(j:JournalInput)=>ledger.post(j));
 handle('reverse',(id:number,date:string)=>ledger.reverse(id,date));
 handle('entryLines',(id:number)=>ledger.entryLines(id));
 handle('lock',(date:string)=>ledger.lock(date));
 handle('company',(name:string)=>ledger.company(name));
 handle('exportExcel',async(scope:ExportScope)=>{
  if(!exportScopes.includes(scope))throw Error('Raporti nuk është i vlefshëm.');
  if(!win)return null;
  const result=await dialog.showSaveDialog(win,{title:'Eksporto në Excel – '+scopeNames[scope],defaultPath:'Sidonance-'+scope+'-'+new Date().toISOString().slice(0,10)+'.xlsx',filters:[{name:'Excel Workbook',extensions:['xlsx']}]});
  if(result.canceled||!result.filePath)return null;
  const file=result.filePath;
  if(extname(file).toLowerCase()!=='.xlsx')throw Error('Përdorni prapashtesën .xlsx.');
  const book=buildExcel(ledger,scope);
  await book.xlsx.writeFile(file);
  return file;
 });
 handle('backup',async()=>{if(!win)return null;const result=await dialog.showSaveDialog(win,{title:'Ruaj kopjen rezervë',defaultPath:'Sidonance-'+new Date().toISOString().slice(0,10)+'.sqlite',filters:[{name:'SQLite',extensions:['sqlite']}]});if(result.canceled||!result.filePath)return null;if(existsSync(result.filePath))throw Error('Zgjidhni një emër të ri.');ledger.backup(result.filePath);return result.filePath;});
 win=new BrowserWindow({width:1360,height:850,minWidth:900,minHeight:620,backgroundColor:'#F1EAE9',title:'Sidonance',webPreferences:{preload:join(__dirname,'preload.cjs'),contextIsolation:true,nodeIntegration:false,sandbox:true,webSecurity:true}});
 win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
 win.webContents.on('will-navigate',e=>e.preventDefault());
 win.setMenu(null);void win.loadFile(join(__dirname,'renderer','index.html'));
 win.on('closed',()=>{win=null;});
}).catch(e=>{dialog.showErrorBox('Sidonance',String(e));app.quit();});
}
app.on('window-all-closed',()=>app.quit());
app.on('will-quit',()=>ledger?.close());