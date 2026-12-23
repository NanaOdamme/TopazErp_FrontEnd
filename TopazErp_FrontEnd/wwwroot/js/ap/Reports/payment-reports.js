(() => {
    'use strict';

    const ALL_PAYMENTS = 'all';

    // How many receipt requests run at the same time.
    const MAX_PARALLEL_REQUESTS = 5;

    const pad = (value) => String(value).padStart(2, '0');

    const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    // Convert dates to YYYY-MM-DD without Moment.
    const isoDate = (date) => {
        if (date === null || date === undefined || date === '') return '';

        if (typeof date === 'string') {
            const raw = date.trim();

            if (!raw) return '';

            if (/^\d{4}-\d{2}-\d{2}/.test(raw)) {
                return raw.slice(0, 10);
            }

            // Handle .NET JSON dates.
            const ms = /\/Date\((-?\d+)\)\//.exec(raw);

            if (ms) {
                const d = new Date(Number(ms[1]));

                return Number.isNaN(d.getTime())
                    ? ''
                    : `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
            }

            // Handle DD/MM/YYYY or DD-MM-YYYY.
            const dmy = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/.exec(raw);

            if (dmy) {
                return `${dmy[3]}-${pad(dmy[2])}-${pad(dmy[1])}`;
            }

            // Handle YYYY/MM/DD.
            const ymd = /^(\d{4})[/-](\d{1,2})[/-](\d{1,2})/.exec(raw);

            if (ymd) {
                return `${ymd[1]}-${pad(ymd[2])}-${pad(ymd[3])}`;
            }

            // Handle DD-Mon-YYYY (e.g. 10-Nov-2026) — the API's paymentDate format.
            const dMonY = /^(\d{1,2})[- ]([A-Za-z]+)[- ](\d{4})$/.exec(raw);

            if (dMonY) {
                const months = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
                const month = months[dMonY[2].slice(0, 3).toLowerCase()];

                if (month) {
                    return `${dMonY[3]}-${pad(month)}-${pad(dMonY[1])}`;
                }
            }
        }

        const d = date instanceof Date ? date : new Date(date);

        if (Number.isNaN(d.getTime())) return '';

        const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);

        return local.toISOString().slice(0, 10);
    };

    // YYYY-MM-DD (or any supported input) -> 16-Nov-2026, matching the API's own style.
    const displayDate = (value) => {
        const iso = isoDate(value);

        if (!iso) return '';

        const [y, m, d] = iso.split('-');

        return `${d}-${MONTHS_SHORT[Number(m) - 1]}-${y}`;
    };

    // Case-insensitive field reader: read(row, 'chequeNo') also finds 'ChequeNo'.
    const read = (row, ...keys) => {
        if (!row) return '';

        for (const key of keys) {
            if (row[key] !== undefined && row[key] !== null && row[key] !== '') {
                return row[key];
            }

            const pascal = key.charAt(0).toUpperCase() + key.slice(1);

            if (row[pascal] !== undefined && row[pascal] !== null && row[pascal] !== '') {
                return row[pascal];
            }
        }

        return '';
    };

    // The viewer inserts values as HTML, so text must be escaped.
    const esc = (value) => String(value ?? '').replace(/[&<>"'{}]/g, (c) => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;',
        "'": '&#39;', '{': '&#123;', '}': '&#125;',
    }[c]));

    // Fully transparent, so a missing logo shows nothing.
    const TRANSPARENT_PIXEL = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR4nGNgAAIAAAUAAXpeqz8AAAAASUVORK5CYII=';

    // companyLogo arrives as raw base64 — turn it into a data URI.
    const toLogoDataUri = (logo) => {
        if (!logo) return TRANSPARENT_PIXEL;

        return logo.startsWith('data:') ? logo : `data:image/jpeg;base64,${logo}`;
    };

    // Runs worker over items, a few at a time, and keeps the original order.
    const mapWithLimit = async (items, limit, worker) => {
        const results = new Array(items.length);
        let next = 0;

        const run = async () => {
            while (next < items.length) {
                const i = next++;
                results[i] = await worker(items[i]);
            }
        };

        await Promise.all(
            Array.from({ length: Math.min(limit, items.length) }, run)
        );

        return results;
    };

    const app = Vue.createApp({
        data() {
            return {
                emptyGuid: '00000000-0000-0000-0000-000000000000',
                isLoading: false,
                payload: {},

                reportType: 'Invoice',
                subReportType: 'supplier-report',

                reportApiBaseUrl: '',

                startDate: isoDate(new Date()),
                endDate: isoDate(new Date()),

                // The first entry is "All Payments", then the real payments.
                paymentList: [],
                supplierList: [],

                batchNumber: '',
                supplierId: '',
                paymentId: '',

                reportPath: '',
                reportHeader: [],
                reportPathConfig: {
                    invoicePaymentReceiptReportPath: '/ReportTemplates/Ap/ap-payment-receipt.html',
                    invoicePaymentSummaryReportPath: '/ReportTemplates/Ap/ap-payment-summary.html',
                    invoicePaymentSupplierReport: '/ReportTemplates/Ap/ap-payment-summary.html',
                    invoicePaymentByDateReportPath: '/ReportTemplates/Ap/ap-payment-summary.html',
                },

                viewerColor: '#ff2056',
                // Holds ONE entry that contains every receipt, so the page
                // shows one viewer and everything prints together.
                receiptList: [],
                summaryData: null,
                summaryTitle: '',
                reportData: [],
                showReceipt: false,
            };
        },

        methods: {
            // report header — pass a title override so the receipt gets its own heading.
            async getReportHeader(titleOverride) {
                let title = titleOverride || 'AP Payments';

                if (!titleOverride && this.subReportType === 'date-report') {
                    title = `AP Payments from ${this.startDate} to ${this.endDate}`;
                }

                const url = `/Ap/GetReportHeader?title=${encodeURIComponent(title)}`;
                const response = await axios.get(url);

                this.reportHeader = response.data?.result || [];
                return this.reportHeader;
            },

            // Fetches the header and always returns a single usable object.
            async getReportHeaderData(title) {
                try {
                    const header = await this.getReportHeader(title);
                    return Array.isArray(header) && header.length ? header[0] : {};
                } catch (e) {
                    console.warn('Report header not loaded:', e);
                    return {};
                }
            },

            unwrapList(response) {
                const data = response?.data;

                if (Array.isArray(data)) return data;
                if (Array.isArray(data?.result)) return data.result;
                if (Array.isArray(data?.result?.items)) return data.result.items;
                if (Array.isArray(data?.items)) return data.items;
                if (Array.isArray(data?.data)) return data.data;

                return [];
            },

            groupBy(data, key) {
                return data.reduce((groups, item) => {
                    const value = item[key] || '--';

                    if (!groups[value]) {
                        groups[value] = [];
                    }

                    groups[value].push(item);

                    return groups;
                }, {});
            },

            sum(data, key) {
                return data.reduce((total, item) => {
                    return total + (Number(item[key]) || 0);
                }, 0);
            },

            formatAmount(value) {
                return (Number(value) || 0).toLocaleString('en-GH', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                });
            },

            getPayments() {
                axios.get('/Ap/GetPayments/')
                    .then((response) => {
                        const payments = this.unwrapList(response)
                            .filter((payment) => payment.isCanceled === false)
                            .map((payment) => ({
                                ...payment,
                                paymentId: payment.id,
                                displayText: `${payment.batchNumber}-${payment.supplierName ?? payment.vendorName ?? payment.customerName ?? ''}`,
                            }));

                        if (payments.length > 0) {
                            this.paymentList = [
                                { id: ALL_PAYMENTS, paymentId: ALL_PAYMENTS, displayText: 'All Payments' },
                                ...payments,
                            ];

                            // Start with all payments. To start with a single
                            // payment instead, use this.paymentList[1].
                            this.paymentId = this.paymentList[0].id;
                        } else {
                            this.paymentList = [];
                            this.paymentId = '';
                        }
                    })
                    .catch((err) => {
                        console.error('Error loading payments:', err);
                        this.toastHandler('error', 'Unable to get payments.');
                    });
            },

            getSuppliers() {
                axios.get('/SharedResource/GetSuppliers')
                    .then((response) => {
                        this.supplierList = this.unwrapList(response);

                        if (this.supplierList.length > 0) {
                            this.supplierId = this.supplierList[0].id;
                        }
                    })
                    .catch((err) => {
                        console.error('Error loading suppliers:', err);
                        this.toastHandler('error', 'Unable to get suppliers.');
                    });
            },

            getReportData() {
                if (this.isLoading) return;

                if (this.reportType !== 'Invoice') {
                    this.toastHandler('warning', 'Please select a valid report type.');
                    return;
                }

                let url = '/Ap/GetApPaymentsReport';

                this.reportPath = this.reportPathConfig.invoicePaymentSummaryReportPath;

                switch (this.subReportType) {
                    case 'summary-report':
                        this.reportPath = this.reportPathConfig.invoicePaymentSummaryReportPath;
                        url = '/Ap/GetApPaymentsReport';
                        break;

                    case 'supplier-report':
                        if (!this.supplierId) {
                            this.toastHandler('warning', 'Please select a supplier.');
                            return;
                        }

                        this.reportPath = this.reportPathConfig.invoicePaymentSupplierReport;
                        url = `/Ap/GetApPaymentsBySupplier?SupplierId=${encodeURIComponent(this.supplierId)}`;
                        break;

                    case 'date-report':
                        if (!this.startDate || !this.endDate) {
                            this.toastHandler('warning', 'Please select a start date and end date.');
                            return;
                        }

                        if (this.startDate > this.endDate) {
                            this.toastHandler('warning', 'Start date cannot be later than end date.');
                            return;
                        }

                        this.reportPath = this.reportPathConfig.invoicePaymentByDateReportPath;
                        url = `/Ap/GetApPaymentsByDate?StartDate=${encodeURIComponent(this.startDate)}&EndDate=${encodeURIComponent(this.endDate)}`;
                        break;

                    case 'batchNumber':
                        if (!this.paymentId) {
                            this.toastHandler('warning', 'Please select a payment batch.');
                            return;
                        }

                        this.reportPath = this.reportPathConfig.invoicePaymentReceiptReportPath;
                        this.getReceipts();
                        return;

                    default:
                        this.toastHandler('warning', 'Please select a valid report option.');
                        return;
                }

                this.isLoading = true;

                axios.get(url)
                    .then(async (response) => {
                        const result = response.data?.result;
                        this.reportData = result;

                        const rows = this.usableRows(result);

                        this.showReceipt = false;
                        this.receiptList = [];

                        if (!rows.length) {
                            this.summaryData = null;
                            this.toastHandler('warning', 'No payment data found.');
                            return;
                        }

                        const headerData = await this.getReportHeaderData();
                        this.summaryData = this.toSummaryData(rows, headerData);
                    })
                    .catch((err) => {
                        console.error('Error loading report:', err);
                        this.toastHandler('error', 'Unable to get report data.');
                    })
                    .finally(() => {
                        this.isLoading = false;
                    });
            },

            usableRows(result) {
                return (Array.isArray(result) ? result : [result]).filter(
                    (d) => d && typeof d === 'object' && Object.keys(d).length > 0
                );
            },

            // Loads the selected payment, or every payment, into one report.
            async getReceipts() {
                const payments = this.paymentList.filter((payment) =>
                    payment.id !== ALL_PAYMENTS &&
                    (this.paymentId === ALL_PAYMENTS || payment.id === this.paymentId)
                );

                this.isLoading = true;
                this.summaryData = null;
                this.showReceipt = false;
                this.receiptList = [];
                this.reportData = [];

                try {
                    const skipped = [];
                    let lastError = null;

                    // One failed payment must not stop the others.
                    const loaded = await mapWithLimit(
                        payments,
                        MAX_PARALLEL_REQUESTS,
                        async (payment) => {
                            try {
                                const url = `/Ap/GetApPaymentReceipts?id=${encodeURIComponent(payment.id)}`;
                                const response = await axios.get(url);
                                const rows = this.usableRows(response.data?.result);

                                if (!rows.length) skipped.push(payment.displayText);
                                return rows;
                            } catch (err) {
                                console.error(`Receipt ${payment.displayText} failed:`, err);
                                lastError = err;
                                skipped.push(payment.displayText);
                                return [];
                            }
                        }
                    );

                    // If two payment ids return exactly the same batch rows,
                    // that receipt is printed once.
                    const seen = new Set();
                    const receipts = loaded
                        .flatMap((rows) => this.groupReceiptRows(rows))
                        .filter((group) => {
                            if (!read(group[0], 'batchNumber')) return true;

                            const key = JSON.stringify(group);
                            if (seen.has(key)) return false;

                            seen.add(key);
                            return true;
                        })
                        .map((group) => this.toReceiptData(group));

                    if (!receipts.length) {
                        if (lastError) throw lastError;

                        this.toastHandler('warning', 'No receipt data found.');
                        return;
                    }

                    const headerData = await this.getReportHeaderData('Supplier Payment Receipt');

                    this.reportData = loaded.flat();
                    this.receiptList = [this.toReceiptReport(receipts, headerData)];
                    this.showReceipt = true;

                    if (skipped.length) {
                        this.toastHandler(
                            'warning',
                            `${skipped.length} of ${payments.length} payments could not be loaded: ${skipped.join(', ')}`
                        );
                    }
                } catch (err) {
                    console.error('Error loading receipts:', err);
                    this.toastHandler('error', 'Unable to get report data.');
                } finally {
                    this.isLoading = false;
                }
            },

            // One payment (batch) can settle several invoices, so split the rows into
            // one receipt per batch + supplier + currency + payment date.
            groupReceiptRows(rows) {
                const groups = new Map();

                rows.forEach((row) => {
                    const key = [
                        read(row, 'batchNumber') || '',
                        read(row, 'supplierName', 'vendorName', 'customerName') || '',
                        read(row, 'currencyCode') || '',
                        read(row, 'paymentDate') || '',
                    ].join('|');

                    if (!groups.has(key)) {
                        groups.set(key, []);
                    }

                    groups.get(key).push(row);
                });

                return [...groups.values()];
            },

            // The values of one receipt (not yet HTML).
            toReceiptData(list) {
                const first = list[0];

                const currencyCode = read(first, 'currencyCode') || 'GH₵';

                const totalInvoiceAmount = list.reduce(
                    (total, r) => total + (Number(read(r, 'totalInvoiceAmount')) || 0),
                    0
                );

                const totalApplied = list.reduce(
                    (total, r) => total + (Number(read(r, 'amountToApply')) || 0),
                    0
                );

                const amountToPay = Number(read(first, 'amountToPay')) || totalApplied;
                const rate = Number(read(first, 'rate')) || 0;
                const payRate = Number(read(first, 'payRate')) || rate || 1;

                return {
                    supplierName: read(first, 'supplierName', 'vendorName', 'customerName'),
                    batchNumber: read(first, 'batchNumber'),
                    paymentDate: displayDate(read(first, 'paymentDate')),
                    modeOfPayment: read(first, 'modeOfPayment'),
                    chequeNo: read(first, 'chequeNo', 'chequeNumber') || '—',
                    bankName: read(first, 'bankName'),
                    bankBranch: read(first, 'bankBranch', 'branch'),
                    currencyName: read(first, 'currencyName'),
                    currencyCode,
                    payRate: payRate.toFixed(4),

                    invoices: list.map((r) => ({
                        invoiceNumber: read(r, 'invoiceNumber'),
                        invoiceDate: displayDate(read(r, 'invoiceDate')),
                        invoiceType: read(r, 'invoiceType'),
                        rate: (Number(read(r, 'rate')) || rate).toFixed(4),
                        invoiced: Number(read(r, 'totalInvoiceAmount')) || 0,
                        applied: Number(read(r, 'amountToApply')) || 0,
                    })),

                    totalInvoiceAmount,
                    totalApplied,
                    amountToPay,
                    debitGl: read(first, 'debitGl'),
                    creditGl: read(first, 'creditGl'),

                    // The API's amountInWords ends with the batch memo
                    // "... to be applied to the following invoice(s): " — not wanted on a receipt.
                    amountInWords:
                        this.cleanAmountInWords(read(first, 'amountInWords')) ||
                        this.amountInWords(amountToPay, currencyCode),
                };
            },

            // All table rows of one receipt. The table has 7 columns; blocks that
            // are not columns (details, words, signatures) use one full-width cell.
            buildReceiptRows(receipt, index, reportTitle) {
                const money = (value) => `${esc(receipt.currencyCode)} ${this.formatAmount(value)}`;

                const meta = (label, value) =>
                    `<div class="meta-item">` +
                    `<span class="meta-label">${label}</span>` +
                    `<span class="meta-value">${esc(value)}</span>` +
                    `</div>`;

                const signature = (role) =>
                    `<div class="sign-block">` +
                    `<div class="sign-line"></div>` +
                    `<div class="sign-role">${role}</div>` +
                    `<div class="sign-hint">Name / Signature / Date</div>` +
                    `</div>`;

                // Every receipt after the first starts on a new page.
                const startClass = index > 0 ? 'block-row receipt-start' : 'block-row';

                const invoiceRows = receipt.invoices.map((invoice, i) =>
                    `<tr class="invoice-row${i % 2 ? ' alt' : ''}">` +
                    `<td class="ctr">${i + 1}</td>` +
                    `<td class="strong">${esc(invoice.invoiceNumber)}</td>` +
                    `<td class="ctr">${esc(invoice.invoiceDate)}</td>` +
                    `<td class="ctr">${esc(invoice.invoiceType)}</td>` +
                    `<td class="num">${invoice.rate}</td>` +
                    `<td class="num">${money(invoice.invoiced)}</td>` +
                    `<td class="num strong">${money(invoice.applied)}</td>` +
                    `</tr>`
                ).join('');

                return `<tr class="${startClass}"><td colspan="7">` +
                    `<p class="report-title">${esc(reportTitle)}</p>` +
                    `<div class="receipt-meta">` +
                    meta('Paid To (Supplier)', receipt.supplierName) +
                    meta('Batch / Voucher No', receipt.batchNumber) +
                    meta('Payment Date', receipt.paymentDate) +
                    meta('Mode of Payment', receipt.modeOfPayment) +
                    meta('Cheque / Ref No', receipt.chequeNo) +
                    meta('Bank', receipt.bankName) +
                    meta('Bank Branch', receipt.bankBranch) +
                    meta('Currency / Rate', `${receipt.currencyName} (${receipt.currencyCode}) @ ${receipt.payRate}`) +
                    `</div></td></tr>` +

                    `<tr class="columns-row">` +
                    `<td class="ctr">#</td>` +
                    `<td>Invoice No</td>` +
                    `<td class="ctr">Invoice Date</td>` +
                    `<td class="ctr">Invoice Type</td>` +
                    `<td class="num">Rate</td>` +
                    `<td class="num">Invoice Amount</td>` +
                    `<td class="num">Amount Applied</td>` +
                    `</tr>` +

                    invoiceRows +

                    `<tr class="subtotal-row">` +
                    `<td colspan="5" class="num">Total</td>` +
                    `<td class="num">${money(receipt.totalInvoiceAmount)}</td>` +
                    `<td class="num">${money(receipt.totalApplied)}</td>` +
                    `</tr>` +
                    `<tr class="total-row">` +
                    `<td colspan="6" class="num">Net Payment Amount</td>` +
                    `<td class="num">${money(receipt.amountToPay)}</td>` +
                    `</tr>` +

                    `<tr class="block-row"><td colspan="7"><div class="receipt-amount">` +
                    `<div class="words"><span class="label">Amount in Words</span>` +
                    `<span class="value">${esc(receipt.amountInWords)}</span></div>` +
                    `<div class="paid"><span class="label">Total Amount Paid</span>` +
                    `<span class="value">${money(receipt.amountToPay)}</span></div>` +
                    `</div></td></tr>` +

                    `<tr class="block-row keep-next"><td colspan="7">` +
                    `<div class="gl-title">Accounting Distribution</div></td></tr>` +
                    `<tr class="columns-row">` +
                    `<td class="ctr">Entry</td>` +
                    `<td colspan="4">GL Account</td>` +
                    `<td class="num">Debit</td>` +
                    `<td class="num">Credit</td>` +
                    `</tr>` +
                    `<tr class="keep-next">` +
                    `<td class="ctr">Debit</td>` +
                    `<td colspan="4">${esc(receipt.debitGl)}</td>` +
                    `<td class="num">${money(receipt.amountToPay)}</td>` +
                    `<td class="num">&mdash;</td>` +
                    `</tr>` +
                    `<tr class="alt">` +
                    `<td class="ctr">Credit</td>` +
                    `<td colspan="4">${esc(receipt.creditGl)}</td>` +
                    `<td class="num">&mdash;</td>` +
                    `<td class="num">${money(receipt.amountToPay)}</td>` +
                    `</tr>` +

                    `<tr class="block-row"><td colspan="7"><div class="sign-grid">` +
                    signature('Prepared By') +
                    signature('Approved By') +
                    signature('Received By (Supplier)') +
                    `</div></td></tr>`;
            },

            // Puts every receipt into the single object the viewer receives.
            // PageNumber and PageBreakCount are left out on purpose: the viewer
            // fills them in. Setting them here would print "Page 1 of 1".
            toReceiptReport(receipts, headerData) {
                const reportTitle = headerData.reportTitle || 'Supplier Payment Receipt';
                const only = receipts.length === 1 ? receipts[0] : null;

                return {
                    // stable key for v-for
                    id: 'payment-receipts',

                    // header / footer (repeat on every page)
                    companyLogo: toLogoDataUri(headerData.companyLogo),
                    companyName: esc(headerData.companyName),
                    primaryPhoneNo: esc(headerData.primaryPhoneNo),
                    address: esc(headerData.address),
                    email: esc(headerData.email),
                    reportTitle: esc(reportTitle),
                    CurrentDate: displayDate(new Date()),

                    // Not used by the template; kept in case the page shows them.
                    receiptNo: only ? only.batchNumber || '—' : 'All Payments',
                    batchNumber: only ? only.batchNumber : 'All Payments',
                    supplierName: only ? only.supplierName : '',

                    // body
                    RowCount: receipts.length,
                    RowsHtml: receipts
                        .map((receipt, index) => this.buildReceiptRows(receipt, index, reportTitle))
                        .join(''),
                };
            },

            toSummaryData(rows, headerData = {}) {
                // currency identity: prefer the name (consistent even when the
                // code is null), fall back to the code, then GH₵.
                const currencyOf = (r) => {
                    const code = r.currencyCode || '';
                    const name = r.currencyName || '';
                    return {
                        key: name || code || 'GH₵',
                        code: code || 'GH₵',
                        label: (name && code) ? `${name} (${code})` : (name || code || 'GH₵'),
                    };
                };

                // AP party: supplier first, falling back to vendor/customer so
                // a payload that still uses the AR names still groups.
                const partyOf = (r) => r.supplierName || r.vendorName || r.customerName || '(No Supplier)';

                // group: supplier -> currency key -> { rows, code, label }
                const groups = new Map();
                const currencyTotals = new Map(); // currency key -> { total, code, label }

                rows.forEach((r) => {
                    const supplier = partyOf(r);
                    const cur = currencyOf(r);

                    if (!groups.has(supplier)) groups.set(supplier, new Map());
                    const byCurrency = groups.get(supplier);
                    if (!byCurrency.has(cur.key)) byCurrency.set(cur.key, { rows: [], code: cur.code, label: cur.label });
                    byCurrency.get(cur.key).rows.push(r);

                    if (!currencyTotals.has(cur.key)) currencyTotals.set(cur.key, { total: 0, code: cur.code, label: cur.label });
                    currencyTotals.get(cur.key).total += Number(r.amountToPay) || 0;
                });

                const rowHtml = (r, code) => {
                    const bank = [r.bankName, r.bankBranch].filter(Boolean).join(' — ');
                    return `<tr><td>${r.invoiceNumber || ''}</td>` +
                        `<td class="ctr">${isoDate(r.invoiceDate) || ''}</td><td class="ctr">${isoDate(r.paymentDate) || ''}</td>` +
                        `<td>${r.modeOfPayment || ''}</td><td>${r.chequeNumber || r.chequeNo || ''}</td>` +
                        `<td>${bank}</td>` +
                        `<td class="num">${code}${this.formatAmount(r.amountToPay)}</td>` +
                        `<td class="ctr">${r.daysToPayment ?? ''}</td></tr>`;
                };

                let rowsHtml = '';
                const suppliers = [...groups.keys()].sort((a, b) => a.localeCompare(b));

                for (const supplier of suppliers) {
                    const byCurrency = groups.get(supplier);
                    const keys = [...byCurrency.keys()].sort((a, b) => byCurrency.get(a).label.localeCompare(byCurrency.get(b).label));

                    for (const key of keys) {
                        const group = byCurrency.get(key);
                        const subtotal = group.rows.reduce((s, r) => s + (Number(r.amountToPay) || 0), 0);

                        rowsHtml += `<tr class="group-header"><td colspan="9">${supplier} — ${group.label}</td></tr>`;
                        rowsHtml += group.rows.map((r) => rowHtml(r, group.code)).join('');
                        rowsHtml += `<tr class="subtotal-row"><td colspan="7">Subtotal — ${supplier} (${group.code})</td>` +
                            `<td class="num">${group.code}${this.formatAmount(subtotal)}</td></tr>`;
                    }
                }

                // grand total(s): one per currency (a single row when the
                // report has only one currency).
                const totalKeys = [...currencyTotals.keys()].sort((a, b) => currencyTotals.get(a).label.localeCompare(currencyTotals.get(b).label));
                for (const key of totalKeys) {
                    const t = currencyTotals.get(key);
                    rowsHtml += `<tr class="total-row"><td colspan="7">Grand Total (${t.code})</td>` +
                        `<td class="num">${t.code}${this.formatAmount(t.total)}</td></tr>`;
                }

                this.summaryTitle = headerData.reportTitle || 'AP Payments';
                const firstCurrency = rows.length ? currencyOf(rows[0]) : { code: 'GH₵' };

                return {
                    // header (repeats on every page via the template <header>/<footer>)
                    companyLogo: toLogoDataUri(headerData.companyLogo),
                    companyName: headerData.companyName || '',
                    primaryPhoneNo: headerData.primaryPhoneNo || '',
                    address: headerData.address || '',
                    email: headerData.email || '',
                    reportTitle: this.summaryTitle,
                    // body
                    CurrentDate: isoDate(new Date()),
                    RowsHtml: rowsHtml,
                    RowCount: rows.length,
                    TotalAmount: this.formatAmount(this.sum(rows, 'amountToPay')),
                    CurrencyCode: firstCurrency.code,
                };
            },

            // Strips the API's batch memo ("… to be applied to the following invoice(s):")
            // so the receipt shows just the amount in words.
            cleanAmountInWords(value) {
                let text = String(value || '').replace(/\s+/g, ' ').trim();

                if (!text) return '';

                text = text
                    .replace(/[,;:\-\s]*to be applied to the following invoices?\(?s?\)?\s*[:.]?\s*$/i, '')
                    .replace(/[\s:,;\-]+$/, '')
                    .trim();

                if (!text) return '';

                if (!/\bonly$/i.test(text)) {
                    text += ' Only';
                }

                return text;
            },

            // amount-in-words fallback (used only if the API doesn't send it)
            numberToWords(n) {
                const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
                const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
                const two = (x) => x < 20 ? ones[x] : tens[Math.floor(x / 10)] + (x % 10 ? ' ' + ones[x % 10] : '');
                const three = (x) => {
                    const h = Math.floor(x / 100), r = x % 100;
                    return (h ? ones[h] + ' Hundred' + (r ? ' ' : '') : '') + (r ? two(r) : '');
                };

                n = Math.floor(Math.abs(Number(n) || 0));
                if (n === 0) return 'Zero';

                const parts = [];
                if (Math.floor(n / 1e9)) parts.push(three(Math.floor(n / 1e9)) + ' Billion');
                if (Math.floor(n / 1e6) % 1000) parts.push(three(Math.floor(n / 1e6) % 1000) + ' Million');
                if (Math.floor(n / 1e3) % 1000) parts.push(three(Math.floor(n / 1e3) % 1000) + ' Thousand');
                if (n % 1000) parts.push(three(n % 1000));

                return parts.join(' ').trim();
            },

            amountInWords(amount, currencyCode) {
                const names = {
                    'GH₵': ['Ghana Cedi', 'Pesewa'],
                    'GHS': ['Ghana Cedi', 'Pesewa'],
                    '$': ['Dollar', 'Cent'],
                    '£': ['Pound', 'Pence'],
                    '€': ['Euro', 'Cent'],
                };

                const value = Math.abs(Number(amount) || 0);
                const whole = Math.floor(value);
                const cents = Math.round((value - whole) * 100);
                const [major, minor] = names[currencyCode] || ['', ''];

                let text = this.numberToWords(whole);

                if (major) {
                    text += ' ' + major + (whole === 1 ? '' : 's');
                }

                if (cents > 0) {
                    text += ' and ' + this.numberToWords(cents);

                    if (minor) {
                        text += ' ' + minor + (cents === 1 ? '' : 's');
                    }
                }

                return text + ' Only';
            },

            toastHandler(type, message = 'An unexpected error occurred.') {
                if (typeof Swal === 'undefined') {
                    console.log(message);
                    return;
                }

                Swal.fire({
                    toast: true,
                    position: 'top-end',
                    icon: type === 'error' ? 'error' : type === 'warning' ? 'warning' : 'success',
                    title: message,
                    showConfirmButton: false,
                    timer: 4000,
                    timerProgressBar: true,
                });
            },
        },

        mounted() {
            this.reportApiBaseUrl = typeof reportApiBaseUrl !== 'undefined' ? reportApiBaseUrl : '';

            this.getSuppliers();
            this.getPayments();
        },
    });

    // Register the PdfViewer plugin component.
    // PdfViewer.js must be loaded BEFORE this file (see the view).
    if (typeof PdfViewer !== 'undefined') {
        app.component('PdfViewer', PdfViewer);
    } else {
        console.warn('PdfViewer.js not loaded — the PDF viewer will be unavailable.');
    }

    app.use(WSelectPlugin);
    app.mount('#app');
})();
