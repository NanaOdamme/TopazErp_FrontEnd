/*
 * Printing for the AP payment management page.
 *
 * Load this file AFTER PdfViewer.js and BEFORE paymentPage.js, then add it to
 * the page's app:
 *     Vue.createApp({ mixins: [ApPaymentPrint], ... })
 *
 * The receipts use the same template and layout as the AP payment receipt
 * report. The page must provide: isLoading, paymentList, toastHandler()
 * and the "payments" grid ref.
 */
window.ApPaymentPrint = (() => {
    'use strict';

    const REPORT_PATH = '/ReportTemplates/Ap/ap-payment-receipt.html';
    const REPORT_TITLE = 'Supplier Payment Receipt';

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

    // Turns the API rows into receipts and the receipts into the viewer data.
    const receiptBuilder = {
        formatAmount(value) {
            return (Number(value) || 0).toLocaleString('en-GH', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
            });
        },

        usableRows(result) {
            return (Array.isArray(result) ? result : [result]).filter(
                (d) => d && typeof d === 'object' && Object.keys(d).length > 0
            );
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
    };

    // The receipts still print without the company details if this fails.
    const getReportHeader = async () => {
        try {
            const url = `/Ap/GetReportHeader?title=${encodeURIComponent(REPORT_TITLE)}`;
            const response = await axios.get(url);

            return response.data?.result?.[0] || {};
        } catch (error) {
            console.warn('Report header not loaded:', error);
            return {};
        }
    };

    // Loads the receipts and returns the viewer data (null when there are none).
    // Payments that could not be loaded are listed in "skipped".
    const loadReport = async (payments) => {
        const skipped = [];
        let error = null;

        const loaded = await mapWithLimit(payments, MAX_PARALLEL_REQUESTS, async (payment) => {
            try {
                const url = `/Ap/GetApPaymentReceipts?id=${encodeURIComponent(payment.id)}`;
                const response = await axios.get(url);
                const rows = receiptBuilder.usableRows(response.data?.result);

                if (!rows.length) skipped.push(payment.batchNumber || payment.id);
                return rows;
            } catch (err) {
                console.error(`Receipt ${payment.batchNumber} failed:`, err);
                error = err;
                skipped.push(payment.batchNumber || payment.id);
                return [];
            }
        });

        // If two payment ids return exactly the same batch rows, that receipt
        // is printed once.
        const seen = new Set();
        const receipts = loaded
            .flatMap((rows) => receiptBuilder.groupReceiptRows(rows))
            .filter((group) => {
                if (!read(group[0], 'batchNumber')) return true;

                const key = JSON.stringify(group);
                if (seen.has(key)) return false;

                seen.add(key);
                return true;
            })
            .map((group) => receiptBuilder.toReceiptData(group));

        return {
            data: receipts.length
                ? receiptBuilder.toReceiptReport(receipts, await getReportHeader())
                : null,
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
                    const { data, skipped, error } = await loadReport(payments);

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

            closePrintViewer() {
                this.showPrintViewer = false;
                this.printData = {};
            },

            // Call after a successful save, once the list has been refreshed.
            async offerToPrint(savedPayment) {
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
                    title: 'Payment saved',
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
                    sameText(payment.supplierId, saved.supplierId)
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
