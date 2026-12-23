(() => {
    'use strict';

    const ALL_PAYMENTS = 'all';

    // How many receipt requests run at the same time.
    const MAX_PARALLEL_REQUESTS = 5;

    const pad = (value) => String(value).padStart(2, '0');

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

    // ---------- amount in words ----------
    const CEDI = ['Ghana Cedi', 'Ghana Cedis', 'Pesewa', 'Pesewas'];
    const DOLLAR = ['US Dollar', 'US Dollars', 'Cent', 'Cents'];
    const EURO = ['Euro', 'Euros', 'Cent', 'Cents'];
    const POUND = ['Pound', 'Pounds', 'Penny', 'Pence'];
    const CURRENCY_WORDS = {
        GHS: CEDI, 'GH₵': CEDI, 'GH¢': CEDI,
        USD: DOLLAR, $: DOLLAR,
        EUR: EURO, '€': EURO,
        GBP: POUND, '£': POUND,
    };

    const numberToWords = (number) => {
        const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
        const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

        const belowThousand = (n) => {
            const words = [];

            if (n >= 100) words.push(`${ones[Math.floor(n / 100)]} Hundred`);

            const rest = n % 100;
            if (rest >= 20) words.push(tens[Math.floor(rest / 10)], ones[rest % 10]);
            else words.push(ones[rest]);

            return words.filter(Boolean).join(' ');
        };

        const parts = [[1e9, ' Billion'], [1e6, ' Million'], [1e3, ' Thousand'], [1, '']]
            .map(([size, name]) => {
                const part = Math.floor(number / size) % 1000;
                return part ? belowThousand(part) + name : '';
            })
            .filter(Boolean);

        return parts.join(' ') || 'Zero';
    };

    const amountInWords = (amount, currencyCode, currencyName) => {
        const total = Math.round(Math.abs(amount) * 100);
        const whole = Math.floor(total / 100);
        const minor = total % 100;
        const names = CURRENCY_WORDS[currencyCode.toUpperCase()];
        let words = numberToWords(whole);

        if (names) {
            words += ` ${names[whole === 1 ? 0 : 1]}`;
            if (minor) words += ` and ${numberToWords(minor)} ${names[minor === 1 ? 2 : 3]}`;
        } else {
            words += ` ${currencyName || currencyCode}`;
            if (minor) words += ` and ${pad(minor)}/100`;
        }

        return `${words.trim()} Only`;
    };

    const formatAmount = (value) => (Number(value) || 0).toLocaleString('en-GH', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });

    const usableRows = (result) => (Array.isArray(result) ? result : [result]).filter(
        (row) => row && typeof row === 'object' && Object.keys(row).length > 0
    );

    // ---------- receipts ----------
    // The values of one receipt. payment is the entry from the payment list;
    // it is only used when the receipt itself has no number or customer.
    const toReceiptData = (row, payment = {}) => {
        const amount = Number(
            String(read(row, 'paidAmount', 'amount') || 0).replace(/,/g, '')
        ) || 0;
        const currencyCode = read(row, 'currencyCode') || 'GH₵';

        return {
            receiptNo:
                read(row, 'receiptNo', 'receiptNumber', 'batchNumber') ||
                read(payment, 'batchNumber') || '—',
            receiptDate: isoDate(read(row, 'paymentDate', 'currentDate', 'date')),
            customerName: read(row, 'customerName') || read(payment, 'customerName'),
            invoiceNo: read(row, 'invoiceNo', 'invoiceNumber') || '—',
            amountInWords:
                read(row, 'amountInWords') ||
                amountInWords(amount, currencyCode, read(row, 'currencyName')),
            modeOfPayment: read(row, 'modeOfPayment') || '—',
            chequeNo: read(row, 'chequeNo', 'chequeNumber') || '—',
            bankName: read(row, 'bankName') || '—',
            bankBranch: read(row, 'bankBranch', 'branch') || '—',
            currencyCode,
            paidAmount: formatAmount(amount),
        };
    };

    const receiptField = (label, value, extraClass = '') =>
        `<div class="field ${extraClass}"><span class="field-label">${label}</span>` +
        `<span class="field-value">${esc(value)}</span></div>`;

    // One half of the page: the customer copy or the office copy.
    const buildReceiptCopy = (receipt, copyLabel) =>
        `<div class="receipt-copy">` +
        `<div class="receipt-header">` +
        `<div class="topline"><span class="brand">TopazAccounting Pro · Accounts Receivable</span>` +
        `<span class="copy-label">${copyLabel}</span></div>` +
        `<div class="title-row"><div class="receipt-title">Payment Receipt</div>` +
        `<div class="receipt-meta">` +
        `<div class="meta-item"><span class="meta-label">Receipt No.</span>` +
        `<span class="meta-value">${esc(receipt.receiptNo)}</span></div>` +
        `<div class="meta-item"><span class="meta-label">Date</span>` +
        `<span class="meta-value">${esc(receipt.receiptDate)}</span></div>` +
        `</div></div></div>` +

        `<div class="fields-grid">` +
        receiptField('Received from', receipt.customerName) +
        receiptField('Invoice No.', receipt.invoiceNo) +
        receiptField('Amount in words', receipt.amountInWords, 'amount-words') +
        receiptField('Payment for', 'Invoice payment', 'amount-words') +
        `</div>` +

        `<div><div class="payment-title">Payment details</div><div class="payment-grid">` +
        receiptField('Mode of payment', receipt.modeOfPayment) +
        receiptField('Cheque No.', receipt.chequeNo) +
        receiptField('Bank', receipt.bankName) +
        receiptField('Branch', receipt.bankBranch) +
        `</div></div>` +

        `<div class="amount-strip"><span class="amount-caption">Amount paid</span>` +
        `<span class="amount-value">${esc(receipt.currencyCode)}${esc(receipt.paidAmount)}</span></div>` +

        `<div class="signature-row"><div class="signature">Received by</div>` +
        `<div class="signature">Customer signature</div></div>` +

        `<div class="receipt-footer"><span>Thank you for your payment.</span>` +
        `<span>TopazAccounting Pro (AR)</span></div>` +
        `</div>`;

    // One table row = one printed page with both copies. The row fills most of
    // the page, so two receipts never share one.
    const buildReceiptRow = (receipt) =>
        `<tr><td><div class="receipt-page">` +
        buildReceiptCopy(receipt, 'Customer Copy') +
        `<div class="cut-line"><span>✂ Cut here</span></div>` +
        buildReceiptCopy(receipt, 'Office Copy') +
        `</div></td></tr>`;

    // What the viewer prints: every receipt in one document.
    const toReceiptReport = (receipts) => {
        const only = receipts.length === 1 ? receipts[0] : null;

        return {
            id: 'payment-receipts',
            RowCount: receipts.length,
            RowsHtml: receipts.map(buildReceiptRow).join(''),

            // Not used by the template; kept in case the page shows them.
            receiptNo: only ? only.receiptNo : 'All Payments',
            customerName: only ? only.customerName : '',
            CurrentDate: only ? only.receiptDate : isoDate(new Date()),
        };
    };

    const app = Vue.createApp({
        data() {
            return {
                emptyGuid: '00000000-0000-0000-0000-000000000000',
                isLoading: false,
                payload: {},

                reportType: 'Invoice',
                subReportType: 'customer-report',

                reportApiBaseUrl: '',

                startDate: isoDate(new Date()),
                endDate: isoDate(new Date()),

                // The first entry is "All Payments", then the real payments.
                paymentList: [],
                customerList: [],

                batchNumber: '',
                customerId: '',
                paymentId: '',

                reportPath: '',
                reportHeader: [],
                reportPathConfig: {
                    invoicePaymentReceiptReportPath: '/ReportTemplates/Ar/ar-payment-receipt.html',
                    invoicePaymentSummaryReportPath: '/ReportTemplates/Ar/ar-payment-summary.html',
                    invoicePaymentCustomerReport: '/ReportTemplates/Ar/ar-payment-summary.html',
                    invoicePaymentByDateReportPath: '/ReportTemplates/Ar/ar-payment-summary.html',
                },

                viewerColor: '#0645e7',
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
            // report header
            async getReportHeader() {
                let title = 'AR Payments';

                if (this.subReportType === 'date-report') {
                    title = `AR Payments from ${this.startDate} to ${this.endDate}`;
                }

                const url = `/Ap/GetReportHeader?title=${encodeURIComponent(title)}`;
                const response = await axios.get(url);

                this.reportHeader = response.data?.result || [];
                return this.reportHeader;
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
                return formatAmount(value);
            },

            getPayments() {
                axios.get('/Ar/GetPayments/')
                    .then((response) => {
                        const payments = this.unwrapList(response)
                            .filter((payment) => payment.isCanceled === false)
                            .map((payment) => ({
                                ...payment,
                                paymentId: payment.id,
                                displayText: `${payment.batchNumber}-${payment.customerName ?? ''}`,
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

            getCustomers() {
                axios.get('/SharedResource/GetCustomers')
                    .then((response) => {
                        this.customerList = this.unwrapList(response);

                        if (this.customerList.length > 0) {
                            this.customerId = this.customerList[0].id;
                        }
                    })
                    .catch((err) => {
                        console.error('Error loading customers:', err);
                        this.toastHandler('error', 'Unable to get customers.');
                    });
            },

            getReportData() {
                if (this.isLoading) return;

                if (this.reportType !== 'Invoice') {
                    this.toastHandler('warning', 'Please select a valid report type.');
                    return;
                }

                let url = '/Ar/GetPaymentsReport';

                this.reportPath = this.reportPathConfig.invoicePaymentSummaryReportPath;

                switch (this.subReportType) {
                    case 'summary-report':
                        this.reportPath = this.reportPathConfig.invoicePaymentSummaryReportPath;
                        url = '/Ar/GetPaymentsReport';
                        break;

                    case 'customer-report':
                        if (!this.customerId) {
                            this.toastHandler('warning', 'Please select a customer.');
                            return;
                        }

                        this.reportPath = this.reportPathConfig.invoicePaymentCustomerReport;
                        url = `/Ar/GetArPaymentsByCustomer?CustomerId=${encodeURIComponent(this.customerId)}`;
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
                        url = `/Ar/GetPaymentsByDate?StartDate=${encodeURIComponent(this.startDate)}&EndDate=${encodeURIComponent(this.endDate)}`;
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
                        const result = response.data.result;

                        this.reportData = result;
                        this.showReceipt = false;
                        this.receiptList = [];

                        let headerData = {};
                        try {
                            const header = await this.getReportHeader();
                            headerData = Array.isArray(header) && header.length ? header[0] : {};
                        } catch (e) {
                            console.warn('Report header not loaded:', e);
                        }

                        this.summaryData = this.toSummaryData(
                            Array.isArray(result) ? result : [],
                            headerData
                        );
                    })
                    .catch((err) => {
                        console.error('Error loading report:', err);
                        this.toastHandler('error', 'Unable to get report data.');
                    })
                    .finally(() => {
                        this.isLoading = false;
                    });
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
                                const url = `/Ar/GetPaymentReceipts?id=${encodeURIComponent(payment.id)}`;
                                const response = await axios.get(url);
                                const rows = usableRows(response.data?.result);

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

                    // One receipt per returned row. If two payment ids return exactly
                    // the same rows, those receipts are printed once.
                    const seen = new Set();
                    const receipts = loaded.flatMap((rows, index) => {
                        const key = JSON.stringify(rows);

                        if (rows.length && read(rows[0], 'receiptNo', 'receiptNumber', 'batchNumber')) {
                            if (seen.has(key)) return [];
                            seen.add(key);
                        }

                        return rows.map((row) => toReceiptData(row, payments[index]));
                    });

                    if (!receipts.length) {
                        if (lastError) throw lastError;

                        this.toastHandler('warning', 'No receipt data found for this payment.');
                        return;
                    }

                    this.reportData = loaded.flat();
                    this.receiptList = [toReceiptReport(receipts)];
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

                // group: customer -> currency key -> { rows, code, label }
                const groups = new Map();
                const currencyTotals = new Map(); // currency key -> { total, code, label }

                rows.forEach((r) => {
                    const customer = r.customerName || '(No Customer)';
                    const cur = currencyOf(r);

                    if (!groups.has(customer)) groups.set(customer, new Map());
                    const byCurrency = groups.get(customer);
                    if (!byCurrency.has(cur.key)) byCurrency.set(cur.key, { rows: [], code: cur.code, label: cur.label });
                    byCurrency.get(cur.key).rows.push(r);

                    if (!currencyTotals.has(cur.key)) currencyTotals.set(cur.key, { total: 0, code: cur.code, label: cur.label });
                    currencyTotals.get(cur.key).total += Number(r.amountToPay) || 0;
                });

                const rowHtml = (r, code) => {
                    const bank = [r.bankName, r.bankBranch].filter(Boolean).join(' — ');
                    return `<tr><td>${r.invoiceNumber || ''}</td>` +
                        `<td class="ctr">${r.invoiceDate || ''}</td><td class="ctr">${r.paymentDate || ''}</td>` +
                        `<td>${r.modeOfPayment || ''}</td><td>${r.chequeNumber || ''}</td>` +
                        `<td>${bank}</td>` +
                        `<td class="num">${code}${this.formatAmount(r.amountToPay)}</td>` +
                        `<td class="ctr">${r.daysToPayment ?? ''}</td></tr>`;
                };

                let rowsHtml = '';
                const customers = [...groups.keys()].sort((a, b) => a.localeCompare(b));

                for (const customer of customers) {
                    const byCurrency = groups.get(customer);
                    const keys = [...byCurrency.keys()].sort((a, b) => byCurrency.get(a).label.localeCompare(byCurrency.get(b).label));

                    for (const key of keys) {
                        const group = byCurrency.get(key);
                        const subtotal = group.rows.reduce((s, r) => s + (Number(r.amountToPay) || 0), 0);

                        rowsHtml += `<tr class="group-header"><td colspan="9">${customer} — ${group.label}</td></tr>`;
                        rowsHtml += group.rows.map((r) => rowHtml(r, group.code)).join('');
                        rowsHtml += `<tr class="subtotal-row"><td colspan="7">Subtotal — ${customer} (${group.code})</td>` +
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

                this.summaryTitle = headerData.reportTitle || 'AR Payments';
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

            this.getCustomers();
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
