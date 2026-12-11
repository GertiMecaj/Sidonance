export const exportScopes=['all','accounts','journal','trial','customers','suppliers','items','stock','sales','purchases','payments','open'] as const;
export type ExportScope=typeof exportScopes[number];
export const scopeNames:Record<ExportScope,string>={all:'Të gjitha',accounts:'Plani kontabël',journal:'Ditari',trial:'Bilanci provues',customers:'Klientët',suppliers:'Furnitorët',items:'Artikujt',stock:'Magazinat',sales:'Shitjet',purchases:'Blerjet',payments:'Arka dhe banka',open:'Detyrimet'};
export const pageScopes:Record<string,ExportScope>={'Plani kontabël':'accounts','Ditari':'journal','Bilanci provues':'trial','Klientët':'customers','Furnitorët':'suppliers','Artikujt':'items','Magazinat':'stock','Shitjet':'sales','Blerjet':'purchases','Arka / Banka':'payments','Detyrimet':'open'};
