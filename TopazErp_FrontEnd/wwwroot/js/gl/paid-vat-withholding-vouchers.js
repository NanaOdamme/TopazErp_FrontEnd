/**
 * paid-vat-withholding-vouchers.js
 * Read-only Master-Detail Collapsible Table for Paid VAT Withholding Vouchers.
 * No action buttons — filtering and expansion only.
 * API: GET /GeneralLedger/GetPaidVatWithholdings?startDate=&endDate=
 */

const app = Vue.createApp({
    data() {
        const threeMonthsAgo = new Date();
        threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);

        return {
            isShimmerLoading: false,
            isLoading: false,

            // Raw list from server
            voucherList: [],

            // Filter state
            useDateFilter: false,
            activeDatePreset: 'all',   // 'today' | 'month' | '3months' | 'year' | 'all'
            startDate: threeMonthsAgo.toISOString().split('T')[0],
            endDate: new Date().toISOString().split('T')[0],
            postingStatus: 'all',      // 'all' | 'draft' | 'posted'
            searchQuery: '',

            // Collapsible state
            expandedIds: [],

            // Pagination
            currentPage: 1,
            pageSize: 15,
            pageSizeOptions: [10, 15, 25, 50, 100],
        };
    },

    computed: {
        /* ── Client-side Filtered Vouchers ─────────────────────── */
        filteredVoucherList() {
            let list = this.voucherList || [];

            // 1. VAT withholding filter: only records with VAT withholding
            list = list.filter(v => (parseFloat(v.totalVatWithheld) > 0) || (v.hasVatWithhold === true));

            // 2. Posting status
            if (this.postingStatus === 'posted') {
                list = list.filter(v => v.isPosted === true);
            } else if (this.postingStatus === 'draft') {
                list = list.filter(v => v.isPosted === false);
            }

            // 3. Search query
            if (this.searchQuery && this.searchQuery.trim() !== '') {
                const q = this.searchQuery.toLowerCase().trim();
                list = list.filter(v => {
                    const batchMatch   = (v.batchNumber || '').toLowerCase().includes(q);
                    const supMatch     = (v.supplierName || v.recipient || '').toLowerCase().includes(q);
                    const descMatch    = (v.description || '').toLowerCase().includes(q);
                    const currMatch    = (v.currencyName || v.currencyCode || '').toLowerCase().includes(q);
                    const bankMatch    = (v.bankAccountName || '').toLowerCase().includes(q);
                    const detailMatch  = (v.details || []).some(d =>
                        (d.accountName || '').toLowerCase().includes(q) ||
                        (d.description || '').toLowerCase().includes(q) ||
                        (d.ouName || '').toLowerCase().includes(q) ||
                        (d.referenceNumber || '').toLowerCase().includes(q) ||
                        (d.invoiceNo || '').toLowerCase().includes(q) ||
                        (d.chequeNo || '').toLowerCase().includes(q)
                    );
                    return batchMatch || supMatch || descMatch || currMatch || bankMatch || detailMatch;
                });
            }

            return list;
        },

        /* ── Pagination ────────────────────────────────────────── */
        paginatedVouchers() {
            const start = (this.currentPage - 1) * this.pageSize;
            return this.filteredVoucherList.slice(start, start + this.pageSize);
        },

        totalPages() {
            return Math.ceil(this.filteredVoucherList.length / this.pageSize) || 1;
        },

        startIndex() {
            return this.filteredVoucherList.length === 0 ? 0 : (this.currentPage - 1) * this.pageSize + 1;
        },

        endIndex() {
            return Math.min(this.currentPage * this.pageSize, this.filteredVoucherList.length);
        },

        /* ── KPI Totals ─────────────────────────────────────────── */
        totalBatches() {
            return this.filteredVoucherList.length;
        },

        totalGrossAmount() {
            return this.filteredVoucherList.reduce((sum, v) => sum + (parseFloat(v.grossAmount) || 0), 0);
        },

        totalVatAmount() {
            return this.filteredVoucherList.reduce((sum, v) => sum + (parseFloat(v.totalVatAmount) || 0), 0);
        },

        totalVatWithheldAmount() {
            return this.filteredVoucherList.reduce((sum, v) => sum + (parseFloat(v.totalVatWithheld) || 0), 0);
        },

        totalNetAmount() {
            return this.filteredVoucherList.reduce((sum, v) => sum + (parseFloat(v.netAmount) || 0), 0);
        },

        isAllExpanded() {
            if (this.paginatedVouchers.length === 0) return false;
            return this.paginatedVouchers.every(v => this.isExpanded(v.id));
        },
    },

    watch: {
        searchQuery()   { this.currentPage = 1; },
        postingStatus() { this.currentPage = 1; },
        pageSize()      { this.currentPage = 1; },
    },

    methods: {
        /* ══════════════════════════════════════════════════════
           Collapsible Accordion Logic
        ══════════════════════════════════════════════════════ */
        toggleExpand(id) {
            const idx = this.expandedIds.indexOf(id);
            if (idx > -1) {
                this.expandedIds.splice(idx, 1);
            } else {
                this.expandedIds.push(id);
            }
        },

        isExpanded(id) {
            return this.expandedIds.includes(id);
        },

        expandAll() {
            const currentIds = this.paginatedVouchers.map(v => v.id);
            this.expandedIds = Array.from(new Set([...this.expandedIds, ...currentIds]));
        },

        collapseAll() {
            const currentIds = new Set(this.paginatedVouchers.map(v => v.id));
            this.expandedIds = this.expandedIds.filter(id => !currentIds.has(id));
        },

        toggleAllExpansion() {
            if (this.isAllExpanded) {
                this.collapseAll();
            } else {
                this.expandAll();
            }
        },

        batchDebitSum(item) {
            if (!item.details || item.details.length === 0) return item.grossAmount || 0;
            return item.details.reduce((sum, d) => sum + (parseFloat(d.debitAmount) || 0), 0);
        },

        batchCreditSum(item) {
            if (!item.details || item.details.length === 0) return item.grossAmount || 0;
            return item.details.reduce((sum, d) => sum + (parseFloat(d.creditAmount) || 0), 0);
        },

        isBatchBalanced(item) {
            const debits  = this.batchDebitSum(item);
            const credits = this.batchCreditSum(item);
            return Math.abs(debits - credits) < 0.05;
        },

        /* ══════════════════════════════════════════════════════
           Data Fetching
        ══════════════════════════════════════════════════════ */
        async loadData() {
            this.isShimmerLoading = true;
            try {
                const now = new Date();
                const startDateStr = this.useDateFilter && this.startDate
                    ? this.startDate
                    : '2000-01-01';
                const endDateStr = this.useDateFilter && this.endDate
                    ? this.endDate
                    : `${now.getFullYear() + 2}-12-31`;

                const params = new URLSearchParams({
                    startDate: startDateStr,
                    endDate: endDateStr,
                });

                let response;
                try {
                    response = await axios.get(`/GeneralLedger/GetPaidVatWithholdings?${params}`);
                } catch (apiErr) {
                    console.warn('API error fetching paid VAT withholding data:', apiErr);
                }

                const raw = this._extractList(response);
                this.voucherList = raw.map(v => this._mapVoucher(v));
            } catch (err) {
                console.error(err);
                this.toastHandler('error', 'Unable to retrieve paid VAT withholding vouchers.');
            } finally {
                this.isShimmerLoading = false;
            }
        },

        /* ══════════════════════════════════════════════════════
           Data Mapping Helpers
        ══════════════════════════════════════════════════════ */
        _extractList(response) {
            if (!response) return [];
            const data = response.data !== undefined ? response.data : response;
            if (Array.isArray(data)) return data;
            if (Array.isArray(data?.result)) return data.result;
            if (Array.isArray(data?.items)) return data.items;
            if (Array.isArray(data?.data)) return data.data;
            if (Array.isArray(data?.result?.items)) return data.result.items;
            return [];
        },

        _mapVoucher(v) {
            const batchNumber = v.batchNo || v.batchNumber || '—';
            const recipient   = v.supplierName || v.recipient || v.payeeName || '—';
            const wh          = v.withholdingSettings || {};
            const summary     = wh.summary || {};
            const baseAmount  = parseFloat(wh.baseAmount != null ? wh.baseAmount : (v.baseAmount || 0));

            // GETFL + NHIL
            let getflNhil = 0;
            if (Array.isArray(wh.taxFlags) && wh.taxFlags.length) {
                wh.taxFlags.forEach(t => {
                    if ((t.key === 'getfl' || t.key === 'nhil') && t.enabled) {
                        const amt = (t.amount != null && parseFloat(t.amount) > 0)
                            ? parseFloat(t.amount)
                            : ((parseFloat(t.rate || 0) / 100) * baseAmount);
                        getflNhil += amt;
                    }
                });
            } else {
                const getflRate = parseFloat(v.getFundLevyRate || 0);
                const nhilRate  = parseFloat(v.nationalHealthInsuranceLevyRate || 0);
                getflNhil = ((getflRate / 100) * baseAmount) + ((nhilRate / 100) * baseAmount);
            }

            // VAT amount
            let totalVatAmount = parseFloat(wh.totalVatAmount != null ? wh.totalVatAmount : (v.totalVatAmount || 0));
            if (!totalVatAmount && Array.isArray(wh.taxFlags)) {
                const vatFlag = wh.taxFlags.find(t => t.key === 'vat' && t.enabled);
                if (vatFlag) {
                    totalVatAmount = (vatFlag.amount != null && parseFloat(vatFlag.amount) > 0)
                        ? parseFloat(vatFlag.amount)
                        : ((parseFloat(vatFlag.rate || 0) / 100) * baseAmount);
                }
            }

            // VAT Withholding rate
            const vatWhFlag = Array.isArray(wh.taxFlags)
                ? wh.taxFlags.find(t => t.key === 'vatWh' && t.enabled)
                : null;
            const vatWithholdingRate = parseFloat(
                vatWhFlag?.rate != null ? vatWhFlag.rate : (v.withHoldingVatPercentage || 0)
            );

            // Withheld amounts
            const totalWithheld = parseFloat(
                summary.totalWithheld != null ? summary.totalWithheld : (v.totalWithheld || 0)
            );
            const totalVatWithheld = parseFloat(
                summary.totalVatWithheld != null ? summary.totalVatWithheld : (v.totalVatWithheld || 0)
            );
            const grossAmount = parseFloat(v.grossAmount != null ? v.grossAmount : (summary.grossAmount || 0));
            const netAmount   = parseFloat(v.netAmount   != null ? v.netAmount   : (summary.netAmount   || 0));

            // Proposed journal entries → detail rows
            const rawLines = Array.isArray(v.proposedJournalEntries)
                ? v.proposedJournalEntries
                : (v.proposedJournalEntries?.lines || v.proposedJournalEntry?.lines || v.lines || []);

            const firstInvoiceNo = (Array.isArray(v.details) && v.details[0]?.invoiceNo) ? v.details[0].invoiceNo : '';

            let lines = [];
            if (rawLines.length > 0) {
                lines = rawLines.map((l, idx) => ({
                    id:              l.id || `${v.id || 'pj'}_${idx}`,
                    batchNumber:     l.batchNumber || batchNumber || '',
                    referenceNumber: l.referenceNumber || '',
                    invoiceNo:       l.invoiceNo || firstInvoiceNo || '',
                    accountName:     l.accountDisplay || l.accountName || '',
                    description:     l.description || '',
                    debitAmount:     parseFloat(l.debitAmount  || 0),
                    creditAmount:    parseFloat(l.creditAmount || 0),
                    ouName:          l.ouName || '—',
                    chequeNo:        l.chequeNo || v.chequeNo || '',
                }));
            } else if (Array.isArray(v.details) && v.details.length > 0) {
                lines = v.details.map((d, idx) => ({
                    id:              d.id || `${v.id || 'det'}_${idx}`,
                    batchNumber:     batchNumber || '',
                    referenceNumber: d.referenceNo || d.referenceNumber || '',
                    invoiceNo:       d.invoiceNo || '',
                    accountName:     d.debitAccountName || d.accountName || '',
                    description:     d.description || '',
                    debitAmount:     parseFloat(d.localDebitAmount != null ? d.localDebitAmount : (d.amount || 0)),
                    creditAmount:    parseFloat(d.creditAmount || 0),
                    ouName:          d.ouName || '—',
                    chequeNo:        v.chequeNo || '',
                }));
            }

            return {
                id:                 v.id,
                supplierName:       v.supplierName || recipient,
                recipient:          recipient,
                batchNumber,
                batchNo:            batchNumber,
                voucherEntryDate:   v.voucherEntryDate ? String(v.voucherEntryDate).split('T')[0] : '',
                paymentDate:        v.paymentDate      ? String(v.paymentDate).split('T')[0]      : '',
                description:        v.description || v.voucherDescription || '',
                currencyName:       v.currencyCode || v.currencyName || 'GHS',
                currencyCode:       v.currencyCode || 'GHS',
                bankAccountName:    v.bankAccountName || '',
                bankName:           v.bankName || '',
                modePayment:        v.modePayment || '',
                chequeNo:           v.chequeNo || '',
                taxType:            wh.taxType || '',
                grossAmount,
                baseAmount,
                withholdingRate:    parseFloat(wh.withHoldingRate != null ? wh.withHoldingRate : (wh.rate != null ? wh.rate : (v.withHoldingRate || 0))),
                vatWithholdingRate,
                getflNhil:          parseFloat(getflNhil.toFixed(4)),
                totalVatAmount,
                totalWithheld,
                totalVatWithheld,
                hasWithHolding:     Boolean(wh.hasWithHolding || totalWithheld > 0),
                hasVatWithhold:     Boolean(vatWhFlag || v.hasVatWithhold || totalVatWithheld > 0),
                netAmount,
                isPosted:           Boolean(v.isPosted != null ? v.isPosted : v.IsPosted),
                taxFlags:           Array.isArray(wh.taxFlags) ? wh.taxFlags.filter(f => f.enabled) : [],
                details:            lines,
                detailsCount:       lines.length,
            };
        },

        /* ══════════════════════════════════════════════════════
           Date Filtering Logic
        ══════════════════════════════════════════════════════ */
        toggleDateFilter() {
            this.useDateFilter = !this.useDateFilter;
            if (this.useDateFilter && this.activeDatePreset === 'all') {
                this.setQuickDate('3months');
            } else {
                this.loadData();
            }
        },

        onDateToggleChange() {
            if (this.useDateFilter && this.activeDatePreset === 'all') {
                this.setQuickDate('3months');
            } else {
                this.loadData();
            }
        },

        setQuickDate(preset) {
            this.activeDatePreset = preset;
            this.useDateFilter = true;
            const now = new Date();
            const pad = n => String(n).padStart(2, '0');
            const fmt = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

            if (preset === 'today') {
                this.startDate = fmt(now);
                this.endDate   = fmt(now);
            } else if (preset === 'month') {
                const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
                this.startDate = fmt(firstDay);
                this.endDate   = fmt(now);
            } else if (preset === '3months') {
                const ago = new Date();
                ago.setMonth(ago.getMonth() - 3);
                this.startDate = fmt(ago);
                this.endDate   = fmt(now);
            } else if (preset === 'year') {
                const firstDayYear = new Date(now.getFullYear(), 0, 1);
                this.startDate = fmt(firstDayYear);
                this.endDate   = fmt(now);
            }
            this.loadData();
        },

        applyDateFilter() {
            this.activeDatePreset = 'custom';
            this.loadData();
        },

        disableDateFilter() {
            this.useDateFilter    = false;
            this.activeDatePreset = 'all';
            const ago = new Date();
            ago.setMonth(ago.getMonth() - 3);
            this.startDate = ago.toISOString().split('T')[0];
            this.endDate   = new Date().toISOString().split('T')[0];
            this.loadData();
        },

        resetFilters() {
            this.searchQuery   = '';
            this.postingStatus = 'all';
            this.disableDateFilter();
        },

        /* ══════════════════════════════════════════════════════
           Pagination
        ══════════════════════════════════════════════════════ */
        goToPage(page) {
            if (page >= 1 && page <= this.totalPages) {
                this.currentPage = page;
                window.scrollTo({ top: 0, behavior: 'smooth' });
            }
        },

        /* ══════════════════════════════════════════════════════
           Formatting Utilities
        ══════════════════════════════════════════════════════ */
        fmtCurrency(val) {
            if (val == null || isNaN(val)) return '0.00';
            return Number(val).toLocaleString('en-US', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
            });
        },

        fmtDate(val) {
            if (!val) return '—';
            try {
                const d = new Date(val);
                if (isNaN(d.getTime())) return String(val).split('T')[0];
                return d.toLocaleDateString('en-GB', {
                    day: '2-digit', month: 'short', year: 'numeric',
                });
            } catch {
                return String(val);
            }
        },

        toastHandler(type, message = 'An unexpected error occurred.') {
            if (typeof Swal === 'undefined') {
                console.log(`[Toast ${type}]: ${message}`);
                return;
            }
            Swal.fire({
                toast: true,
                position: 'top-end',
                icon: type === 'error' ? 'error' : (type === 'warning' ? 'warning' : 'success'),
                title: message,
                showConfirmButton: false,
                timer: 3500,
                timerProgressBar: true,
            });
        },
    },

    created() {
        this.loadData();
    },
});

app.mount('#app');
