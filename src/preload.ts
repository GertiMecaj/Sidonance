import {contextBridge,ipcRenderer} from 'electron';
import type {API} from './types.ts';
const api:API={snapshot:()=>ipcRenderer.invoke('snapshot'),addAccount:a=>ipcRenderer.invoke('addAccount',a),post:j=>ipcRenderer.invoke('post',j),reverse:(id,date)=>ipcRenderer.invoke('reverse',id,date),entryLines:id=>ipcRenderer.invoke('entryLines',id),lock:date=>ipcRenderer.invoke('lock',date),company:name=>ipcRenderer.invoke('company',name),backup:()=>ipcRenderer.invoke('backup')};
contextBridge.exposeInMainWorld('sidonance',api);