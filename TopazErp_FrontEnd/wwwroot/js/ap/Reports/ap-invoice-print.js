/*
 * Printing for the AP invoice management page.
 *
 * Load this file BEFORE invoices.js, then add it to the page's app:
 *     Vue.createApp({ mixins: [ApInvoicePrint], ... })
 *
 * The invoices use the same template and layout as the AP invoice report.
 * The page must provide: isLoading, rawInvoiceList, toastHandler() and
 * the "invoices" grid ref.
 */
window.ApInvoicePrint = (() => {
    'use strict';

    const REPORT_PATH = '/ReportTemplates/Ap/ap-invoice-by-id.html';
    const REPORT_TITLE = 'AP INVOICE';

    // How many invoice detail requests run at the same time.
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

    const today = isoDate(new Date());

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

    const formatQuantity = (value) => {
        if (value === null || value === undefined || value === '') return '';

        const num = Number(value);
        if (!Number.isFinite(num)) return value;

        return num.toLocaleString('en-US', {
            minimumFractionDigits: 0,
            maximumFractionDigits: 2,
        });
    };

    // The viewer inserts values as HTML, so text must be escaped.
    const esc = (value) => String(value ?? '').replace(/[&<>"'{}]/g, (c) => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;',
        "'": '&#39;', '{': '&#123;', '}': '&#125;',
    }[c]));

    // Every printed line of every invoice is one table row with cells c1..c6.
    // s1, s5 and s6 are colspans; rowClass decides which cells are visible.
    const makeRow = (rowClass, cells = {}, spans = {}) => {
        const row = { rowClass, s1: 1, s5: 1, s6: 1, ...spans };

        ['c1', 'c2', 'c3', 'c4', 'c5', 'c6'].forEach((name) => {
            row[name] = esc(cells[name]);
        });

        return row;
    };

    const infoRow = (left, label, value, extraClass = '') => makeRow(
        `info-row ${extraClass}`.trim(),
        { c1: left, c5: label, c6: value },
        { s1: 3, s5: 2 }
    );

    // Turns one invoice into its rows: details, items, total, words, notes.
    const buildInvoiceRows = (invoice, invoiceIndex) => {
        // Every invoice after the first starts on a new page.
        const titleClass = invoiceIndex > 0 ? 'title-row invoice-start' : 'title-row';

        // Empty supplier lines are left out so there are no gaps.
        const left = [
            invoice.supplierAddress,
            `Account No.: ${invoice.accountNumber} | VAT No.: ${invoice.vatNumber}`,
            invoice.contactPerson,
            invoice.supplierPhoneNo,
            invoice.supplierEmail,
        ].filter(Boolean);

        const right = [
            ['Invoice No.:', invoice.invoiceNumber],
            ['Invoice Date:', invoice.invoiceDate],
            ['Due Date:', invoice.projectedPayDate],
            ['P.O. No.:', invoice.purchaseOrderNumber],
            ['Ref. No.:', invoice.referenceNumber],
            ['Currency:', invoice.currencyName],
        ];

        return [
            makeRow(titleClass, { c1: invoice.supplierName, c6: 'INVOICE' }, { s1: 3, s6: 3 }),

            ...right.map(([label, value], i) => infoRow(
                left[i], label, value, i === right.length - 1 ? 'info-last' : ''
            )),

            makeRow('columns-row', {
                c1: 'Item No.', c2: 'Description', c3: 'Qty',
                c4: 'Price', c5: 'Discount', c6: 'Ext. Amount',
            }),

            ...invoice.details.map((item, idx) => makeRow('data-row', {
                c1: `${item.index > 0 ? item.index : idx + 1}.`,
                c2: item.description,
                c3: formatQuantity(item.quantity),
                c4: formatAmount(item.unitPrice),
                c5: formatAmount(item.discount),
                c6: formatAmount(item.subTotal),
            })),

            makeRow('total-row', {
                c1: `Total Amount (${invoice.currencyName ?? ''}):`,
                c6: invoice.totalInvoiceAmount,
            }, { s1: 5 }),
            makeRow('words-label-row', { c1: 'Total Amount Due' }, { s1: 6 }),
            makeRow('words-row', { c1: invoice.amountInWords }, { s1: 6 }),
            makeRow('notes-row', { c1: 'Notes:' }, { s1: 6 }),
        ];
    };

    const TRANSPARENT_PIXEL = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR4nGNgAAIAAAUAAXpeqz8AAAAASUVORK5CYII=';

    const toLogoDataUri = (logo) => {
        if (!logo || typeof logo !== 'string') return TRANSPARENT_PIXEL;

        const trimmed = logo.trim();

        if (!trimmed) return TRANSPARENT_PIXEL;

        if (trimmed.startsWith('data:')) return trimmed;

        return `data:image/jpeg;base64,${trimmed}`;
    };

    const firstOrSelf = (value) => (Array.isArray(value) ? value[0] : value) || {};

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

    // Loads one invoice. Returns null when it has no details.
    // getFallbackHeader is only called if the invoice has no header.
    const loadInvoice = async (id, getFallbackHeader) => {
        const url = `/Ap/GetApInvoiceDetails?id=${encodeURIComponent(id)}`;
        const response = await axios.get(url);
        const raw = response?.data?.result ?? response?.data;
        const data = Array.isArray(raw) ? (raw[0] || null) : raw;

        if (!data || (!data.invoiceNumber && !Array.isArray(data.invoiceDetails))) {
            return null;
        }

        let headerObj = firstOrSelf(data.reportHeader);

        if (!headerObj.companyName && !headerObj.companyLogo) {
            headerObj = firstOrSelf(await getFallbackHeader());
        }

        return buildInvoice(data, headerObj);
    };

    // Picks and formats the fields the report needs from one API invoice.
    const buildInvoice = (invoice, headerObj) => {
        // supplierInfo/vendorInfo/customerInfo are all accepted so
        // whichever name the AP DTO uses still works.
        const supplier = invoice.supplierInfo || invoice.vendorInfo || invoice.customerInfo || {};
        const details = Array.isArray(invoice.invoiceDetails) ? invoice.invoiceDetails : [];

        return {
            headerObj,
            details,

            invoiceNumber: invoice.invoiceNumber,
            invoiceDate: isoDate(invoice.invoiceDate),
            // AP: the date the bill is due / expected to be paid.
            projectedPayDate: isoDate(
                invoice.projectedPayDate ??
                invoice.dueDate ??
                invoice.paymentDueDate
            ),
            purchaseOrderNumber: invoice.purchaseOrderNumber || '—',
            referenceNumber: invoice.referenceNumber || '—',
            currencyName: invoice.currencyName,
            totalInvoiceAmount: formatAmount(invoice.totalInvoiceAmount),
            amountInWords: invoice.amountInWords,

            supplierName:
                supplier.supplierName ?? supplier.vendorName ?? supplier.customerName,
            supplierAddress:
                supplier.supplierAddress ?? supplier.vendorAddress ?? supplier.customerAddress,
            supplierPhoneNo:
                supplier.supplierPhoneNo ?? supplier.vendorPhoneNo ?? supplier.customerPhoneNo,
            supplierEmail: supplier.email,
            accountNumber: supplier.accountNumber || '—',
            vatNumber: supplier.vatNumber || '—',
            contactPerson: supplier.contactPerson,
        };
    };

    // Company details and date, shared by every page.
    const buildPageHeader = (headerObj) => {
        return {
            companyName: esc(headerObj.companyName),
            companyLogo: toLogoDataUri(headerObj.companyLogo),
            primaryPhoneNo: esc(headerObj.primaryPhoneNo),
            address: esc(headerObj.address),
            email: esc(headerObj.email),
            CurrentDate: today,
            reportTitle: REPORT_TITLE,
        };
    };

    const getReportHeader = async () => {
        const url = `/Ap/GetReportHeader?title=${encodeURIComponent(REPORT_TITLE)}`;
        const response = await axios.get(url);

        return response.data?.result || [];
    };

    // Loads the invoices and returns the viewer data. Invoices that could not
    // be loaded are listed in "skipped"; error is the last request error.
    const loadReport = async (invoices) => {
        // Request the fallback header once, not once per invoice.
        let headerRequest = null;
        const getFallbackHeader = () => {
            headerRequest = headerRequest || getReportHeader();
            return headerRequest;
        };

        const skipped = [];
        let error = null;

        const loaded = await mapWithLimit(invoices, MAX_PARALLEL_REQUESTS, async (invoice) => {
            try {
                const report = await loadInvoice(invoice.id, getFallbackHeader);
                if (!report) skipped.push(invoice.invoiceNumber || invoice.id);
                return report;
            } catch (err) {
                console.error(`Invoice ${invoice.invoiceNumber} failed:`, err);
                error = err;
                skipped.push(invoice.invoiceNumber || invoice.id);
                return null;
            }
        });

        const reports = loaded.filter(Boolean);

        return {
            // First item = page header, the rest = rows.
            data: reports.length
                ? [buildPageHeader(reports[0].headerObj), ...reports.flatMap(buildInvoiceRows)]
                : [],
            skipped,
            error,
        };
    };

    const sameText = (a, b) =>
        String(a ?? '').trim().toLowerCase() === String(b ?? '').trim().toLowerCase();

    const sameAmount = (a, b) => Math.round(Number(a) * 100) === Math.round(Number(b) * 100);

    // ---------- the Vue mixin ----------
    return {
        data() {
            return {
                showReport: false,
                isPrinting: false,
                reportPath: REPORT_PATH,
                reportData: [],
                reportTitle: REPORT_TITLE,
                viewerColor: '#ff2056',

                // Ids that were in the list before the last refresh. Used to
                // recognise the invoice that was just created.
                previousInvoiceIds: [],
            };
        },

        watch: {
            rawInvoiceList: {
                flush: 'sync',
                handler(newList, oldList) {
                    this.previousInvoiceIds = (oldList || []).map((invoice) => String(invoice.id));
                },
            },
        },

        methods: {
            // Print button above the list: one or more selected invoices.
            async printSelectedInvoices() {
                const grid = this.$refs.invoices;
                const selected = grid && typeof grid.selectedRows === 'function'
                    ? grid.selectedRows()
                    : [];

                if (!selected.length) {
                    this.toastHandler('warning', 'Select one or more invoices to print.');
                    return;
                }

                await this.printInvoices(selected);
            },

            // Opens the invoices in the viewer. Never throws, so a printing
            // problem is not reported as a failed save.
            async printInvoices(invoices) {
                if (this.isPrinting) return;

                this.isPrinting = true;
                this.isLoading = true;
                this.closeReport();

                try {
                    const { data, skipped, error } = await loadReport(invoices);

                    if (!data.length) {
                        this.toastHandler(
                            'error',
                            error?.response?.data?.message || 'Unable to load the invoice for printing.'
                        );
                        return;
                    }

                    this.reportData = data;
                    this.showReport = true;

                    if (skipped.length) {
                        this.toastHandler(
                            'warning',
                            `${skipped.length} of ${invoices.length} invoices could not be loaded: ${skipped.join(', ')}`
                        );
                    }
                } catch (error) {
                    console.error('Invoice printing failed:', error);
                    this.toastHandler('error', 'Unable to load the invoice for printing.');
                } finally {
                    this.isPrinting = false;
                    this.isLoading = false;
                }
            },

            closeReport() {
                this.showReport = false;
                this.reportData = [];
            },

            // Call after a successful save, once the list has been refreshed.
            async offerToPrint(savedInvoice) {
                const invoice = savedInvoice.id
                    ? savedInvoice
                    : this.findCreatedInvoice(savedInvoice);

                if (!invoice) {
                    this.toastHandler('success', 'Invoice saved. To print it, select it in the list and click Print.');
                    return;
                }

                const result = await Swal.fire({
                    icon: 'success',
                    title: 'Invoice saved',
                    text: `Do you want to print invoice ${invoice.invoiceNumber || ''} now?`.replace('  ', ' '),
                    showCancelButton: true,
                    confirmButtonText: 'Print',
                    cancelButtonText: 'Not now',
                    confirmButtonColor: '#2563eb',
                    cancelButtonColor: '#64748b',
                    reverseButtons: true,
                });

                if (result.isConfirmed) await this.printInvoices([invoice]);
            },

            // The server creates the id, so find the new invoice in the refreshed
            // list. Returns null unless exactly one invoice matches.
            findCreatedInvoice(saved) {
                const known = new Set(this.previousInvoiceIds);
                const added = this.rawInvoiceList.filter((invoice) => !known.has(String(invoice.id)));

                const matches = added.filter((invoice) => (
                    saved.invoiceNumber
                        ? sameText(invoice.invoiceNumber, saved.invoiceNumber)
                        : sameText(invoice.supplierId, saved.supplierId) &&
                        sameAmount(invoice.totalInvoiceAmount, saved.totalInvoiceAmount)
                ));

                if (matches.length === 1) return matches[0];

                // The server may have changed the number: accept a single new invoice.
                return !matches.length && added.length === 1 &&
                sameText(added[0].supplierId, saved.supplierId) ? added[0] : null;
            },
        },
    };
})();
