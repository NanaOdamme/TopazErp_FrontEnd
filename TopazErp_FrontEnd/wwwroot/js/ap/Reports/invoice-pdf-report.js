(() => {
    'use strict';

    const ALL_INVOICES = 'all';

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

    const app = Vue.createApp({
        data() {
            return {
                emptyGuid: '00000000-0000-0000-0000-000000000000',
                isLoading: false,
                payload: {},

                reportApiBaseUrl: '',

                // The first entry is "All Invoices", then the real invoices.
                invoiceList: [],
                invoiceId: '',
                invoiceNumber: '',

                reportHeader: [],
                reportPath: '',
                reportData: [],
                viewerColor: '#ff2056',
                showReport: false,

                reportPathConfig: {
                    invoiceReportPath: '/ReportTemplates/Ap/ap-invoice-by-id.html',
                },
            };
        },

        computed: {
            reportTitle() {
                return 'AP INVOICE';
            },
        },

        methods: {
            unwrapList(raw) {
                if (!raw) return [];

                if (Array.isArray(raw)) return raw;

                if (Array.isArray(raw.result)) return raw.result;

                if (Array.isArray(raw.result?.items)) return raw.result.items;

                if (Array.isArray(raw.items)) return raw.items;

                if (Array.isArray(raw.data)) return raw.data;

                return [];
            },

            clearReport() {
                this.showReport = false;
                this.reportData = [];
            },

            async getReportHeader() {
                const url = `/Ap/GetReportHeader?title=${encodeURIComponent(this.reportTitle)}`;
                const response = await axios.get(url);

                this.reportHeader = response.data?.result || [];
                return this.reportHeader;
            },

            async getInvoices() {
                try {
                    const response = await axios.get('/Ap/GetInvoices');

                    const invoices = this.unwrapList(response.data)
                        .filter((invoice) => invoice.isCanceled === false)
                        .map((invoice) => ({
                            id: invoice.id,
                            invoiceNumber: invoice.invoiceNumber,
                        }));

                    if (invoices.length > 0) {
                        this.invoiceList = [
                            { id: ALL_INVOICES, invoiceNumber: 'All Invoices' },
                            ...invoices,
                        ];

                        // Start with all invoices. To start with a single
                        // invoice instead, use this.invoiceList[1].
                        const selected = this.invoiceList[0];

                        this.invoiceId = selected.id;
                        this.invoiceNumber = selected.invoiceNumber;
                    } else {
                        this.invoiceList = [];
                        this.invoiceId = '';
                        this.invoiceNumber = '';
                    }
                } catch (error) {
                    console.error('Get invoices error:', error);

                    this.invoiceList = [];
                    this.invoiceId = '';
                    this.invoiceNumber = '';

                    this.toastHandler('error', 'Unable to get invoices.');
                }
            },

            // Loads one invoice. Returns null when it has no details.
            // getFallbackHeader is only called if the invoice has no header.
            async loadInvoice(id, getFallbackHeader) {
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

                return this.buildInvoice(data, headerObj);
            },

            // Picks and formats the fields the report needs from one API invoice.
            buildInvoice(invoice, headerObj) {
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
            },

            // Company details and date, shared by every page.
            buildPageHeader(headerObj) {
                return {
                    companyName: esc(headerObj.companyName),
                    companyLogo: toLogoDataUri(headerObj.companyLogo),
                    primaryPhoneNo: esc(headerObj.primaryPhoneNo),
                    address: esc(headerObj.address),
                    email: esc(headerObj.email),
                    CurrentDate: today,
                    reportTitle: this.reportTitle,
                };
            },

            async getReportData() {
                if (this.isLoading) return;

                if (!this.invoiceId || this.invoiceId === this.emptyGuid) {
                    this.toastHandler('warning', 'Please select an invoice.');
                    return;
                }

                const invoices = this.invoiceList.filter((invoice) =>
                    invoice.id !== ALL_INVOICES &&
                    (this.invoiceId === ALL_INVOICES || invoice.id === this.invoiceId)
                );

                this.isLoading = true;
                this.clearReport();

                try {
                    // Request the fallback header once, not once per invoice.
                    let headerRequest = null;
                    const getFallbackHeader = () => {
                        headerRequest = headerRequest || this.getReportHeader();
                        return headerRequest;
                    };

                    const skipped = [];
                    let lastError = null;

                    // One failed invoice must not stop the others.
                    const loaded = await mapWithLimit(
                        invoices,
                        MAX_PARALLEL_REQUESTS,
                        async (invoice) => {
                            try {
                                const report = await this.loadInvoice(invoice.id, getFallbackHeader);
                                if (!report) skipped.push(invoice.invoiceNumber);
                                return report;
                            } catch (error) {
                                console.error(`Invoice ${invoice.invoiceNumber} failed:`, error);
                                lastError = error;
                                skipped.push(invoice.invoiceNumber);
                                return null;
                            }
                        }
                    );

                    const reports = loaded.filter(Boolean);

                    if (!reports.length) {
                        if (lastError) throw lastError;

                        this.toastHandler('warning', 'No invoice details were returned.');
                        return;
                    }

                    this.reportPath = this.reportPathConfig.invoiceReportPath;
                    // First item = page header, the rest = rows. This is the
                    // same format the single invoice report used.
                    this.reportData = [
                        this.buildPageHeader(reports[0].headerObj),
                        ...reports.flatMap(buildInvoiceRows),
                    ];
                    this.showReport = true;

                    if (skipped.length) {
                        this.toastHandler(
                            'warning',
                            `${skipped.length} of ${invoices.length} invoices could not be loaded: ${skipped.join(', ')}`
                        );
                    }
                } catch (error) {
                    console.error('Invoice report error:', error);

                    this.clearReport();

                    this.toastHandler(
                        'error',
                        error.response?.data?.message || 'Unable to get invoice report.'
                    );
                } finally {
                    this.isLoading = false;
                }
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

        async mounted() {
            await this.getInvoices();

            if (this.invoiceId) {
                await this.getReportData();
            }
        },
    });

    app.use(WSelectPlugin);
    app.component('PdfViewer', PdfViewer);
    app.mount('#app');
})();
