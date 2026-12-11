# Sidonance · 0.2.3 (development preview)

Independent Albanian Windows desktop ERP. Completely offline runtime: no fiscalization, cloud, telemetry, online licensing or remote assets. GitHub is development-only.

## Developer setup (Windows x64)
Install Node.js 24 LTS and use GitHub Desktop to clone or pull this repository. From a terminal in the repository:
```powershell
npm install
npm test
npm start
npm run dist:win
```
The build machine needs internet on the first dependency/tool download. End users do not. The intended installer is `release/Sidonance-Setup-0.2.3-x64.exe` (full NSIS, not a web installer). No installer has yet been validated. The Windows installer workflow runs on relevant main-branch pushes or manually from the Actions tab; if successful, download and extract its installer artifact. No automatic updater. The installer is unsigned until code signing is arranged. Keep the generated package-lock.json under version control once dependencies have been resolved and tested.

## Current functional slice
- Single local company, user-defined chart of accounts, ALL with two decimal places.
- Integer minor units; atomic balanced journal posting, reversal and cumulative trial balance.
- Irreversible period lock in this preview; local audit records; consistent SQLite backup via VACUUM INTO.
- Albanian React UI, Electron sandbox and context isolation; network requests denied; no runtime server.
- SQLite stored under Electron userData, outside installation directory. Reinstall/upgrade must preserve user data.

## Not ready for real company data
No authentication/roles, restore UI, date-filtered reports, CSV export, advanced sales/purchases, advanced stock, advanced treasury, payroll, fixed assets or production yet. No verified statutory chart or reporting rules. No Financa 5 installation available, therefore direct parity is unverified. Four ledger tests passed locally under Node 22.16 with matching committed source hashes; the target Node 24/Electron Windows build is not yet verified. Do not enter real accounting data. See docs/ROADMAP.md.

## Release gates
On clean offline Windows VM: install, launch, post, back up, restore (once implemented), upgrade with existing database, uninstall/reinstall and verify preservation. Validate accounting with a qualified accountant. Sign installer where appropriate. No fiscalization in any release.

## 0.2.0 business workflows
Adds customer/supplier cards, item/service cards, warehouses, internal sales/purchase invoices with line VAT, moving-average stock cost, partial invoice settlements, and open item reports. All posting occurs in one transaction. Existing version 1 databases are backed up locally before the additive v2 migration. Quantity is whole units only; corrections/returns, invoice printing and restore are not yet implemented. Do not use with real data. See docs/PARITY.md for the required full Enterprise scope. New business tests supplied; build and runtime checks pending.

## 0.2.1 Excel export
Run `npm install` once after pulling this version (new ExcelJS production dependency). Use the toolbar's `Eksporto në Excel` for the current module or `Eksporto të gjitha (.xlsx)` for a 16-sheet workbook. Native XLSX with Albanian headings, frozen headers, filters, numeric ALL values, date cells and preserved text codes. Exports committed data only; no date filters yet. Excel is not required to generate the file. No network calls, no database changes. Export is not a restorable backup. Tests added; Windows build verification pending.

## 0.2.2 PDF export
No new dependencies. Export the current module or all implemented reports as a landscape A4 PDF; each report starts a new page and table headings repeat. Open an invoice's Detaje and choose Ruaj faturën në PDF for a separate portrait A4 internal document. Electron renders locally with JavaScript disabled and escaped content, then removes temporary HTML. No fiscalization or internet. Report data is cumulative/current; no date filtering. Invoice company information is limited to existing company name settings. HTML tests added; PDF rendering and pagination still require Windows verification.

## 0.2.3 visual refresh
Install dependencies after pulling (`npm install`): Lucide React 0.469.0 (free ISC-licensed icons with bundled notices) adds local vector icons. Grouped navigation, redesigned dashboard and real quick actions, refined tables/forms, subtle local CSS entrance/hover/feedback animations, persistent animation toggle and OS reduced-motion support. No remote fonts, animations, images or network services. No accounting or database changes. Windows visual/build verification pending.
