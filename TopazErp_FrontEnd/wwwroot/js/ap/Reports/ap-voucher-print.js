/*
 * Printing for the AP payment voucher page.
 *
 * Load this file AFTER PdfViewer.js and BEFORE vouchers.js, then add it to
 * the page's app:
 *     Vue.createApp({ mixins: [ApVoucherPrint], ... })
 *
 * The vouchers use the same template and layout as the voucher details report.
 * The page must provide: isLoading, isShimmerLoading, voucherList,
 * toastHandler() and the "vouchers" grid ref.
 */
window.ApVoucherPrint = (() => {
    'use strict';

    const REPORT_PATH = '/ReportTemplates/Ap/ap-voucher-details.html';

    // How many voucher detail requests run at the same time.
    const MAX_PARALLEL_REQUESTS = 5;

    const pad = (value) => String(value).padStart(2, '0');

    const MONTHS = {
        jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06',
        jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12',
    };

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

            // Handle dd-MMM-yyyy (e.g. "12-Nov-2026").
            const dMonY = /^(\d{1,2})[/-]([A-Za-z]{3})[/-](\d{4})$/.exec(raw);

            if (dMonY) {
                const month = MONTHS[dMonY[2].toLowerCase()];
                if (month) return `${dMonY[3]}-${month}-${pad(dMonY[1])}`;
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
        }

        const d = date instanceof Date ? date : new Date(date);

        if (Number.isNaN(d.getTime())) return '';

        const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);

        return local.toISOString().slice(0, 10);
    };

    // Amounts: 2 decimals, thousands separators, negatives in brackets.
    const formatAmount = (value) => {
        if (value === null || value === undefined || value === '') return '';

        const num = Number(value);
        if (!Number.isFinite(num)) return value;

        const rounded = Math.round(num * 100) / 100;
        const text = Math.abs(rounded).toLocaleString('en-US', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
        });

        return rounded < 0 ? `(${text})` : text;
    };

    // Rates: 4 decimal places. Zero / blank stays blank so the template
    // doesn't print rows of 0.0000 for taxes that don't apply.
    const formatRate = (value) => {
        if (value === null || value === undefined || value === '') return '';

        const num = Number(value);
        if (!Number.isFinite(num)) return value;
        if (num === 0) return '';

        return num.toLocaleString('en-US', {
            minimumFractionDigits: 4,
            maximumFractionDigits: 4,
        });
    };

    const AMOUNT_FIELDS = [
        'invoiceAmount',
        'balance',
        'paymentAmount',
        'total',
        'withHeld',
        'vatWithHeld',
        'vatAmount',
        'totalTaxAmount',
        'netAmount',
    ];

    const RATE_FIELDS = [
        'buyRate',
        'sellRate',
        'payCurrencyBuyRate',
        'payCurrencySellRate',
        'getflRate',
        'nhilRate',
        'vatRate',
        'covidRate',
        'cstRate',
        'withHoldingRate',
    ];

    // Blank row so every placeholder in the template has a value.
    const blankRow = {
        currencyCode: '',
        currencyName: '',
        voucherNumber: '',
        supplierName: '',
        accountNumber: '',
        invoiceNumber: '',
        voucherEntryDate: '',
        paymentDate: '',
        bankName: '',
        modeOfPayment: '',
        chequeNumber: '',
        description: '',
        isPosted: '',
        rowClass: '',
        ...Object.fromEntries(AMOUNT_FIELDS.map((f) => [f, ''])),
        ...Object.fromEntries(RATE_FIELDS.map((f) => [f, ''])),
    };

    const formatRow = (row) => {
        const out = {
            ...blankRow,
            ...row,
            // AP payloads may carry supplier* or vendor* / customer* names.
            supplierName: row.supplierName ?? row.vendorName ?? row.customerName ?? '',
            accountNumber: row.accountNumber ?? row.supplierAccountNumber ?? '',
            voucherNumber: row.voucherNumber ?? '',
            invoiceNumber: row.invoiceNumber ?? '',
            currencyCode: row.currencyCode ?? row.payCurrencyCode ?? '',
            currencyName: row.currencyName ?? row.payCurrencyName ?? '',
            bankName: row.bankName ?? '',
            modeOfPayment: row.modeOfPayment ?? '',
            chequeNumber: row.chequeNumber ?? row.chequeNo ?? '',
            description: row.description ?? '',
            voucherEntryDate: isoDate(row.voucherEntryDate),
            paymentDate: isoDate(row.paymentDate),
            isPosted: row.isPosted === true ? 'Posted' : (row.isPosted === false ? 'Unposted' : (row.isPosted ?? '')),
        };

        AMOUNT_FIELDS.forEach((field) => {
            out[field] = formatAmount(row[field]);
        });

        RATE_FIELDS.forEach((field) => {
            out[field] = formatRate(row[field]);
        });

        return out;
    };

    // The viewer inserts values as HTML, so text must be escaped.
    const esc = (value) => String(value ?? '').replace(/[&<>"'{}]/g, (c) => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;',
        "'": '&#39;', '{': '&#123;', '}': '&#125;',
    }[c]));

    // true / false -> Yes / No; anything else is printed as it is.
    const yesNo = (value) => {
        if (value === true) return 'Yes';
        if (value === false) return 'No';
        return value ?? '';
    };

    // All table rows of one voucher. The table has 5 columns; blocks that are
    // not columns (details, signatures) use one full-width cell.
    const buildVoucherRows = (voucher, index) => {
        const cell = (label, value) =>
            `<div class="cell"><span class="label">${label}</span>` +
            `<span class="value">${esc(value)}</span></div>`;

        const summaryRow = (label, value, rowClass = 'summary-row') =>
            `<tr class="${rowClass}"><td colspan="4">${label}</td>` +
            `<td class="num">${esc(value)}</td></tr>`;

        const signature = (role) =>
            `<div class="sign"><div class="line"></div>` +
            `<div class="role">${role}</div>` +
            `<div class="hint">Name / Signature / Date</div></div>`;

        // Every voucher after the first starts on a new page.
        const startClass = index > 0 ? 'block-row voucher-start' : 'block-row';

        const lines = voucher.lines.map((line) =>
            `<tr class="data-row">` +
            `<td class="currency">${esc(line.currencyCode)}</td>` +
            `<td>${esc(isoDate(line.chequeDate))}</td>` +
            `<td>${esc(line.description)}</td>` +
            `<td class="num">${esc(yesNo(line.isWithHolding))}</td>` +
            `<td class="num">${esc(line.withHoldingRate)}</td>` +
            `</tr>`
        ).join('');

        return `<tr class="${startClass}"><td colspan="5">` +
            `<div class="report-meta-bar"><div>` +
            `<div class="title">AP Payment Voucher ${esc(voucher.voucherNumber)}</div>` +
            `<div class="supplier-meta"><span>Voucher #: ${esc(voucher.voucherNumber)} | ` +
            `Batch #: ${esc(voucher.batchNumber)}</span></div>` +
            `</div><div class="report-params">` +
            `<div>Voucher Date: <span class="param-value">${esc(voucher.voucherEntryDate)}</span></div>` +
            `<div>Printed: <span class="param-value">${isoDate(new Date())}</span></div>` +
            `</div></div>` +

            `<div class="info-grid">` +
            cell('Pay to the order of', voucher.supplierName) +
            cell('Account No.', voucher.accountNumber) +
            cell('Invoice No.', voucher.invoiceNumber) +
            cell('Currency', voucher.currencyCode) +
            cell('Bank', voucher.bankName) +
            cell('Mode of Payment', voucher.modeOfPayment) +
            cell('Cheque No.', voucher.chequeNumber) +
            cell('Ref No.', voucher.referenceNumber) +
            cell('Payment Date', voucher.paymentDate) +
            cell('Cost Center', voucher.ouName) +
            cell('Debit G/L No.', voucher.bankAccountName) +
            cell('Credit G/L No.', voucher.liabilityAccountName) +
            `</div>` +

            `<div class="sumCell"><span class="label">The Sum Of:</span>` +
            `<span class="value">${esc(voucher.amountInWords)}</span></div>` +
            `<p class="text">In Settlement Of the following:</p>` +
            `</td></tr>` +

            `<tr class="columns-row">` +
            `<td>Currency</td>` +
            `<td>Cheque Date</td>` +
            `<td>Description</td>` +
            `<td class="num">Withheld ?</td>` +
            `<td class="num">Withholding Rate</td>` +
            `</tr>` +
            lines +

            `<tr class="block-row keep-next"><td colspan="5">` +
            `<div class="section-title">Payment Summary</div></td></tr>` +
            summaryRow('Amount', voucher.paymentAmount) +
            summaryRow('Total Inv. Amount', voucher.invoiceAmount) +
            summaryRow('Withheld', voucher.withHeld) +
            summaryRow('VAT', voucher.vatAmount) +
            summaryRow('VAT Withheld', voucher.vatWithHeld) +
            summaryRow('Net Amount Paid', voucher.netAmount, 'net-row') +

            `<tr class="block-row"><td colspan="5"><div class="signature-block">` +
            signature('Prepared By') +
            signature('Checked By') +
            signature('Approved By') +
            signature('Received By') +
            `</div></td></tr>`;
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

    // Fully transparent, so a missing logo shows nothing.
    const TRANSPARENT_PIXEL = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR4nGNgAAIAAAUAAXpeqz8AAAAASUVORK5CYII=';

    const toLogoDataUri = (logo) => {
        if (!logo || typeof logo !== 'string') return TRANSPARENT_PIXEL;

        const trimmed = logo.trim();

        if (!trimmed) return TRANSPARENT_PIXEL;

        if (trimmed.startsWith('data:')) return trimmed;

        return `data:image/jpeg;base64,${trimmed}`;
    };

    // Turns the API rows into the values of one voucher.
    const voucherBuilder = {
        unwrapList(raw) {
            if (!raw) return [];

            if (Array.isArray(raw)) return raw;

            if (Array.isArray(raw.result)) return raw.result;

            if (Array.isArray(raw.result?.items)) return raw.result.items;

            if (Array.isArray(raw.items)) return raw.items;

            if (Array.isArray(raw.data)) return raw.data;

            return [];
        },

        usableRows(data) {
            const result = data?.result;

            return this.unwrapList(result !== undefined ? { result } : data)
                .filter((row) => row && typeof row === 'object' && Object.keys(row).length > 0);
        },

        // The values of one voucher. Amounts come from its first line; names
        // and references prefer the voucher list entry.
        toVoucher(voucher, rows) {
            const lines = rows.map((row, index) => ({
                ...formatRow(row),
                rowClass: 'data-row',
                rowNumber: index + 1,
            }));
            const first = lines[0];
            const prefer = (field) => voucher[field] || first[field] || '';

            return {
                ...first,
                lines,
                amountInWords: prefer('amountInWords'),
                batchNumber: prefer('batchNumber'),
                voucherNumber: prefer('voucherNumber'),
                bankAccountName: prefer('bankAccountName'),
                liabilityAccountName: prefer('liabilityAccountName'),
                referenceNumber: prefer('referenceNumber'),
                ouName: prefer('ouName'),
                accountNumber: prefer('accountNumber'),
                supplierName: voucher.supplierName || voucher.vendorName || first.supplierName,
            };
        },
    };

    // The vouchers still print without the company details if this fails.
    const getReportHeader = async (title) => {
        try {
            const response = await axios.get(`/Ap/GetReportHeader?title=${encodeURIComponent(title)}`);
            const header = response.data?.result;

            return (Array.isArray(header) ? header[0] : header) || {};
        } catch (error) {
            console.warn('Report header not loaded:', error);
            return {};
        }
    };

    // Loads the vouchers and returns the viewer data (null when there are none).
    // Vouchers that could not be loaded are listed in "skipped".
    const loadReport = async (vouchers, title) => {
        const skipped = [];
        let error = null;

        const loaded = await mapWithLimit(vouchers, MAX_PARALLEL_REQUESTS, async (voucher) => {
            try {
                const url = `/Ap/GetApVoucherDetails?VoucherId=${encodeURIComponent(voucher.id)}`;
                const response = await axios.get(url);
                const rows = voucherBuilder.usableRows(response.data);

                if (rows.length) return voucherBuilder.toVoucher(voucher, rows);
            } catch (err) {
                console.error(`Voucher ${voucher.voucherNumber} failed:`, err);
                error = err;
            }

            skipped.push(voucher.voucherNumber || voucher.id);
            return null;
        });

        const details = loaded.filter(Boolean);

        if (!details.length) return { data: null, skipped, error };

        const header = await getReportHeader(title);

        // The template prints the first item: the page header plus RowsHtml,
        // which holds the rows of every voucher.
        const headerItem = {
            companyLogo: toLogoDataUri(header.companyLogo),
            companyName: esc(header.companyName),
            primaryPhoneNo: esc(header.primaryPhoneNo),
            address: esc(header.address),
            email: esc(header.email),
            reportTitle: esc(header.reportTitle || title),
            CurrentDate: isoDate(new Date()),
            voucherCount: details.length,
            RowsHtml: details.map(buildVoucherRows).join(''),
        };

        return {
            data: [headerItem, ...details.flatMap((voucher) => voucher.lines)],
            skipped,
            error,
        };
    };

    const sameText = (a, b) =>
        String(a ?? '').trim().toLowerCase() === String(b ?? '').trim().toLowerCase();

    const sameAmount = (a, b) => Math.round(Number(a) * 100) === Math.round(Number(b) * 100);

    const viewer = typeof PdfViewer !== 'undefined' ? PdfViewer : null;

    // ---------- the Vue mixin ----------
    return {
        components: viewer ? { PdfViewer: viewer } : {},

        data() {
            return {
                showPrintViewer: false,
                isPrinting: false,
                printPath: REPORT_PATH,
                printData: [],
                printTitle: 'AP Payment Vouchers',
                printColor: '#ff2056',

                // Ids that were in the list before the last refresh. Used to
                // recognise the voucher that was just created.
                previousVoucherIds: [],
            };
        },

        watch: {
            voucherList: {
                flush: 'sync',
                handler(newList, oldList) {
                    this.previousVoucherIds = (oldList || []).map((voucher) => String(voucher.id));
                },
            },
        },

        methods: {
            // Print button above the list: one or more selected vouchers.
            async printSelectedVouchers() {
                const grid = this.$refs.vouchers;
                const selected = grid && typeof grid.selectedRows === 'function'
                    ? grid.selectedRows().filter((voucher) => voucher.id)
                    : [];

                if (!selected.length) {
                    this.toastHandler('warning', 'Select one or more vouchers to print.');
                    return;
                }

                await this.printVouchers(selected);
            },

            // Opens the vouchers in the viewer. Never throws, so a printing
            // problem is not reported as a failed save.
            async printVouchers(vouchers) {
                if (this.isPrinting) return;

                if (!viewer) {
                    this.toastHandler('error', 'PdfViewer.js is not loaded on this page.');
                    return;
                }

                this.isPrinting = true;
                this.isShimmerLoading = true;
                this.closePrintViewer();

                try {
                    const title = vouchers.length === 1
                        ? `AP Payment Voucher ${vouchers[0].voucherNumber || ''}`.trim()
                        : 'AP Payment Vouchers';
                    const { data, skipped, error } = await loadReport(vouchers, title);

                    if (!data) {
                        this.toastHandler(
                            'error',
                            error
                                ? error.response?.data?.message || 'Unable to load the voucher for printing.'
                                : 'No details found for the selected voucher(s).'
                        );
                        return;
                    }

                    this.printTitle = title;
                    this.printData = data;
                    this.showPrintViewer = true;

                    if (skipped.length) {
                        this.toastHandler(
                            'warning',
                            `${skipped.length} of ${vouchers.length} vouchers could not be loaded: ${skipped.join(', ')}`
                        );
                    }
                } catch (error) {
                    console.error('Voucher printing failed:', error);
                    this.toastHandler('error', 'Unable to load the voucher for printing.');
                } finally {
                    this.isPrinting = false;
                    this.isShimmerLoading = false;
                }
            },

            closePrintViewer() {
                this.showPrintViewer = false;
                this.printData = [];
            },

            // Call after a successful save, once the list has been refreshed.
            async offerToPrint(savedVoucher) {
                // The save is finished, so do not keep the page busy behind the question.
                this.isLoading = false;

                // The refreshed row has the values the server stored.
                const voucher = savedVoucher.id
                    ? this.voucherList.find((row) => sameText(row.id, savedVoucher.id)) || savedVoucher
                    : this.findCreatedVoucher(savedVoucher);

                if (!voucher) {
                    this.toastHandler('warning', 'Voucher saved. To print it, select it in the list and click Print.');
                    return;
                }

                const number = sameText(voucher.voucherNumber, '0') ? '' : voucher.voucherNumber;

                const result = await Swal.fire({
                    icon: 'success',
                    title: 'Voucher saved',
                    text: number
                        ? `Do you want to print voucher ${number} now?`
                        : 'Do you want to print the voucher now?',
                    showCancelButton: true,
                    confirmButtonText: 'Print',
                    cancelButtonText: 'Not now',
                    confirmButtonColor: '#2563eb',
                    cancelButtonColor: '#64748b',
                    reverseButtons: true,
                });

                if (result.isConfirmed) await this.printVouchers([voucher]);
            },

            // The server creates the id and number, so find the new voucher in the
            // refreshed list. Returns null unless exactly one voucher matches.
            findCreatedVoucher(saved) {
                const known = new Set(this.previousVoucherIds);
                const added = this.voucherList.filter((voucher) =>
                    !known.has(String(voucher.id)) &&
                    sameText(voucher.invoiceId, saved.invoiceId)
                );
                const matches = added.filter((voucher) =>
                    sameAmount(voucher.paymentAmount, saved.paymentAmount)
                );

                if (matches.length === 1) return matches[0];

                // The amount may be stored differently: accept a single new voucher.
                return !matches.length && added.length === 1 ? added[0] : null;
            },
        },
    };
})();
