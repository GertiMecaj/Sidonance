# Master specification and acceptance gates

## Non-negotiable
Windows desktop (Electron/React/TypeScript/Node/SQLite), Albanian first, full standalone x64 .exe, no runtime internet, no fiscalization, local persistence, backups and restore, no subscriptions. Colors #401133 #BCD5AA #424A7B #F1EAE9. Developer uses GitHub Desktop; users receive only installer. No copying proprietary Financa 5 code. Direct parity cannot be certified without reference access. Public product documents and tutorials are research inputs; validate workflows independently.

## Implementation order
1. Ledger foundation (initial slice in this release). Add controlled migration with pre-upgrade backup, validated restore, integrity checks and failure recovery. Test on Windows.
2. Company setup, fiscal periods, configurable local chart, opening balances, authentication (salted password hashes), roles, audit viewer, period-filtered journals and reports. Define currency and rounding policy. 
3. Customers/suppliers, item catalog, units, taxes as offline accounting fields, sales/purchases, non-fiscal invoices, returns, receivable/payable allocation, document numbering.
4. Inventory: warehouses, transfers, movement history, stock valuation policy, adjustments, returns, batch/expiry, cost-of-goods posting. Prevent negative stock or define explicit policy.
5. Treasury: cash, banks, settlement, reconciliation, currency rates entered manually.
6. Assets, depreciation, HR/payroll (effective-dated rates validated independently), cost centers and production.
7. Financial statements, general ledger, account cards, receivable/payable aging, exports, printable documents and local restore.
8. Test cross-module posting, corrections, reversals, locks, backups, upgrades, performance, security and offline operation. Professional accounting review.

Every business document posts via a shared transactional ledger service. Never duplicate posting logic across screens. Posted entries immutable through application APIs; reverse rather than delete. Use integer minor units, exact rounding rules, explicit dates and schema migration versions. Backup must include WAL state and be validated before restore. Data files must never be packaged or committed. Test installer early.

## Open decisions
Statutory chart and reports, multi-company/multi-user workstation design, access permissions, payroll rules, valuation method, inventory policies, document numbering and branding assets. No automatic cloud backup or automatic fiscalization.