/**
 * gl-reports.js
 * General Ledger Reports hub structured around:
 *   - Last Closed Period display
 *   - 1. Report Type (Trial Balance)
 *   - 2. Report Options (Trial Balance: I/II/III, Prior Period: None, FX Revaluations: I/II)
 *   - 3. Report Parameters (dynamic per option)
 * Powered by TopazReportViewer.
 */

const { createApp, ref, shallowRef, reactive, computed, watch, onMounted } = Vue;

const app = createApp({
    setup() {
        const emptyGuid = '00000000-0000-0000-0000-000000000000';
        const todayStr = moment().format('YYYY-MM-DD');
        const yearStartStr = moment().startOf('year').format('YYYY-MM-DD');

        // ── Report Type / Option Configuration ────────────────────────
        const REPORT_OPTIONS_CONFIG = {
            'trial-balance': [
                { value: 'trial-balance',   label: 'Trial Balance',   subTypes: ['I', 'II', 'III'] },
                { value: 'prior-period',    label: 'Prior Period',    subTypes: [] },
                { value: 'fx-revaluations', label: 'FX Revaluations', subTypes: ['I', 'II'] },
            ],
        };

        // ── State ─────────────────────────────────────────────────────
        const lastClosedPeriod   = ref('');
        const selectedReportType = ref('trial-balance');
        const selectedOption     = ref('trial-balance');
        const selectedSubType    = ref('I');
        const isGenerating       = ref(false);
        const reportError        = ref('');
        const currentReport      = shallowRef(null);

        const params = reactive({
            startDate:                   yearStartStr,
            endDate:                     todayStr,
            ouId:                        '',
            accountId:                   '',
            accountName:                 '',

            // Checkboxes
            revalue:                     false,
            includeGlTransactions:       true,
            includeArTransactions:       true,
            includeApTransactions:       true,
            accountsWithoutTransactions: false,

            // Dropdowns
            transactionFilter:           'all', // 'all' | 'without-transactions' | 'with-transactions'
            accountingPeriod:            '',
        });

        // ── Reference Data ────────────────────────────────────────────
        const companyName       = ref('Topaz ERP');
        const accountsList      = ref([]);
        const costCenterList    = ref([]);
        const accountingPeriods = ref([]);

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

        // ── Computed ──────────────────────────────────────────────────
        const reportOptionList = computed(() => REPORT_OPTIONS_CONFIG[selectedReportType.value] || []);

        const currentOptionConfig = computed(() =>
            reportOptionList.value.find(o => o.value === selectedOption.value) || reportOptionList.value[0] || { subTypes: [] }
        );

        const availableSubTypes = computed(() => currentOptionConfig.value.subTypes || []);

        // Reset option when report type changes
        watch(selectedReportType, () => {
            const firstOpt = reportOptionList.value[0];
            selectedOption.value = firstOpt ? firstOpt.value : '';
            selectedSubType.value = firstOpt?.subTypes?.[0] || '';
        });

        // Reset sub type when report option changes
        watch(selectedOption, () => {
            selectedSubType.value = availableSubTypes.value[0] || '';
        });

        // Keep accountName in sync when accountId changes
        watch(() => params.accountId, id => {
            if (!id) {
                params.accountName = '';
                return;
            }
            const acc = accountsList.value.find(a => String(a.id).toLowerCase() === String(id).toLowerCase());
            params.accountName = acc ? (acc.accountName || acc.accountIdentifier || '') : '';
        });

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
            if (!params.ouId) return 'All OUs';
            return costCenterList.value.find(c => String(c.id).toLowerCase() === String(params.ouId).toLowerCase())?.name || 'Selected OU';
        }

        function buildGlReportDto() {
            const opt = selectedOption.value;
            const base = {
                reportType: selectedReportType.value,
                reportOption: opt,
                subType: selectedSubType.value || null,
                ouId: params.ouId || emptyGuid,
                accountId: params.accountId || emptyGuid,
                accountName: params.accountName || '',
                isPrior: opt === 'prior-period',
            };

            if (opt === 'trial-balance') {
                return {
                    ...base,
                    startDate: params.startDate || null,
                    endDate: params.endDate || null,
                    revalue: Boolean(params.revalue),
                    includeGlTransactions: Boolean(params.includeGlTransactions),
                    includeArTransactions: Boolean(params.includeArTransactions),
                    includeApTransactions: Boolean(params.includeApTransactions),
                    transactionFilter: params.transactionFilter,
                };
            }

            if (opt === 'prior-period') {
                return {
                    ...base,
                    accountingPeriod: params.accountingPeriod || null,
                    accountsWithoutTransactions: Boolean(params.accountsWithoutTransactions),
                };
            }

            // fx-revaluations
            return {
                ...base,
                startDate: params.startDate || null,
                endDate: params.endDate || null,
                includeGlTransactions: Boolean(params.includeGlTransactions),
                includeArTransactions: Boolean(params.includeArTransactions),
                includeApTransactions: Boolean(params.includeApTransactions),
            };
        }

        // ── Reference Loaders ─────────────────────────────────────────
        async function loadReferenceData() {
            const safeGet = url => axios.get(url).catch(() => null);
            const [profRes, activeAccRes, inactiveAccRes, ccRes] = await Promise.all([
                safeGet('/GeneralLedger/GetBusinessProfile'),
                safeGet('/GeneralLedger/GetAccountDetails?pageNo=1&pageSize=5000&isActive=true'),
                safeGet('/GeneralLedger/GetAccountDetails?pageNo=1&pageSize=5000&isActive=false'),
                safeGet('/SharedResource/GetCostCenters?pageNo=1&pageSize=2000'),
            ]);

            if (profRes?.data?.result) {
                const prof = profRes.data.result;
                companyName.value = prof.companyName || prof.businessName || 'Topaz ERP';
                const closed = prof.lastClosedPeriod || prof.closedPeriod || prof.lastPeriodClosed;
                if (closed) lastClosedPeriod.value = closed;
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

            costCenterList.value = buildCostCenterHierarchy(extractList(ccRes));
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

        // ── Report Builder ────────────────────────────────────────────
        async function buildTrialBalanceReport() {
            const payload = buildGlReportDto();

            const res = await axios.post('/GeneralLedger/GetTrialBalance', payload);
            const rawResult = res.data?.result ?? res.data?.Result ?? res.data;
            const tb = Array.isArray(rawResult) ? (rawResult[0] || {}) : (rawResult || {});

            // Update last closed period if returned by the report payload
            const apiClosedPeriod = tb.lastClosedPeriod || tb.LastClosedPeriod || tb.closedPeriod || tb.ClosedPeriod;
            if (apiClosedPeriod) lastClosedPeriod.value = apiClosedPeriod;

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

            const optionLabel = currentOptionConfig.value.label || 'Trial Balance';
            const subTypeSuffix = selectedSubType.value ? ` (${selectedSubType.value})` : '';
            const periodStatus = tb.periodStatus || tb.PeriodStatus || '';
            const rangeText = selectedOption.value === 'prior-period'
                ? (params.accountingPeriod ? `Period ${params.accountingPeriod}` : 'Prior Period')
                : `for the Period ${fmtDisplayDate(params.startDate)} to ${fmtDisplayDate(params.endDate)}`;

            const defaultTitle = `${optionLabel}${subTypeSuffix} ${rangeText}${periodStatus ? ` (${periodStatus})` : ''}`;
            const title = tb.reportTitle || tb.ReportTitle || defaultTitle;
            const printedOn = tb.reportPrintedOn || tb.ReportPrintedOn || moment().format('DD-MMMM-YYYY');
            const compName = tb.companyName || tb.CompanyName || companyName.value;
            const ccSubtitle = params.ouId ? `OU: ${selectedCostCenterName()}` : '';

            return {
                id: `${selectedOption.value}${selectedSubType.value ? '-' + selectedSubType.value.toLowerCase() : ''}`,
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

        // ── Main Generate Dispatcher ──────────────────────────────────
        async function generateReport() {
            isGenerating.value = true;
            reportError.value = '';
            try {
                currentReport.value = await buildTrialBalanceReport();
            } catch (err) {
                console.error('Report generation error:', err);
                reportError.value = err?.message || 'An unexpected error occurred while generating the report.';
            } finally {
                isGenerating.value = false;
            }
        }

        // ── Lifecycle ─────────────────────────────────────────────────
        onMounted(async () => {
            try {
                await loadReferenceData();
            } catch (err) {
                console.error('Reports init error:', err);
                reportError.value = 'Unable to initialize General Ledger reports.';
            }
        });

        return {
            lastClosedPeriod,
            selectedReportType,
            selectedOption,
            selectedSubType,
            reportOptionList,
            availableSubTypes,
            params,
            isGenerating,
            reportError,
            currentReport,
            accountsList,
            costCenterList,
            accountingPeriods,
            generateReport,
        };
    },
});

if (typeof ReportViewerPlugin !== 'undefined') {
    app.use(ReportViewerPlugin);
}

app.mount('#app');
