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

    // ---------- page building ----------
    // Each printed page is ONE table row. The template makes it taller than
    // half a page (.invoice-page min-height), so two never fit together and
    // every invoice starts on its own page.
    //
    // Estimated heights in px, used to split long invoices over several pages.
    const PAGE_HEIGHT = 740;
    const FIRST_PAGE_TOP = 220;
    const NEXT_PAGE_TOP = 60;
    const CLOSING_HEIGHT = 150;
    const DESCRIPTION_WIDTH = 230;

    const itemHeight = (item) => {
        // Capitals and digits are wider than small letters.
        const width = [...String(item.description ?? '')]
            .reduce((total, char) => total + (/[A-Z0-9]/.test(char) ? 7.5 : 5), 0);
        const lines = Math.ceil(width / DESCRIPTION_WIDTH);

        return 14 + 12 * Math.max(1, lines);
    };

    // Splits the items of one invoice into pages. The last page always has
    // room for the total, the amount in words and the notes.
    const splitIntoPages = (details) => {
        const pages = [[]];
        let used = FIRST_PAGE_TOP;

        details.forEach((item, idx) => {
            const height = itemHeight(item);

            if (used + height > PAGE_HEIGHT) {
                pages.push([]);
                used = NEXT_PAGE_TOP;
            }

            pages[pages.length - 1].push({ item, number: item.index > 0 ? item.index : idx + 1 });
            used += height;
        });

        // The total must not stand alone, so the last items move with it.
        if (used + CLOSING_HEIGHT > PAGE_HEIGHT) {
            pages.push(pages[pages.length - 1].splice(-2));
        }

        return pages;
    };

    // Only <div>s are used inside the row: a nested table would add rows that
    // the viewer could split.
    const line = (rowClass, cells) =>
        `<div class="line ${rowClass}">` +
        cells.map((value, i) => `<div class="${i > 1 ? 'num' : ''}">${esc(value)}</div>`).join('') +
        `</div>`;

    const buildDetailsBlock = (invoice) => {
        const customer = [
            invoice.customerAddress,
            `Account No.: ${invoice.accountNumber} | VAT No.: ${invoice.vatNumber}`,
            invoice.contactPerson,
            invoice.customerPhoneNo,
            invoice.customerEmail,
        ].filter(Boolean).map((text) => `<div>${esc(text)}</div>`).join('');

        const meta = [
            ['Invoice No.:', invoice.invoiceNumber],
            ['Invoice Date:', invoice.invoiceDate],
            ['Due Date:', invoice.projectedPayDate],
            ['P.O. No.:', invoice.purchaseOrderNumber],
            ['Ref. No.:', invoice.referenceNumber],
            ['Currency:', invoice.currencyName],
        ].map(([label, value]) =>
            `<div class="meta-label">${label}</div><div class="meta-value">${esc(value)}</div>`
        ).join('');

        return `<div class="customer-section">` +
            `<div class="customer-details">` +
            `<div class="customer-heading">Bill To</div>` +
            `<div class="customer-name">${esc(invoice.customerName)}</div>` +
            `<div class="customer-meta">${customer}</div>` +
            `</div>` +
            `<div class="invoice-meta">` +
            `<div class="invoice-title">INVOICE</div>` +
            `<div class="invoice-meta-grid">${meta}</div>` +
            `</div></div>`;
    };

    const buildClosingBlock = (invoice) =>
        `<div class="total-line">` +
        `<div>Total Amount (${esc(invoice.currencyName)}):</div>` +
        `<div>${esc(invoice.totalInvoiceAmount)}</div></div>` +
        `<div class="amount-words-box">` +
        `<div class="amount-words-label">Total Amount Due</div>` +
        `<div class="amount-words-value">${esc(invoice.amountInWords)}</div></div>` +
        `<div class="notes">Notes:</div>`;

    // Returns one table row (HTML) per printed page of the invoice.
    const buildInvoicePages = (invoice) => {
        const pages = splitIntoPages(invoice.details);

        return pages.map((items, i) => {
            const top = i === 0
                ? buildDetailsBlock(invoice)
                : `<div class="continued">Invoice ${esc(invoice.invoiceNumber)} (continued)</div>`;

            const headings = items.length || i === 0
                ? line('headings', ['Item No.', 'Description', 'Qty', 'Price', 'Discount', 'Ext. Amount'])
                : '';

            const lines = items.map(({ item, number }) => line('item', [
                `${number}.`,
                item.description,
                formatQuantity(item.quantity),
                formatAmount(item.unitPrice),
                formatAmount(item.discount),
                formatAmount(item.subTotal),
            ])).join('');

            const closing = i === pages.length - 1 ? buildClosingBlock(invoice) : '';

            return `<tr><td><div class="invoice-page">${top}${headings}${lines}${closing}</div></td></tr>`;
        });
    };

    // First item = page header plus RowsHtml with every page of every invoice.
    const buildReportData = (reports, pageHeader) => {
        const pages = reports.flatMap(buildInvoicePages);

        return [
            { ...pageHeader, RowsHtml: pages.join('') },
            ...reports.map((report) => ({ invoiceNumber: report.invoiceNumber })),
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
                viewerColor: '#0645e7',
                showReport: false,

                reportPathConfig: {
                    invoiceReportPath: '/ReportTemplates/Ar/ar-invoice-by-id.html',
                },
            };
        },

        computed: {
            reportTitle() {
                return 'INVOICE';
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
                    const response = await axios.get('/Ar/GetInvoices');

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
                const url = `/Ar/GetInvoiceDetails?id=${encodeURIComponent(id)}`;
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
                const customer = invoice.customerInfo || {};
                const details = Array.isArray(invoice.invoiceDetails) ? invoice.invoiceDetails : [];

                return {
                    headerObj,
                    details,

                    invoiceNumber: invoice.invoiceNumber,
                    invoiceDate: isoDate(invoice.invoiceDate),
                    projectedPayDate: isoDate(invoice.projectedPayDate),
                    purchaseOrderNumber: invoice.purchaseOrderNumber || '—',
                    referenceNumber: invoice.referenceNumber || '—',
                    currencyName: invoice.currencyName,
                    totalInvoiceAmount: formatAmount(invoice.totalInvoiceAmount),
                    amountInWords: invoice.amountInWords,

                    customerName: customer.customerName,
                    customerAddress: customer.customerAddress,
                    customerPhoneNo: customer.customerPhoneNo,
                    customerEmail: customer.email,
                    accountNumber: customer.accountNumber || '—',
                    vatNumber: customer.vatNumber || '—',
                    contactPerson: customer.contactPerson,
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
                        headerRequest = headerRequest || this.getReportHeader().catch((error) => {
                            // Still print the invoices without company details.
                            console.warn('Report header not loaded:', error);
                            return [];
                        });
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
                    this.reportData = buildReportData(
                        reports,
                        this.buildPageHeader(reports[0].headerObj)
                    );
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
            if (typeof reportApiBaseUrl !== 'undefined') {
                this.reportApiBaseUrl = reportApiBaseUrl;
            }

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
