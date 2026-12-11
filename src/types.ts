export type AccountType = 'asset'|'liability'|'equity'|'revenue'|'expense';
export type Account = {code:string;name:string;type:AccountType};
export type Line = {account:string;debit:number;credit:number};
export type JournalInput = {date:string;memo:string;lines:Line[]};
export type Entry = {id:number;date:string;memo:string;total:number;reversal_of:number|null};
export type Trial = Account & {debit:number;credit:number;balance:number};
export type Snapshot = {accounts:Account[];entries:Entry[];trial:Trial[];lockedThrough:string;company:string};
export type API = import('./business-types.ts').BusinessAPI & {snapshot:()=>Promise<Snapshot>;addAccount:(a:Account)=>Promise<void>;post:(j:JournalInput)=>Promise<number>;reverse:(id:number,date:string)=>Promise<number>;entryLines:(id:number)=>Promise<Line[]>;lock:(date:string)=>Promise<void>;company:(name:string)=>Promise<void>;exportPdf:(scope:import('./export-types.ts').ExportScope)=>Promise<string|null>;invoicePdf:(id:number)=>Promise<string|null>;exportExcel:(scope:import('./export-types.ts').ExportScope)=>Promise<string|null>;backup:()=>Promise<string|null>};