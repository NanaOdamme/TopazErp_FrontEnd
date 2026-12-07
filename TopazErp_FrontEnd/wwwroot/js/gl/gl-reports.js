/**
 * gl-reports.js
 * General Ledger Reports hub with dynamic report parameters (no Accounting unit)
 * and embedded PDF/Excel/Word report viewer powered by TopazReportViewer.
 */

const { createApp, ref, shallowRef, reactive, computed, watch, onMounted } = Vue;

const app = createApp({
    setup() {
        const emptyGuid = '00000000-0000-0000-0000-000000000000';
        const todayStr = moment().format('YYYY-MM-DD');
        const yearStartStr = moment().startOf('year').format('YYYY-MM-DD');

        // ── State ─────────────────────────────────────────────────────
        const selectedReportId = ref('chart-of-accounts');
        const isGenerating     = ref(false);
        const reportError      = ref('');
        const currentReport    = shallowRef(null);

        const params = reactive({
            // GlReportDto fields
            startDate:                  yearStartStr,
            endDate:                    todayStr,
            accountId:                  '',
            accountName:                '',
            ouId:                       '',
            batchNo:                    '',
            includeUnpostedTransaction: false,
            includeGlTransactions:      true,
            includeArTransactions:      true,
            includeApTransactions:      true,
            isPrior:                    false,

            // Auxiliary filters (Chart of Accounts / Voucher subtype)
            accountType:                '',
            status:                     'all',
            search:                     '',
            voucherType:                'all',
        });

        // ── Reference Data ────────────────────────────────────────────
        const companyName         = ref('Topaz ERP');
        const accountsList        = ref([]);
        const costCenterList      = ref([]);
        const costCenterRaw       = ref([]);
        const bankAccountList     = ref([]);
        const imprestCategoryList = ref([]);
        const recipientList       = ref([]);

        const STANDARD_ACCOUNT_TYPES = {
            1: 'Asset',
            2: 'Liability',
            3: 'Equity',
            4: 'Revenue',
            5: 'Expense',
            6: 'OtherIncome',
            7: 'OtherExpense',
            8: 'Sales',
            9: 'CostOfSales',
            10: 'SellingExpenses',
        };

        const ACCOUNT_TYPE_LABELS = {
            Asset:           'Asset',
            Liability:       'Liability',
            Equity:          'Equity',
            Revenue:         'Revenue',
            Expense:         'Expense',
            OtherIncome:     'Other Income',
            OtherExpense:    'Other Expense',
            Sales:           'Sales',
            CostOfSales:     'Cost of Sales',
            SellingExpenses: 'Selling Expenses',
        };

        // ── Dynamic Parameter Visibility Per Report Type (GlReportDto combinations) ──
        const REPORT_PARAM_CONFIG = {
            'chart-of-accounts': {
                title: 'CHART OF ACCOUNTS',
                accountType: true, coaStatus: true, search: true,
                searchPlaceholder: 'Account number, name or control...',
            },
            // Trial Balance: StartDate, EndDate, OuId
            'trial-balance': {
                title: 'TRIAL BALANCE',
                dateRange: true, ouId: true,
            },
            'balance-sheet': {
                title: 'BALANCE SHEET',
                dateRange: true, ouId: true, includeUnposted: true,
            },
            'operating-statement': {
                title: 'OPERATING STATEMENT',
                dateRange: true, ouId: true, includeUnposted: true, isPrior: true,
            },
            'income-expenditure': {
                title: 'INCOME & EXPENDITURE STATEMENT',
                dateRange: true, ouId: true, includeUnposted: true, isPrior: true,
            },
            'gl-transactions': {
                title: 'GL TRANSACTION REPORT',
                dateRange: true, accountId: true, ouId: true, batchNo: true,
                includeUnposted: true, transactionSources: true,
            },
            'op-basic': {
                title: 'OPERATING STATEMENT (BASIC)',
                dateRange: true, ouId: true, includeUnposted: true,
            },
            'op-budget': {
                title: 'OPERATING STATEMENT (BUDGET)',
                dateRange: true, ouId: true,
            },
            'op-budget-new': {
                title: 'OPERATING STATEMENT (BUDGET NEW)',
                dateRange: true, ouId: true,
            },
            'op-prior-period': {
                title: 'OPERATING STATEMENT (PRIOR PERIOD)',
                dateRange: true, ouId: true, includeUnposted: true, isPrior: true,
            },
            'op-expenditure-returns': {
                title: 'EXPENDITURE RETURNS',
                dateRange: true, ouId: true, includeUnposted: true,
            },
            'op-comparative': {
                title: 'COMPARATIVE OPERATING STATEMENT',
                dateRange: true, ouId: true, includeUnposted: true, isPrior: true,
            },
            'op-revenue': {
                title: 'REVENUE STATEMENT',
                dateRange: true, ouId: true, includeUnposted: true,
            },
            'op-cross-tab': {
                title: 'OPERATING STATEMENT (CROSS-TAB)',
                dateRange: true, includeUnposted: true,
            },
            'op-cross-tab-quarters': {
                title: 'OPERATING STATEMENT (CROSS-TAB QUARTERS)',
                dateRange: true, ouId: true, includeUnposted: true,
            },
            'voucher-general': {
                title: 'VOUCHER REPORT',
                dateRange: true, accountId: true, ouId: true, batchNo: true, voucherType: true, includeUnposted: true,
            },
            'voucher-official': {
                title: 'OFFICIAL VOUCHER REPORT',
                dateRange: true, accountId: true, ouId: true, batchNo: true, voucherType: true, includeUnposted: true,
            },
            'voucher-vat-returns': {
                title: 'VAT RETURNS REPORT',
                dateRange: true, ouId: true, batchNo: true, includeUnposted: true,
            },
            'voucher-receipt': {
                title: 'RECEIPT VOUCHER REPORT',
                dateRange: true, accountId: true, ouId: true, batchNo: true, includeUnposted: true,
            },
            'imprest-statement': {
                title: 'ACCOUNTABLE IMPREST STATEMENT',
                dateRange: true, accountId: true, ouId: true, batchNo: true, includeUnposted: true,
            },
            'imprest-by-employee': {
                title: 'ACCOUNTABLE IMPREST BY EMPLOYEE',
                dateRange: true, ouId: true, batchNo: true, includeUnposted: true,
            },
            'imprest-by-category': {
                title: 'ACCOUNTABLE IMPREST BY CATEGORY',
                dateRange: true, accountId: true, ouId: true, includeUnposted: true,
            },
            'imprest-overdue': {
                title: 'OVERDUE IMPREST REPORT',
                dateRange: true, ouId: true, batchNo: true, includeUnposted: true,
            },
            'recon-general': {
                title: 'BANK RECONCILIATION REPORT',
                dateRange: true, accountId: true, includeUnposted: true,
            },
            'recon-statement': {
                title: 'BANK STATEMENT REPORT',
                dateRange: true, accountId: true, includeUnposted: true,
            },
            'recon-statement-history': {
                title: 'BANK STATEMENT HISTORY',
                dateRange: true, accountId: true, batchNo: true,
            },
            'recon-history': {
                title: 'RECONCILIATION HISTORY',
                dateRange: true, accountId: true, batchNo: true,
            },
            'petty-by-account': {
                title: 'PETTY CASH BY ACCOUNT',
                dateRange: true, accountId: true, includeUnposted: true,
            },
            'petty-by-ou': {
                title: 'PETTY CASH BY COST CENTER (OU)',
                dateRange: true, ouId: true, includeUnposted: true,
            },
            'petty-by-batch': {
                title: 'PETTY CASH BY BATCH',
                dateRange: true, batchNo: true, includeUnposted: true,
            },
            'petty-by-recipient': {
                title: 'PETTY CASH BY RECIPIENT / BENEFICIARY',
                dateRange: true, ouId: true, batchNo: true, includeUnposted: true,
            },
            'hw-general': {
                title: 'WITHHOLDING TAX REPORT (GENERAL)',
                dateRange: true, ouId: true, batchNo: true, includeUnposted: true,
            },
            'hw-by-date': {
                title: 'WITHHOLDING TAX REPORT BY DATE',
                dateRange: true, ouId: true, includeUnposted: true,
            },
            'hw-posted-cheques': {
                title: 'POSTED CHEQUES REPORT',
                dateRange: true, accountId: true, batchNo: true,
            },
        };

        const activeParams = computed(() => REPORT_PARAM_CONFIG[selectedReportId.value] || REPORT_PARAM_CONFIG['chart-of-accounts']);

        watch(selectedReportId, id => {
            params.status = 'all';
            params.search = '';
            params.isPrior = (id === 'op-prior-period' || id === 'op-comparative');
        });

        // Keep GlReportDto.AccountName in sync when AccountId changes
        watch(() => params.accountId, id => {
            if (!id) {
                params.accountName = '';
                return;
            }
            const acc = accountsList.value.find(a => String(a.id).toLowerCase() === String(id).toLowerCase());
            params.accountName = acc ? (acc.accountName || acc.accountIdentifier || '') : '';
        });

        function buildGlReportDto() {
            return {
                startDate:                  params.startDate || null,
                endDate:                    params.endDate || null,
                accountId:                  params.accountId || emptyGuid,
                accountName:                params.accountName || '',
                ouId:                       params.ouId || emptyGuid,
                batchNo:                    (params.batchNo || '').trim(),
                includeUnpostedTransaction: Boolean(params.includeUnpostedTransaction),
                includeGlTransactions:      Boolean(params.includeGlTransactions),
                includeArTransactions:      Boolean(params.includeArTransactions),
                includeApTransactions:      Boolean(params.includeApTransactions),
                isPrior:                    Boolean(params.isPrior),
            };
        }

        // ── Helpers ───────────────────────────────────────────────────
        function fmtNum(n) {
            return new Intl.NumberFormat('en-US', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
            }).format(Number(n || 0));
        }

        function fmtDisplayDate(d) {
            if (!d) return '—';
            const m = moment(d);
            return m.isValid() ? m.format('DD-MMM-YYYY') : String(d);
        }

        function generatedTimestamp() {
            return moment().format('DD-MMM-YYYY HH:mm');
        }

        function extractList(res) {
            const d = res?.data;
            if (!d) return [];
            if (Array.isArray(d)) return d;
            if (Array.isArray(d.result?.items)) return d.result.items;
            if (Array.isArray(d.result?.data)) return d.result.data;
            if (Array.isArray(d.result)) return d.result;
            if (Array.isArray(d.items)) return d.items;
            if (Array.isArray(d.data)) return d.data;
            return [];
        }

        function resolveAccountTypeKey(acc) {
            if (!acc) return 'Unknown';
            const raw = acc.standardAccountType ?? acc.StandardAccountType ?? acc.accountType;
            if (typeof raw === 'number' && STANDARD_ACCOUNT_TYPES[raw]) return STANDARD_ACCOUNT_TYPES[raw];
            if (typeof raw === 'string' && raw.trim()) {
                const match = Object.keys(ACCOUNT_TYPE_LABELS).find(k => k.toLowerCase() === raw.trim().toLowerCase());
                return match || raw.trim();
            }
            return 'Unknown';
        }

        function selectedCostCenterName() {
            if (!params.ouId) return 'All cost centers';
            return costCenterList.value.find(c => String(c.id).toLowerCase() === String(params.ouId).toLowerCase())?.name || 'Selected cost center';
        }

        // ── Reference Loaders ─────────────────────────────────────────
        async function loadReferenceData() {
            const safeGet = url => axios.get(url).catch(() => null);
            const [profRes, activeAccRes, inactiveAccRes, ccRes, bankRes, impCatRes, recRes] = await Promise.all([
                safeGet('/GeneralLedger/GetBusinessProfile'),
                safeGet('/GeneralLedger/GetAccountDetails?pageNo=1&pageSize=5000&isActive=true'),
                safeGet('/GeneralLedger/GetAccountDetails?pageNo=1&pageSize=5000&isActive=false'),
                safeGet('/SharedResource/GetCostCenters?pageNo=1&pageSize=2000'),
                safeGet('/GeneralLedger/GetBankAccounts?pageNo=1&pageSize=2000'),
                safeGet('/GeneralLedger/GetImprestCategories'),
                safeGet('/GeneralLedger/GetPettyCashRecipients?pageNo=1&pageSize=1000'),
            ]);

            if (profRes?.data?.result) {
                companyName.value = profRes.data.result.companyName || profRes.data.result.businessName || 'Topaz ERP';
            }

            // Merge active + inactive accounts without duplicates
            const merged = new Map();
            [...extractList(activeAccRes), ...extractList(inactiveAccRes)].forEach(a => {
                if (!a?.id) return;
                const key = String(a.id).toLowerCase();
                if (!merged.has(key)) {
                    a.accountIdentifier = `${a.accountNo ?? ''} - ${a.accountName ?? ''}`.trim();
                    a._typeKey = resolveAccountTypeKey(a);
                    merged.set(key, a);
                }
            });
            accountsList.value = Array.from(merged.values()).sort((a, b) => Number(a.accountNo || 0) - Number(b.accountNo || 0));

            costCenterRaw.value = extractList(ccRes);
            costCenterList.value = buildCostCenterHierarchy(costCenterRaw.value);

            bankAccountList.value = extractList(bankRes).map(b => ({
                ...b,
                accountIdentifier: `${b.accountNo ? b.accountNo + ' - ' : ''}${b.bankName ? b.bankName + ' ' : ''}(${b.accountName || ''})`.trim(),
            }));

            imprestCategoryList.value = extractList(impCatRes);
            recipientList.value = extractList(recRes);
        }

        function buildCostCenterHierarchy(raw) {
            const byId = new Map((raw || []).map(x => [String(x.id).toLowerCase(), x]));
            return (raw || []).map(cc => {
                const chain = [];
                const seen = new Set();
                let cur = cc;
                while (cur && !seen.has(String(cur.id).toLowerCase())) {
                    seen.add(String(cur.id).toLowerCase());
                    if (cur.name) chain.unshift(cur.name);
                    cur = cur.parentId && cur.parentId !== emptyGuid ? byId.get(String(cur.parentId).toLowerCase()) : null;
                }
                return { id: cc.id, name: chain.join('/') || cc.name };
            }).sort((a, b) => a.name.localeCompare(b.name));
        }

        // ── Data Fetchers for Reports ─────────────────────────────────
        async function fetchJournalBatches(startDate, endDate, postedOnly = false) {
            const body = {
                pageNo: 1,
                pageSize: 5000,
                startDate: startDate || null,
                endDate: endDate || null,
                isPosted: postedOnly ? true : (params.includeUnpostedTransaction ? null : true),
                search: (params.batchNo || '').trim(),
            };
            const res = await axios.post('/GeneralLedger/GetJournalTransactions', body);
            const items = res.data?.result?.items || res.data?.items || res.data?.result || [];
            return Array.isArray(items) ? items : [];
        }

        function flattenJournalLines(batches, applySourceFilter = false) {
            const lines = [];
            for (const b of batches) {
                const hdr = b.journalHeader || b;
                const src = String(hdr.transactionSource || '').toUpperCase();
                if (applySourceFilter) {
                    const allowGl = params.includeGlTransactions && (!src || src === 'GL');
                    const allowAr = params.includeArTransactions && src === 'AR';
                    const allowAp = params.includeApTransactions && src === 'AP';
                    if (!allowGl && !allowAr && !allowAp) continue;
                }
                const dets = b.journalDetails || b.details || [];
                for (const d of dets) {
                    if (params.ouId && String(d.ouId || '').toLowerCase() !== String(params.ouId).toLowerCase()) {
                        continue;
                    }
                    if (params.accountId && String(d.accountId || '').toLowerCase() !== String(params.accountId).toLowerCase()) {
                        continue;
                    }
                    lines.push({
                        batchNumber: hdr.batchNumber || '',
                        batchDate:   hdr.batchDate || d.transactionDate || '',
                        isPosted:    Boolean(hdr.isPosted),
                        source:      src || 'GL',
                        accountId:   d.accountId,
                        accountName: d.accountName || '',
                        ouId:        d.ouId,
                        ouName:      d.ouName || '—',
                        description: d.description || hdr.batchDescription || '',
                        reference:   d.referenceNumber || '',
                        chequeNo:    d.chequeNo || '',
                        debit:       Number(d.debitAmount || 0),
                        credit:      Number(d.creditAmount || 0),
                    });
                }
            }
            return lines;
        }

        function aggregateAccountBalances(lines) {
            const accById = new Map(accountsList.value.map(a => [String(a.id).toLowerCase(), a]));
            const totals = new Map();
            for (const l of lines) {
                const key = String(l.accountId || '').toLowerCase();
                if (!key || key === emptyGuid) continue;
                const acc = accById.get(key);
                if (!totals.has(key)) {
                    totals.set(key, {
                        accountId:   l.accountId,
                        accountNo:   acc?.accountNo != null ? String(acc.accountNo) : '—',
                        accountName: acc?.accountName || l.accountName || 'Unknown Account',
                        typeKey:     acc?._typeKey || 'Unknown',
                        controlName: acc?.accountControlName || 'Uncategorized',
                        debit:       0,
                        credit:      0,
                    });
                }
                const entry = totals.get(key);
                entry.debit  += l.debit;
                entry.credit += l.credit;
            }
            return Array.from(totals.values()).sort((a, b) => Number(a.accountNo || 0) - Number(b.accountNo || 0));
        }

        // ── Report Builders ───────────────────────────────────────────
        function buildChartOfAccountsReport() {
            const q = (params.search || '').trim().toLowerCase();
            const filtered = accountsList.value.filter(a => {
                if (params.accountType && a._typeKey !== params.accountType) return false;
                if (params.status === 'active') {
                    const st = String(a.status || '').toLowerCase();
                    if (st && st !== 'active' && st !== 'true') return false;
                } else if (params.status === 'inactive') {
                    const st = String(a.status || '').toLowerCase();
                    if (st === 'active' || st === 'true') return false;
                }
                if (q) {
                    const hay = `${a.accountNo || ''} ${a.accountName || ''} ${a.accountControlName || ''}`.toLowerCase();
                    if (!hay.includes(q)) return false;
                }
                return true;
            });

            // Group by StandardAccountType -> AccountControlName
            const typeOrder = ['Asset', 'Liability', 'Equity', 'Revenue', 'Sales', 'OtherIncome', 'CostOfSales', 'Expense', 'SellingExpenses', 'OtherExpense', 'Unknown'];
            const grouped = new Map();
            filtered.forEach(a => {
                const typeLabel = ACCOUNT_TYPE_LABELS[a._typeKey] || 'Unknown';
                const ctrlLabel = a.accountControlName || 'General';
                const key = `${typeLabel}|||${ctrlLabel}`;
                if (!grouped.has(key)) grouped.set(key, { typeLabel, ctrlLabel, typeKey: a._typeKey, rows: [] });
                grouped.get(key).rows.push([
                    String(a.accountNo ?? ''),
                    a.accountName || '',
                    a.currencyCode || a.currencyName || 'GHS',
                ]);
            });

            const sections = Array.from(grouped.values())
                .sort((a, b) => {
                    const ia = typeOrder.indexOf(a.typeKey);
                    const ib = typeOrder.indexOf(b.typeKey);
                    if (ia !== ib) return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
                    return a.ctrlLabel.localeCompare(b.ctrlLabel);
                })
                .map(g => ({
                    title: `${g.typeLabel} — ${g.ctrlLabel}`,
                    path: [g.typeLabel, g.ctrlLabel],
                    rows: g.rows,
                }));

            const statusLabel = params.status === 'active' ? 'Active' : params.status === 'inactive' ? 'Inactive' : 'All statuses';
            const typeLabel = params.accountType ? (ACCOUNT_TYPE_LABELS[params.accountType] || params.accountType) : 'All account types';

            return {
                id: 'chart-of-accounts',
                title: 'CHART OF ACCOUNTS',
                subtitle: `${statusLabel} · ${typeLabel}${q ? ` · Search: "${params.search}"` : ''}`,
                companyName: companyName.value,
                generatedAt: generatedTimestamp(),
                landscape: false,
                columns: [
                    { title: 'Account No.', width: 20, alignment: 'left' },
                    { title: 'Account Name', width: 58, alignment: 'left' },
                    { title: 'Currency', width: 22, alignment: 'left' },
                ],
                sections,
            };
        }

        async function buildTrialBalanceReport() {
            const payload = buildGlReportDto();

            const res = await axios.post('/GeneralLedger/GetTrialBalance', payload);
            const rawResult = res.data?.result ?? res.data?.Result ?? res.data;
            const tb = Array.isArray(rawResult) ? (rawResult[0] || {}) : (rawResult || {});

            const groups = tb.groups || tb.Groups || [];
            const typeOrder = ['Asset', 'Liability', 'Equity', 'Income', 'Revenue', 'Sales', 'Other Income', 'OtherIncome', 'Cost of Sales', 'CostOfSales', 'Expense', 'Selling Expenses', 'SellingExpenses', 'Other Expense', 'OtherExpense'];

            const sections = [...groups]
                .sort((a, b) => {
                    const ta = a.accountType || a.AccountType || STANDARD_ACCOUNT_TYPES[a.standardAccountType ?? a.StandardAccountType] || '';
                    const tbName = b.accountType || b.AccountType || STANDARD_ACCOUNT_TYPES[b.standardAccountType ?? b.StandardAccountType] || '';
                    const ia = typeOrder.findIndex(x => x.toLowerCase() === ta.toLowerCase());
                    const ib = typeOrder.findIndex(x => x.toLowerCase() === tbName.toLowerCase());
                    if (ia !== -1 || ib !== -1) return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
                    return Number(a.standardAccountType ?? a.StandardAccountType ?? 99) - Number(b.standardAccountType ?? b.StandardAccountType ?? 99);
                })
                .filter(g => Array.isArray(g.accounts || g.Accounts) && (g.accounts || g.Accounts).length > 0)
                .map(g => {
                    const groupTitle = g.accountType || g.AccountType || ACCOUNT_TYPE_LABELS[STANDARD_ACCOUNT_TYPES[g.standardAccountType ?? g.StandardAccountType]] || 'Other';
                    const accounts = g.accounts || g.Accounts || [];
                    return {
                        title: groupTitle,
                        rows: accounts.map(a => [
                            String(a.accountNo ?? a.AccountNo ?? ''),
                            a.accountName || a.AccountName || '',
                            fmtNum(a.debit ?? a.Debit ?? 0),
                            fmtNum(a.credit ?? a.Credit ?? 0),
                        ]),
                    };
                });

            const grandDr = tb.grandTotalDebit ?? tb.GrandTotalDebit ?? groups.reduce((s, g) => s + Number(g.totalDebit ?? g.TotalDebit ?? 0), 0);
            const grandCr = tb.grandTotalCredit ?? tb.GrandTotalCredit ?? groups.reduce((s, g) => s + Number(g.totalCredit ?? g.TotalCredit ?? 0), 0);

            if (sections.length) {
                sections.push({
                    title: 'Totals',
                    hideHeading: true,
                    emphasized: true,
                    rows: [['', 'Grand Total:', fmtNum(grandDr), fmtNum(grandCr)]],
                });
            }

            const periodStatus = tb.periodStatus || tb.PeriodStatus || '';
            const defaultTitle = `Trial Balance for the Period ${fmtDisplayDate(params.startDate)} to ${fmtDisplayDate(params.endDate)}${periodStatus ? ` (${periodStatus})` : ''}`;
            const title = tb.reportTitle || tb.ReportTitle || defaultTitle;
            const printedOn = tb.reportPrintedOn || tb.ReportPrintedOn || moment().format('DD-MMMM-YYYY');
            const compName = tb.companyName || tb.CompanyName || companyName.value;
            const ccSubtitle = params.ouId ? `Cost Center: ${selectedCostCenterName()}` : '';

            return {
                id: 'trial-balance',
                title,
                subtitle: ccSubtitle,
                companyName: compName,
                generatedAt: printedOn,
                landscape: false,
                columns: [
                    { title: 'Account No.', width: 15, alignment: 'left' },
                    { title: 'Account Name', width: 49, alignment: 'left' },
                    { title: 'Debit', width: 18, alignment: 'right' },
                    { title: 'Credit', width: 18, alignment: 'right' },
                ],
                sections,
            };
        }

        async function buildBalanceSheetReport() {
            const batches = await fetchJournalBatches(params.startDate || '2000-01-01', params.endDate, false);
            const balances = aggregateAccountBalances(flattenJournalLines(batches));

            const assets = [];
            const liabilities = [];
            const equity = [];
            let assetTotal = 0, liabTotal = 0, eqTotal = 0, netIncome = 0;

            balances.forEach(b => {
                if (b.typeKey === 'Asset') {
                    const val = b.debit - b.credit;
                    assetTotal += val;
                    assets.push([b.accountNo, b.accountName, fmtNum(val)]);
                } else if (b.typeKey === 'Liability') {
                    const val = b.credit - b.debit;
                    liabTotal += val;
                    liabilities.push([b.accountNo, b.accountName, fmtNum(val)]);
                } else if (b.typeKey === 'Equity') {
                    const val = b.credit - b.debit;
                    eqTotal += val;
                    equity.push([b.accountNo, b.accountName, fmtNum(val)]);
                } else if (['Revenue', 'Sales', 'OtherIncome'].includes(b.typeKey)) {
                    netIncome += (b.credit - b.debit);
                } else if (['Expense', 'CostOfSales', 'SellingExpenses', 'OtherExpense'].includes(b.typeKey)) {
                    netIncome -= (b.debit - b.credit);
                }
            });

            const sections = [];
            if (assets.length) {
                sections.push({ title: 'Assets', rows: assets });
                sections.push({ title: 'Total Assets', hideHeading: true, emphasized: true, rows: [['', 'Total Assets', fmtNum(assetTotal)]] });
            }
            if (liabilities.length) {
                sections.push({ title: 'Liabilities', rows: liabilities });
                sections.push({ title: 'Total Liabilities', hideHeading: true, emphasized: true, rows: [['', 'Total Liabilities', fmtNum(liabTotal)]] });
            }
            if (equity.length || Math.abs(netIncome) > 0.005) {
                const eqRows = [...equity];
                if (Math.abs(netIncome) > 0.005) eqRows.push(['—', 'Current Period Net Surplus / (Deficit)', fmtNum(netIncome)]);
                sections.push({ title: 'Equity', rows: eqRows });
                sections.push({ title: 'Total Equity', hideHeading: true, emphasized: true, rows: [['', 'Total Equity', fmtNum(eqTotal + netIncome)]] });
            }
            if (sections.length) {
                sections.push({
                    title: 'Balance',
                    hideHeading: true,
                    emphasized: true,
                    rows: [['', 'Grand Total (Liabilities & Equity)', fmtNum(liabTotal + eqTotal + netIncome)]],
                });
            }

            return {
                id: 'balance-sheet',
                title: 'BALANCE SHEET',
                subtitle: `GHS · ${fmtDisplayDate(params.startDate)} to ${fmtDisplayDate(params.endDate)} · ${selectedCostCenterName()}`,
                companyName: companyName.value,
                generatedAt: generatedTimestamp(),
                landscape: false,
                columns: [
                    { title: 'Account No.', width: 20, alignment: 'left' },
                    { title: 'Account Name', width: 55, alignment: 'left' },
                    { title: 'Balance (GHS)', width: 25, alignment: 'right' },
                ],
                sections,
            };
        }

        async function buildOperatingReport(reportId) {
            const batches = await fetchJournalBatches(params.startDate, params.endDate, false);
            const lines = flattenJournalLines(batches);

            // Cross-Tab by Cost Center
            if (reportId === 'op-cross-tab') {
                const byOu = new Map();
                const accById = new Map(accountsList.value.map(a => [String(a.id).toLowerCase(), a]));
                lines.forEach(l => {
                    const acc = accById.get(String(l.accountId || '').toLowerCase());
                    const tk = acc?._typeKey || 'Unknown';
                    const isRev = ['Revenue', 'Sales', 'OtherIncome'].includes(tk);
                    const isExp = ['Expense', 'CostOfSales', 'SellingExpenses', 'OtherExpense'].includes(tk);
                    if (!isRev && !isExp) return;
                    const ou = l.ouName || 'Unassigned';
                    if (!byOu.has(ou)) byOu.set(ou, { rev: 0, exp: 0 });
                    const rec = byOu.get(ou);
                    if (isRev) rec.rev += (l.credit - l.debit);
                    if (isExp) rec.exp += (l.debit - l.credit);
                });
                let totRev = 0, totExp = 0;
                const rows = Array.from(byOu.entries()).map(([ou, v]) => {
                    totRev += v.rev; totExp += v.exp;
                    return [ou, fmtNum(v.rev), fmtNum(v.exp), fmtNum(v.rev - v.exp)];
                });
                const sections = rows.length ? [
                    { title: 'Cost Center Breakdown', rows },
                    { title: 'Totals', hideHeading: true, emphasized: true, rows: [['Grand Total', fmtNum(totRev), fmtNum(totExp), fmtNum(totRev - totExp)]] },
                ] : [];
                return {
                    id: reportId,
                    title: activeParams.value.title,
                    subtitle: `${fmtDisplayDate(params.startDate)} to ${fmtDisplayDate(params.endDate)} · GHS`,
                    companyName: companyName.value,
                    generatedAt: generatedTimestamp(),
                    landscape: false,
                    columns: [
                        { title: 'Cost Center', width: 40, alignment: 'left' },
                        { title: 'Revenue (GHS)', width: 20, alignment: 'right' },
                        { title: 'Expenditure (GHS)', width: 20, alignment: 'right' },
                        { title: 'Net (GHS)', width: 20, alignment: 'right' },
                    ],
                    sections,
                };
            }

            const balances = aggregateAccountBalances(lines);
            const revRows = [], expRows = [];
            let revTotal = 0, expTotal = 0;

            balances.forEach(b => {
                if (['Revenue', 'Sales', 'OtherIncome'].includes(b.typeKey)) {
                    const val = b.credit - b.debit;
                    revTotal += val;
                    revRows.push([b.accountNo, b.accountName, fmtNum(val)]);
                } else if (['Expense', 'CostOfSales', 'SellingExpenses', 'OtherExpense'].includes(b.typeKey)) {
                    const val = b.debit - b.credit;
                    expTotal += val;
                    expRows.push([b.accountNo, b.accountName, fmtNum(val)]);
                }
            });

            const sections = [];
            if (reportId !== 'op-expenditure-returns' && revRows.length) {
                sections.push({ title: 'Revenue & Income', rows: revRows });
                sections.push({ title: 'Total Revenue', hideHeading: true, emphasized: true, rows: [['', 'Total Revenue', fmtNum(revTotal)]] });
            }
            if (reportId !== 'op-revenue' && expRows.length) {
                sections.push({ title: 'Expenditure & Costs', rows: expRows });
                sections.push({ title: 'Total Expenditure', hideHeading: true, emphasized: true, rows: [['', 'Total Expenditure', fmtNum(expTotal)]] });
            }
            if (sections.length && reportId !== 'op-revenue' && reportId !== 'op-expenditure-returns') {
                sections.push({
                    title: 'Net',
                    hideHeading: true,
                    emphasized: true,
                    rows: [['', 'Grand Total Net Surplus / (Deficit)', fmtNum(revTotal - expTotal)]],
                });
            }

            return {
                id: reportId,
                title: activeParams.value.title,
                subtitle: `${fmtDisplayDate(params.startDate)} to ${fmtDisplayDate(params.endDate)} · ${selectedCostCenterName()}${params.isPrior ? ' · Prior Period' : ''} · GHS`,
                companyName: companyName.value,
                generatedAt: generatedTimestamp(),
                landscape: false,
                columns: [
                    { title: 'Account No.', width: 20, alignment: 'left' },
                    { title: 'Account Name', width: 55, alignment: 'left' },
                    { title: 'Amount (GHS)', width: 25, alignment: 'right' },
                ],
                sections,
            };
        }

        async function buildGlTransactionsReport() {
            const batches = await fetchJournalBatches(params.startDate, params.endDate, false);
            const lines = flattenJournalLines(batches, true);
            let totDr = 0, totCr = 0;
            const rows = lines.map(l => {
                totDr += l.debit;
                totCr += l.credit;
                return [
                    fmtDisplayDate(l.batchDate),
                    l.batchNumber,
                    l.accountName,
                    l.ouName,
                    l.description,
                    fmtNum(l.debit),
                    fmtNum(l.credit),
                ];
            });
            const sections = rows.length ? [
                { title: 'Journal Ledger Entries', rows },
                { title: 'Totals', hideHeading: true, emphasized: true, rows: [['', '', '', '', 'Grand Total', fmtNum(totDr), fmtNum(totCr)]] },
            ] : [];
            return {
                id: 'gl-transactions',
                title: 'GL TRANSACTION REPORT',
                subtitle: `${fmtDisplayDate(params.startDate)} to ${fmtDisplayDate(params.endDate)} · ${selectedCostCenterName()}`,
                companyName: companyName.value,
                generatedAt: generatedTimestamp(),
                landscape: true,
                columns: [
                    { title: 'Date', width: 11, alignment: 'left' },
                    { title: 'Batch #', width: 11, alignment: 'left' },
                    { title: 'GL Account', width: 22, alignment: 'left' },
                    { title: 'Cost Center', width: 14, alignment: 'left' },
                    { title: 'Description', width: 20, alignment: 'left' },
                    { title: 'Debit', width: 11, alignment: 'right' },
                    { title: 'Credit', width: 11, alignment: 'right' },
                ],
                sections,
            };
        }

        async function buildVoucherReportSet(reportId) {
            const batchFilter = (params.batchNo || '').trim().toLowerCase();
            if (reportId === 'voucher-vat-returns') {
                const res = await axios.get(`/GeneralLedger/GetPaidVatWithholdings?startDate=${params.startDate}&endDate=${params.endDate}`);
                const items = extractList(res);
                let totGross = 0, totVat = 0, totWh = 0;
                const rows = items.filter(v => {
                    if (!params.includeUnpostedTransaction && !v.isPosted) return false;
                    if (batchFilter && !(v.batchNo || '').toLowerCase().includes(batchFilter)) return false;
                    if (params.ouId && !(v.details || []).some(d => String(d.ouId || '').toLowerCase() === String(params.ouId).toLowerCase())) return false;
                    return true;
                }).map(v => {
                    const wh = v.withholdingSettings || {};
                    const sum = wh.summary || {};
                    const gross = Number(v.grossAmount ?? sum.grossAmount ?? 0);
                    const vat = Number(wh.totalVatAmount ?? 0);
                    const vatWh = Number(sum.totalVatWithheld ?? 0);
                    totGross += gross; totVat += vat; totWh += vatWh;
                    return [fmtDisplayDate(v.voucherEntryDate), v.batchNo || '—', v.supplierName || '—', v.isPosted ? 'Posted' : 'Draft', fmtNum(gross), fmtNum(vat), fmtNum(vatWh)];
                });
                const sections = rows.length ? [
                    { title: 'VAT Returns & Withholdings', rows },
                    { title: 'Totals', hideHeading: true, emphasized: true, rows: [['', '', '', 'Grand Total', fmtNum(totGross), fmtNum(totVat), fmtNum(totWh)]] },
                ] : [];
                return {
                    id: reportId,
                    title: activeParams.value.title,
                    subtitle: `${fmtDisplayDate(params.startDate)} to ${fmtDisplayDate(params.endDate)}`,
                    companyName: companyName.value,
                    generatedAt: generatedTimestamp(),
                    landscape: true,
                    columns: [
                        { title: 'Date', width: 12, alignment: 'left' },
                        { title: 'Batch #', width: 12, alignment: 'left' },
                        { title: 'Supplier', width: 28, alignment: 'left' },
                        { title: 'Status', width: 10, alignment: 'left' },
                        { title: 'Gross', width: 13, alignment: 'right' },
                        { title: 'VAT', width: 12, alignment: 'right' },
                        { title: 'VAT Withheld', width: 13, alignment: 'right' },
                    ],
                    sections,
                };
            }

            const types = reportId === 'voucher-receipt'
                ? ['customer']
                : (params.voucherType === 'all' ? ['supplier', 'employee', 'customer'] : [params.voucherType]);

            const responses = await Promise.all(
                types.map(t => axios.get(`/GeneralLedger/GetVoucherData?startDate=${params.startDate}&endDate=${params.endDate}&voucherType=${t}`).catch(() => null))
            );
            const all = responses.flatMap(r => extractList(r));
            let totGross = 0, totNet = 0;

            const rows = all.filter(v => {
                if (!params.includeUnpostedTransaction && !v.isPosted) return false;
                if (batchFilter && !(v.batchNo || '').toLowerCase().includes(batchFilter)) return false;
                if (params.ouId && !(v.details || []).some(d => String(d.ouId || '').toLowerCase() === String(params.ouId).toLowerCase())) return false;
                if (params.accountId && !(v.details || []).some(d => String(d.accountId || '').toLowerCase() === String(params.accountId).toLowerCase())) return false;
                return true;
            }).map(v => {
                const payee = v.supplierName || v.employeeName || v.customerName || '—';
                const gross = Number(v.grossAmount || 0);
                const net = Number(v.netAmount || gross);
                totGross += gross; totNet += net;
                return [fmtDisplayDate(v.voucherEntryDate || v.paymentDate), v.batchNo || '—', payee, v.modePayment || '—', v.isPosted ? 'Posted' : 'Draft', fmtNum(gross), fmtNum(net)];
            });

            const sections = rows.length ? [
                { title: 'Voucher Register', rows },
                { title: 'Totals', hideHeading: true, emphasized: true, rows: [['', '', '', '', 'Grand Total', fmtNum(totGross), fmtNum(totNet)]] },
            ] : [];

            return {
                id: reportId,
                title: activeParams.value.title,
                subtitle: `${fmtDisplayDate(params.startDate)} to ${fmtDisplayDate(params.endDate)} · ${types.join(', ').toUpperCase()}`,
                companyName: companyName.value,
                generatedAt: generatedTimestamp(),
                landscape: true,
                columns: [
                    { title: 'Date', width: 12, alignment: 'left' },
                    { title: 'Batch #', width: 12, alignment: 'left' },
                    { title: 'Payee / Recipient', width: 28, alignment: 'left' },
                    { title: 'Mode', width: 10, alignment: 'left' },
                    { title: 'Status', width: 10, alignment: 'left' },
                    { title: 'Gross (GHS)', width: 14, alignment: 'right' },
                    { title: 'Net (GHS)', width: 14, alignment: 'right' },
                ],
                sections,
            };
        }

        async function buildPettyCashReport(reportId) {
            const body = {
                pageNo: 1,
                pageSize: 5000,
                startDate: params.startDate || null,
                endDate: params.endDate || null,
                isPosted: params.includeUnpostedTransaction ? null : true,
                search: (params.batchNo || '').trim(),
            };
            const res = await axios.post('/GeneralLedger/GetPettyCashTransactions', body);
            const items = res.data?.result?.items || res.data?.items || extractList(res);
            let totalAmt = 0;

            const rows = items.filter(p => {
                if (params.accountId && String(p.pettyCashAccountId || '').toLowerCase() !== String(params.accountId).toLowerCase()) return false;
                if (params.ouId && !(p.details || []).some(d => String(d.ouId || '').toLowerCase() === String(params.ouId).toLowerCase())) return false;
                return true;
            }).map(p => {
                const amt = Number(p.totalAmount || 0);
                totalAmt += amt;
                return [
                    fmtDisplayDate(p.batchDate),
                    p.batchNo || '—',
                    p.pettyCashAccountName || '—',
                    p.sourceDocNo || '—',
                    p.isPosted ? 'Posted' : 'Draft',
                    fmtNum(amt),
                ];
            });

            const sections = rows.length ? [
                { title: 'Petty Cash Transactions', rows },
                { title: 'Totals', hideHeading: true, emphasized: true, rows: [['', '', '', '', 'Grand Total', fmtNum(totalAmt)]] },
            ] : [];

            return {
                id: reportId,
                title: activeParams.value.title,
                subtitle: `${fmtDisplayDate(params.startDate)} to ${fmtDisplayDate(params.endDate)}`,
                companyName: companyName.value,
                generatedAt: generatedTimestamp(),
                landscape: false,
                columns: [
                    { title: 'Date', width: 14, alignment: 'left' },
                    { title: 'Batch #', width: 14, alignment: 'left' },
                    { title: 'Petty Cash Account', width: 32, alignment: 'left' },
                    { title: 'Source Doc', width: 14, alignment: 'left' },
                    { title: 'Status', width: 10, alignment: 'left' },
                    { title: 'Amount', width: 16, alignment: 'right' },
                ],
                sections,
            };
        }

        async function buildHwReport(reportId) {
            const batchFilter = (params.batchNo || '').trim().toLowerCase();
            if (reportId === 'hw-posted-cheques') {
                const res = await axios.get(`/GeneralLedger/GetVoucherData?startDate=${params.startDate}&endDate=${params.endDate}&voucherType=supplier`);
                const items = extractList(res).filter(v => v.isPosted && (v.chequeNo || String(v.modePayment || '').toLowerCase() === 'cheque'));
                let total = 0;
                const rows = items.filter(v => {
                    if (batchFilter && !(v.batchNo || '').toLowerCase().includes(batchFilter)) return false;
                    if (params.accountId && !(v.details || []).some(d => String(d.accountId || '').toLowerCase() === String(params.accountId).toLowerCase())) return false;
                    return true;
                }).map(v => {
                    const net = Number(v.netAmount || v.grossAmount || 0);
                    total += net;
                    return [fmtDisplayDate(v.paymentDate || v.voucherEntryDate), v.batchNo || '—', v.chequeNo || '—', v.supplierName || '—', v.bankAccountName || '—', fmtNum(net)];
                });
                const sections = rows.length ? [
                    { title: 'Posted Cheques', rows },
                    { title: 'Totals', hideHeading: true, emphasized: true, rows: [['', '', '', '', 'Grand Total', fmtNum(total)]] },
                ] : [];
                return {
                    id: reportId,
                    title: activeParams.value.title,
                    subtitle: `${fmtDisplayDate(params.startDate)} to ${fmtDisplayDate(params.endDate)}`,
                    companyName: companyName.value,
                    generatedAt: generatedTimestamp(),
                    landscape: true,
                    columns: [
                        { title: 'Date', width: 12, alignment: 'left' },
                        { title: 'Batch #', width: 12, alignment: 'left' },
                        { title: 'Cheque No.', width: 14, alignment: 'left' },
                        { title: 'Payee', width: 24, alignment: 'left' },
                        { title: 'Bank Account', width: 24, alignment: 'left' },
                        { title: 'Amount (GHS)', width: 14, alignment: 'right' },
                    ],
                    sections,
                };
            }

            const [paidRes, unpaidRes] = await Promise.all([
                axios.get(`/GeneralLedger/GetPaidWithholdings?startDate=${params.startDate}&endDate=${params.endDate}`).catch(() => null),
                axios.get(`/GeneralLedger/GetUnpaidWithholdings?startDate=${params.startDate}&endDate=${params.endDate}`).catch(() => null),
            ]);
            const combined = [...extractList(paidRes), ...extractList(unpaidRes)];
            let totGross = 0, totWh = 0, totVatWh = 0;

            const rows = combined.filter(v => {
                if (!params.includeUnpostedTransaction && !v.isPosted) return false;
                if (batchFilter && !(v.batchNo || '').toLowerCase().includes(batchFilter)) return false;
                if (params.ouId && !(v.details || []).some(d => String(d.ouId || '').toLowerCase() === String(params.ouId).toLowerCase())) return false;
                return true;
            }).map(v => {
                const sum = v.withholdingSettings?.summary || {};
                const gross = Number(v.grossAmount ?? sum.grossAmount ?? 0);
                const wh = Number(sum.totalWithheld ?? 0);
                const vatWh = Number(sum.totalVatWithheld ?? 0);
                totGross += gross; totWh += wh; totVatWh += vatWh;
                return [fmtDisplayDate(v.voucherEntryDate), v.batchNo || '—', v.supplierName || '—', v.isPosted ? 'Posted' : 'Draft', fmtNum(gross), fmtNum(wh), fmtNum(vatWh)];
            });

            const sections = rows.length ? [
                { title: 'Withholding Summary', rows },
                { title: 'Totals', hideHeading: true, emphasized: true, rows: [['', '', '', 'Grand Total', fmtNum(totGross), fmtNum(totWh), fmtNum(totVatWh)]] },
            ] : [];

            return {
                id: reportId,
                title: activeParams.value.title,
                subtitle: `${fmtDisplayDate(params.startDate)} to ${fmtDisplayDate(params.endDate)}`,
                companyName: companyName.value,
                generatedAt: generatedTimestamp(),
                landscape: true,
                columns: [
                    { title: 'Date', width: 12, alignment: 'left' },
                    { title: 'Batch #', width: 12, alignment: 'left' },
                    { title: 'Supplier', width: 28, alignment: 'left' },
                    { title: 'Status', width: 10, alignment: 'left' },
                    { title: 'Gross', width: 13, alignment: 'right' },
                    { title: 'Income WH', width: 12, alignment: 'right' },
                    { title: 'VAT WH', width: 13, alignment: 'right' },
                ],
                sections,
            };
        }

        async function buildReconciliationReport(reportId) {
            const start = params.startDate || yearStartStr;
            const end = params.endDate || todayStr;
            const batches = await fetchJournalBatches(start, end, false);
            const bankGlIds = new Set(bankAccountList.value.map(b => String(b.accountId || '').toLowerCase()).filter(Boolean));
            const lines = flattenJournalLines(batches).filter(l => {
                if (params.accountId) return true; // flattenJournalLines already filters by params.accountId
                return !bankGlIds.size || bankGlIds.has(String(l.accountId || '').toLowerCase());
            });
            let totDr = 0, totCr = 0;
            const rows = lines.map(l => {
                totDr += l.debit; totCr += l.credit;
                return [fmtDisplayDate(l.batchDate), l.batchNumber, l.accountName, l.chequeNo || '—', l.description, fmtNum(l.debit), fmtNum(l.credit)];
            });
            const sections = rows.length ? [
                { title: 'Bank Ledger Activity', rows },
                { title: 'Totals', hideHeading: true, emphasized: true, rows: [['', '', '', '', 'Grand Total', fmtNum(totDr), fmtNum(totCr)]] },
            ] : [];
            return {
                id: reportId,
                title: activeParams.value.title,
                subtitle: `${fmtDisplayDate(start)} to ${fmtDisplayDate(end)} · ${params.accountName || 'All bank GL accounts'}`,
                companyName: companyName.value,
                generatedAt: generatedTimestamp(),
                landscape: true,
                columns: [
                    { title: 'Date', width: 11, alignment: 'left' },
                    { title: 'Batch #', width: 11, alignment: 'left' },
                    { title: 'Bank GL Account', width: 22, alignment: 'left' },
                    { title: 'Cheque #', width: 11, alignment: 'left' },
                    { title: 'Description', width: 23, alignment: 'left' },
                    { title: 'Debit', width: 11, alignment: 'right' },
                    { title: 'Credit', width: 11, alignment: 'right' },
                ],
                sections,
            };
        }

        async function buildImprestReport(reportId) {
            const start = params.startDate || yearStartStr;
            const end = params.endDate || todayStr;
            const res = await axios.get(`/GeneralLedger/GetVoucherData?startDate=${start}&endDate=${end}&voucherType=employee`).catch(() => null);
            const items = extractList(res).filter(v => (v.details || []).some(d => d.hasImprest));
            const batchFilter = (params.batchNo || '').trim().toLowerCase();
            let total = 0;
            const rows = items.filter(v => {
                if (!params.includeUnpostedTransaction && !v.isPosted) return false;
                if (batchFilter && !(v.batchNo || '').toLowerCase().includes(batchFilter)) return false;
                if (params.ouId && !(v.details || []).some(d => String(d.ouId || '').toLowerCase() === String(params.ouId).toLowerCase())) return false;
                if (params.accountId && !(v.details || []).some(d => String(d.accountId || '').toLowerCase() === String(params.accountId).toLowerCase())) return false;
                return true;
            }).map(v => {
                const amt = Number(v.grossAmount || 0);
                total += amt;
                return [fmtDisplayDate(v.voucherEntryDate), v.batchNo || '—', v.employeeName || '—', v.isPosted ? 'Posted' : 'Draft', fmtNum(amt)];
            });
            const sections = rows.length ? [
                { title: 'Accountable Imprest Records', rows },
                { title: 'Totals', hideHeading: true, emphasized: true, rows: [['', '', '', 'Grand Total', fmtNum(total)]] },
            ] : [];
            return {
                id: reportId,
                title: activeParams.value.title,
                subtitle: `${fmtDisplayDate(start)} to ${fmtDisplayDate(end)}`,
                companyName: companyName.value,
                generatedAt: generatedTimestamp(),
                landscape: false,
                columns: [
                    { title: 'Date', width: 16, alignment: 'left' },
                    { title: 'Batch #', width: 16, alignment: 'left' },
                    { title: 'Employee', width: 34, alignment: 'left' },
                    { title: 'Status', width: 14, alignment: 'left' },
                    { title: 'Amount (GHS)', width: 20, alignment: 'right' },
                ],
                sections,
            };
        }

        // ── Main Generate Dispatcher ──────────────────────────────────
        async function generateReport() {
            isGenerating.value = true;
            reportError.value = '';
            try {
                const id = selectedReportId.value;
                let rep;
                if (id === 'chart-of-accounts') {
                    rep = buildChartOfAccountsReport();
                } else if (id === 'trial-balance') {
                    rep = await buildTrialBalanceReport();
                } else if (id === 'balance-sheet') {
                    rep = await buildBalanceSheetReport();
                } else if (id === 'operating-statement' || id === 'income-expenditure' || id.startsWith('op-')) {
                    rep = await buildOperatingReport(id);
                } else if (id === 'gl-transactions') {
                    rep = await buildGlTransactionsReport();
                } else if (id.startsWith('voucher-')) {
                    rep = await buildVoucherReportSet(id);
                } else if (id.startsWith('petty-')) {
                    rep = await buildPettyCashReport(id);
                } else if (id.startsWith('hw-')) {
                    rep = await buildHwReport(id);
                } else if (id.startsWith('recon-')) {
                    rep = await buildReconciliationReport(id);
                } else if (id.startsWith('imprest-')) {
                    rep = await buildImprestReport(id);
                } else {
                    rep = buildChartOfAccountsReport();
                }
                currentReport.value = rep;
            } catch (err) {
                console.error('Report generation error:', err);
                reportError.value = err?.message || 'An unexpected error occurred while generating the report.';
            } finally {
                isGenerating.value = false;
            }
        }

        // ── Lifecycle ─────────────────────────────────────────────────
        onMounted(async () => {
            isGenerating.value = true;
            try {
                await loadReferenceData();
                await generateReport();
            } catch (err) {
                console.error('Reports init error:', err);
                reportError.value = 'Unable to initialize General Ledger reports.';
                isGenerating.value = false;
            }
        });

        return {
            selectedReportId,
            activeParams,
            params,
            isGenerating,
            reportError,
            currentReport,
            accountsList,
            costCenterList,
            bankAccountList,
            imprestCategoryList,
            recipientList,
            generateReport,
        };
    },
});

if (typeof ReportViewerPlugin !== 'undefined') {
    app.use(ReportViewerPlugin);
}

app.mount('#app');
