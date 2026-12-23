/*
 * Printing for the AR payment management page.
 *
 * Load this file AFTER PdfViewer.js and BEFORE payments.js, then add it to
 * the page's app:
 *     Vue.createApp({ mixins: [ArPaymentPrint], ... })
 *
 * The receipts use the same template and layout as the AR payment receipt
 * report. The page must provide: isLoading, paymentList, customers,
 * toastHandler() and the "payments" grid ref.
 */
window.ArPaymentPrint = (() => {
    'use strict';

    const REPORT_PATH = '/ReportTemplates/Ar/ar-payment-receipt.html';
    const REPORT_TITLE = 'Payment Receipt';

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
        `<span>TopazAccounting Pro(AR)</span></div>` +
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

    // Loads the receipts and returns the viewer data (null when there are none).
    // Payments that could not be loaded are listed in "skipped".
    const loadReport = async (payments) => {
        const skipped = [];
        let error = null;

        // One failed payment must not stop the others.
        const loaded = await mapWithLimit(payments, MAX_PARALLEL_REQUESTS, async (payment) => {
            try {
                const url = `/Ar/GetPaymentReceipts?id=${encodeURIComponent(payment.id)}`;
                const response = await axios.get(url);
                const rows = usableRows(response.data?.result);

                if (!rows.length) skipped.push(payment.batchNumber || payment.id);
                return rows;
            } catch (err) {
                console.error(`Receipt ${payment.batchNumber} failed:`, err);
                error = err;
                skipped.push(payment.batchNumber || payment.id);
                return [];
            }
        });

        // One receipt per returned row. If two payment ids return exactly the
        // same rows, those receipts are printed once.
        const seen = new Set();
        const receipts = loaded.flatMap((rows, index) => {
            const key = JSON.stringify(rows);

            if (rows.length && read(rows[0], 'receiptNo', 'receiptNumber', 'batchNumber')) {
                if (seen.has(key)) return [];
                seen.add(key);
            }

            return rows.map((row) => toReceiptData(row, payments[index]));
        });

        return {
            data: receipts.length ? toReceiptReport(receipts) : null,
            skipped,
            error,
        };
    };

    const sameText = (a, b) =>
        String(a ?? '').trim().toLowerCase() === String(b ?? '').trim().toLowerCase();

    const sameAmount = (a, b) => Math.round(Number(a) * 100) === Math.round(Number(b) * 100);

    const viewer = typeof PdfViewer !== 'undefined' ? PdfViewer : null;

    // ---------- the Vue mixin ----------
    // Names start with "print" because the page already has its own reportPath.
    return {
        components: viewer ? { PdfViewer: viewer } : {},

        data() {
            return {
                showPrintViewer: false,
                isPrinting: false,
                printPath: REPORT_PATH,
                printData: {},
                printTitle: REPORT_TITLE,
                printColor: '#ff2056',

                // Ids that were in the list before the last refresh. Used to
                // recognise the payment that was just created.
                previousPaymentIds: [],
            };
        },

        watch: {
            paymentList: {
                flush: 'sync',
                handler(newList, oldList) {
                    this.previousPaymentIds = (oldList || []).map((payment) => String(payment.id));
                },
            },
        },

        methods: {
            // Print button above the list: one or more selected payments.
            async printSelectedPayments() {
                const grid = this.$refs.payments;
                const selected = grid && typeof grid.selectedRows === 'function'
                    ? grid.selectedRows().filter((payment) => payment.id)
                    : [];

                if (!selected.length) {
                    this.toastHandler('warning', 'Select one or more payments to print.');
                    return;
                }

                await this.printPayments(selected);
            },

            // Opens the receipts in the viewer. Never throws, so a printing
            // problem is not reported as a failed save.
            async printPayments(payments) {
                if (this.isPrinting) return;

                if (!viewer) {
                    this.toastHandler('error', 'PdfViewer.js is not loaded on this page.');
                    return;
                }

                this.isPrinting = true;
                this.isLoading = true;
                this.closePrintViewer();

                try {
                    const { data, skipped, error } = await loadReport(
                        payments.map((payment) => this.withCustomerName(payment))
                    );

                    if (!data) {
                        this.toastHandler(
                            'error',
                            error
                                ? error.response?.data?.message || 'Unable to load the receipt for printing.'
                                : 'No receipt data found for the selected payment(s).'
                        );
                        return;
                    }

                    this.printData = data;
                    this.showPrintViewer = true;

                    if (skipped.length) {
                        this.toastHandler(
                            'warning',
                            `${skipped.length} of ${payments.length} payments could not be loaded: ${skipped.join(', ')}`
                        );
                    }
                } catch (error) {
                    console.error('Receipt printing failed:', error);
                    this.toastHandler('error', 'Unable to load the receipt for printing.');
                } finally {
                    this.isPrinting = false;
                    this.isLoading = false;
                }
            },

            // Used when the receipt itself comes back without a customer name.
            withCustomerName(payment) {
                const customer = this.customers.find((item) => sameText(item.id, payment.customerId));

                return { ...payment, customerName: payment.customerName || customer?.name || '' };
            },

            closePrintViewer() {
                this.showPrintViewer = false;
                this.printData = {};
            },

            // Call after a successful save, once the list has been refreshed.
            async offerToPrint(savedPayment, title = 'Payment saved') {
                // The save is finished, so do not keep the page busy behind the question.
                this.isLoading = false;

                const payment = savedPayment.id
                    ? savedPayment
                    : this.findCreatedPayment(savedPayment);

                if (!payment) {
                    this.toastHandler('warning', 'To print the receipt, select the new payment in the list and click Print.');
                    return;
                }

                // A new payment is sent with batch number "0" until the server sets it.
                const batchNumber = sameText(payment.batchNumber, '0') ? '' : payment.batchNumber;

                const result = await Swal.fire({
                    icon: 'success',
                    title,
                    text: batchNumber
                        ? `Do you want to print the receipt for batch ${batchNumber} now?`
                        : 'Do you want to print the receipt now?',
                    showCancelButton: true,
                    confirmButtonText: 'Print',
                    cancelButtonText: 'Not now',
                    confirmButtonColor: '#2563eb',
                    cancelButtonColor: '#64748b',
                    reverseButtons: true,
                });

                if (result.isConfirmed) await this.printPayments([payment]);
            },

            // The server creates the id, so find the new payment in the refreshed
            // list. Returns null unless exactly one payment matches.
            findCreatedPayment(saved) {
                const known = new Set(this.previousPaymentIds);
                const added = this.paymentList.filter((payment) =>
                    !known.has(String(payment.id)) &&
                    sameText(payment.customerId, saved.customerId)
                );
                const matches = added.filter((payment) =>
                    sameAmount(payment.amountToPay, saved.amountToPay)
                );

                if (matches.length === 1) return matches[0];

                // The amount may be stored differently: accept a single new payment.
                return !matches.length && added.length === 1 ? added[0] : null;
            },
        },
    };
})();
