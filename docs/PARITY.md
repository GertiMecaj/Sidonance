# Financa 5 Enterprise parity register — mandatory release gates
Sources (public descriptions, not proprietary code): https://www.isd.com.al/Financa5/ ; https://trajnimiim.com/financa-5-enterprise . Direct installation unavailable; undocumented/custom functionality unverified. Fiscalization excluded. Separate online and third-party companion products are not bundled; equivalent internal workflows remain in scope.
| Area | Acceptance scope | State |
|---|---|---|
| General ledger | Chart, opening balances, ledger cards, journal, dimensions, period closing, currency revaluation | Partial |
| Sales | Goods, services, combined invoices, quotes, orders, credit notes, returns, discounts, agents, pricing, invoice printing, export sales | Basic posted invoice, detail and individual internal PDF implemented; other functions pending |
| Purchasing | Goods/services, orders, returns, customs, landed costs, supplier terms, purchase book | Basic invoice implemented; other functions pending |
| Cash/bank | Receipt/payment mandates, partial and grouped allocation, transfer, loans, overdraft, reconciliation, currency | Single invoice settlement implemented; rest pending |
| Partners | Customer/supplier cards, limits, terms, balances, aging, contracts | Basic cards/open items implemented; rest pending |
| Stock | Warehouses, movements, counts, corrections, transfers, packaging, expiry, lot, limits, FIFO, moving average, opening inventory | Warehouses, purchase/sale movements and moving average for whole quantities implemented; rest pending |
| Production | BOM, raw materials, WIP, completed items, labor/overhead and variance | Pending |
| Cost centers | Allocation across all posted documents, analytical reports | Pending |
| Assets | Categories, cards, acquisitions, disposal, transfers, maintenance, depreciation methods, ledger integration | Pending |
| Payroll/HR | Employees, contracts, time, pay elements, contributions, taxes, payments, payroll history | Pending; professional validation required |
| Tax accounting | Offline VAT, purchase/sales books, tax accruals, payments, withholding, profit tax | Configurable invoice VAT only; no fiscalization |
| Reporting | Trial balance, dated ledger, balance sheet, P&L, cashflow, comparative, pivot, custom, print/PDF/Excel/CSV | Cumulative trial balance, stock, open items and XLSX/PDF export of currently implemented operational reports; remaining reporting pending |
| Admin | Local login, roles, company separation, yearly carryover, permissions per action, audit log | Single company and event log only |
| Continuity | Import/export, backup/restore, migration safety, offline installer upgrade, recovery tests | Backup + v2 migration backup + installer configuration; restore pending |
| Offline acceptance | No network dependency; clean disconnected Windows installation, full workflow validation and upgrade | Pending runtime validation |
Never mark complete based solely on screens. Each feature must have functional persistence, accounting links where relevant, automated tests, and actual Windows validation. No release for real accounting before qualified review.