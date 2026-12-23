(() => {
    'use strict';

    const ALL_VOUCHERS = 'all';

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

    const today = isoDate(new Date());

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

    const toNumber = (value) => {
        if (typeof value === 'string') {
            const cleaned = value.trim().replace(/,/g, '');
            if (/^\(.*\)$/.test(cleaned)) {
                const neg = Number(cleaned.slice(1, -1));
                return Number.isFinite(neg) ? -neg : 0;
            }
            const n = Number(cleaned);
            return Number.isFinite(n) ? n : 0;
        }
        const n = Number(value);
        return Number.isFinite(n) ? n : 0;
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

    // Group by currency code (currencyName is often null on AP vouchers),
    // adding a total row per currency.
    const buildGroupedRows = (rows, { totals = true } = {}) => {
        const groups = new Map();

        rows.forEach((row) => {
            const key =
                (row.currencyCode ?? '').toString().trim() ||
                (row.payCurrencyCode ?? '').toString().trim() ||
                (row.currencyName ?? '').toString().trim() ||
                'N/A';
            if (!groups.has(key)) groups.set(key, []);
            groups.get(key).push(row);
        });

        const output = [];

        groups.forEach((groupRows, currency) => {
            output.push({ ...blankRow, currencyCode: currency, rowClass: 'group-header' });

            const groupTotals = Object.fromEntries(AMOUNT_FIELDS.map((f) => [f, 0]));

            groupRows.forEach((row) => {
                AMOUNT_FIELDS.forEach((field) => {
                    groupTotals[field] += toNumber(row[field]);
                });

                output.push({
                    ...formatRow(row),
                    currencyCode: '', // shown once in the group header
                    currencyName: '',
                    rowClass: 'data-row',
                });
            });

            if (totals) {
                const totalRow = {
                    ...blankRow,
                    voucherNumber: `Total ${currency}`,
                    rowClass: 'group-total',
                };

                AMOUNT_FIELDS.forEach((field) => {
                    totalRow[field] = formatAmount(groupTotals[field]);
                });

                output.push(totalRow);
            }
        });

        return output;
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
            `<div>Printed: <span class="param-value">${today}</span></div>` +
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

    const app = Vue.createApp({
        data() {
            return {
                emptyGuid: '00000000-0000-0000-0000-000000000000',

                isLoading: false,
                payload: {},

                subReportType: 'summary-report',

                reportApiBaseUrl: '',

                startDate: isoDate(new Date()),
                endDate: isoDate(new Date()),

                invoiceList: [],
                // The first entry is "All Vouchers", then the real vouchers.
                voucherList: [],
                supplierList: [],

                invoiceId: '',
                voucherId: '',
                supplierId: '',

                reportPath: '',
                reportHeader: [],
                reportData: [],
                viewerColor: '#ff2056',
                showReport: false,

                reportPathConfig: {
                    summaryReportPath: '/ReportTemplates/Ap/ap-voucher-summary.html',
                    voucherBySupplierReport: '/ReportTemplates/Ap/ap-voucher-supplier.html',
                    voucherByInvoiceReport: '/ReportTemplates/Ap/ap-voucher-invoice.html',
                    voucherDetailsReport: '/ReportTemplates/Ap/ap-voucher-details.html',
                    voucherByDateReport: '/ReportTemplates/Ap/ap-voucher-by-date.html',
                },
            };
        },

        computed: {
            reportTitle() {
                let title = 'AP Payment Vouchers';

                if (this.subReportType === 'date-report') {
                    title = `AP Payment Vouchers from ${this.startDate} to ${this.endDate}`;
                } else if (this.subReportType === 'details-report' && this.voucherId !== ALL_VOUCHERS) {
                    const voucher = this.voucherList.find(
                        (item) => String(item.id) === String(this.voucherId)
                    );
                    if (voucher) title = `AP Payment Voucher ${voucher.voucherNumber || ''}`.trim();
                }

                return title;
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

            async getReportHeader() {
                const url = `/Ap/GetReportHeader?title=${encodeURIComponent(this.reportTitle)}`;
                const response = await axios.get(url);

                this.reportHeader = response.data?.result || [];
                return this.reportHeader;
            },

            async getSuppliers() {
                try {
                    const response = await axios.get('/SharedResource/GetSuppliers');

                    this.supplierList = this.unwrapList(response.data);

                    if (this.supplierList.length > 0 && !this.supplierId) {
                        this.supplierId = this.supplierList[0].id;
                    }
                } catch (error) {
                    console.error('Get suppliers error:', error);

                    this.supplierList = [];
                    this.supplierId = '';

                    this.toastHandler('error', 'Unable to get suppliers.');
                }
            },

            async getInvoices() {
                try {
                    const response = await axios.get('/Ap/GetInvoices');

                    this.invoiceList = this.unwrapList(response.data)
                        .filter((invoice) => invoice.isCanceled === false)
                        .sort((a, b) =>
                            (b.invoiceNumber || '').localeCompare(a.invoiceNumber || '')
                        )
                        .map((invoice) => ({
                            ...invoice,
                            invoiceId: invoice.id,
                            displayText: `${invoice.supplierName || invoice.vendorName || ''} - ${invoice.invoiceNumber || ''}`,
                        }));

                    if (this.invoiceList.length > 0 && !this.invoiceId) {
                        this.invoiceId = this.invoiceList[0].id;
                    }
                } catch (error) {
                    console.error('Get invoices error:', error);

                    this.invoiceList = [];
                    this.invoiceId = '';

                    this.toastHandler('error', 'Unable to get invoices.');
                }
            },

            async getVouchers() {
                try {
                    const response = await axios.get('/Ap/GetVouchers');

                    const vouchers = this.unwrapList(response.data).map((voucher) => ({
                        ...voucher,
                        displayText: `${voucher.voucherNumber || ''} - ${voucher.supplierName || voucher.vendorName || ''}`,
                    }));

                    this.voucherList = vouchers.length > 0
                        ? [{ id: ALL_VOUCHERS, displayText: 'All Vouchers' }, ...vouchers]
                        : [];

                    // Start with all vouchers. To start with a single voucher
                    // instead, use this.voucherList[1].
                    if (this.voucherList.length > 0 && !this.voucherId) {
                        this.voucherId = this.voucherList[0].id;
                    }
                } catch (error) {
                    console.error('Get vouchers error:', error);

                    this.voucherList = [];
                    this.voucherId = '';

                    this.toastHandler('error', 'Unable to get vouchers.');
                }
            },

            async getReportData() {
                if (this.isLoading) return;

                const startDate = isoDate(this.startDate);
                const endDate = isoDate(this.endDate);

                let url = '';
                let selectedReportPath = '';

                switch (this.subReportType) {
                    case 'summary-report':
                        selectedReportPath = this.reportPathConfig.summaryReportPath;
                        url = '/Ap/GetApVouchersReport';
                        break;

                    case 'supplier-report':
                        if (!this.supplierId) {
                            this.toastHandler('warning', 'Please select a supplier.');
                            return;
                        }

                        selectedReportPath = this.reportPathConfig.voucherBySupplierReport;
                        url = `/Ap/GetApVouchersBySupplier?SupplierId=${encodeURIComponent(this.supplierId)}`;
                        break;

                    case 'invoice-report':
                        if (!this.invoiceId) {
                            this.toastHandler('warning', 'Please select an invoice.');
                            return;
                        }

                        selectedReportPath = this.reportPathConfig.voucherByInvoiceReport;
                        url = `/Ap/GetApVoucherByInvoice?InvoiceId=${encodeURIComponent(this.invoiceId)}`;
                        break;

                    case 'details-report':
                        if (!this.voucherId) {
                            this.toastHandler('warning', 'Please select a voucher.');
                            return;
                        }

                        await this.getVoucherDetails();
                        return;

                    case 'date-report':
                        if (!startDate || !endDate) {
                            this.toastHandler('warning', 'Please select a start date and end date.');
                            return;
                        }

                        if (startDate > endDate) {
                            this.toastHandler('warning', 'Start date cannot be later than end date.');
                            return;
                        }

                        selectedReportPath = this.reportPathConfig.voucherByDateReport;
                        url = `/Ap/GetApVouchersByDate?StartDate=${encodeURIComponent(startDate)}&EndDate=${encodeURIComponent(endDate)}`;
                        break;

                    default:
                        this.toastHandler('warning', 'Please select a valid report option.');
                        return;
                }

                this.isLoading = true;

                try {
                    const response = await axios.get(url);
                    const rows = this.usableRows(response.data);

                    if (!rows.length) {
                        this.reportData = [];
                        this.showReport = false;
                        this.reportPath = selectedReportPath;
                        this.toastHandler('warning', 'No voucher data was returned.');
                        return;
                    }

                    const header = await this.getReportHeader();
                    const headerObj = Array.isArray(header)
                        ? (header[0] || {})
                        : (header || {});

                    const formattedRows = buildGroupedRows(rows).map((item, index) => ({
                        ...item,
                        rowNumber: index + 1,
                    }));

                    const selectedSupplier = this.subReportType === 'supplier-report'
                        ? this.supplierList.find((item) => String(item.id) === String(this.supplierId))
                        : null;

                    const selectedInvoice = this.subReportType === 'invoice-report'
                        ? this.invoiceList.find((item) => String(item.id) === String(this.invoiceId))
                        : null;

                    const firstDataRow = formattedRows.find((r) => r.rowClass === 'data-row');

                    const headerItem = {
                        ...headerObj,
                        companyLogo: toLogoDataUri(headerObj.companyLogo),
                        CurrentDate: today,
                        reportTitle: headerObj.reportTitle || this.reportTitle,
                        startDate: this.subReportType === 'date-report' ? startDate : '',
                        endDate: this.subReportType === 'date-report' ? endDate : '',
                        voucherCount: rows.length,

                        amountInWords: firstDataRow?.amountInWords || '',
                        batchNumber: firstDataRow?.batchNumber || '',
                        voucherNumber: firstDataRow?.voucherNumber || '',
                        voucherEntryDate: '',
                        bankAccountName: firstDataRow?.bankAccountName || '',
                        liabilityAccountName: firstDataRow?.liabilityAccountName || '',
                        referenceNumber: firstDataRow?.referenceNumber || '',
                        ouName: firstDataRow?.ouName || '',

                        // Data rows blank their currency (it is shown once in the
                        // group header), so fall back to the raw first row.
                        currencyCode:
                            rows[0]?.currencyCode ||
                            rows[0]?.payCurrencyCode ||
                            '',
                        currencyName: rows[0]?.currencyName || '',

                        supplierName: selectedSupplier
                            ? selectedSupplier.name
                            : (firstDataRow?.supplierName || ''),
                        accountNumber:
                            selectedSupplier?.accountNumber ||
                            firstDataRow?.accountNumber ||
                            '',
                        contactPhone: selectedSupplier?.contactPersonPhone || '',
                        supplierEmail: selectedSupplier?.email || '',

                        invoiceNumber: selectedInvoice?.invoiceNumber || firstDataRow?.invoiceNumber || '',
                        invoiceAmount: formatAmount(
                            selectedInvoice?.totalInvoiceAmount ?? firstDataRow?.invoiceAmount
                        ),
                        balance: formatAmount(selectedInvoice?.balance ?? firstDataRow?.balance),

                        modeOfPayment: firstDataRow?.modeOfPayment || '',
                        chequeNumber: firstDataRow?.chequeNumber || '',
                        bankName: firstDataRow?.bankName || '',
                        paymentDate: firstDataRow?.paymentDate || '',
                        isPosted: firstDataRow?.isPosted || '',
                    };

                    const reportData = [headerItem, ...formattedRows];

                    this.reportPath = selectedReportPath;
                    this.reportData = reportData;
                    this.showReport = reportData.length > 1;

                    if (!this.showReport) {
                        this.toastHandler('warning', 'No data found.');
                    }
                } catch (error) {
                    console.error('Error loading voucher report:', error);

                    this.reportData = [];
                    this.showReport = false;

                    this.toastHandler(
                        'error',
                        error.response?.data?.message || 'Unable to get report data.'
                    );
                } finally {
                    this.isLoading = false;
                }
            },

            usableRows(data) {
                const result = data?.result;

                return this.unwrapList(result !== undefined ? { result } : data)
                    .filter((row) => row && typeof row === 'object' && Object.keys(row).length > 0);
            },

            // Loads the selected voucher, or every voucher, into one report.
            async getVoucherDetails() {
                const vouchers = this.voucherList.filter((voucher) =>
                    voucher.id !== ALL_VOUCHERS &&
                    (this.voucherId === ALL_VOUCHERS || String(voucher.id) === String(this.voucherId))
                );

                this.isLoading = true;
                this.showReport = false;
                this.reportData = [];

                try {
                    const skipped = [];
                    let lastError = null;

                    // One failed voucher must not stop the others.
                    const loaded = await mapWithLimit(
                        vouchers,
                        MAX_PARALLEL_REQUESTS,
                        async (voucher) => {
                            try {
                                const url = `/Ap/GetApVoucherDetails?VoucherId=${encodeURIComponent(voucher.id)}`;
                                const response = await axios.get(url);
                                const rows = this.usableRows(response.data);

                                if (rows.length) return this.toVoucher(voucher, rows);

                                skipped.push(voucher.voucherNumber || voucher.displayText);
                                return null;
                            } catch (error) {
                                console.error(`Voucher ${voucher.voucherNumber} failed:`, error);
                                lastError = error;
                                skipped.push(voucher.voucherNumber || voucher.displayText);
                                return null;
                            }
                        }
                    );

                    const details = loaded.filter(Boolean);

                    if (!details.length) {
                        if (lastError) throw lastError;

                        this.toastHandler('warning', 'No voucher data was returned.');
                        return;
                    }

                    const header = await this.getReportHeader();
                    const headerObj = (Array.isArray(header) ? header[0] : header) || {};

                    // The template prints the first item: the page header plus
                    // RowsHtml, which holds the rows of every voucher.
                    const headerItem = {
                        companyLogo: toLogoDataUri(headerObj.companyLogo),
                        companyName: esc(headerObj.companyName),
                        primaryPhoneNo: esc(headerObj.primaryPhoneNo),
                        address: esc(headerObj.address),
                        email: esc(headerObj.email),
                        reportTitle: esc(headerObj.reportTitle || this.reportTitle),
                        CurrentDate: today,
                        voucherCount: details.length,
                        RowsHtml: details.map(buildVoucherRows).join(''),
                    };

                    this.reportPath = this.reportPathConfig.voucherDetailsReport;
                    this.reportData = [headerItem, ...details.flatMap((voucher) => voucher.lines)];
                    this.showReport = true;

                    if (skipped.length) {
                        this.toastHandler(
                            'warning',
                            `${skipped.length} of ${vouchers.length} vouchers could not be loaded: ${skipped.join(', ')}`
                        );
                    }
                } catch (error) {
                    console.error('Error loading voucher details:', error);

                    this.reportData = [];
                    this.showReport = false;

                    this.toastHandler(
                        'error',
                        error.response?.data?.message || 'Unable to get report data.'
                    );
                } finally {
                    this.isLoading = false;
                }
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
            await this.getSuppliers();
            await this.getInvoices();
            await this.getVouchers();
        },
    });

    app.use(WSelectPlugin);
    app.component('PdfViewer', PdfViewer);
    app.mount('#app');
})();
