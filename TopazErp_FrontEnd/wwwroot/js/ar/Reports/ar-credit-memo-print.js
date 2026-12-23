/*
 * Printing for the AR credit memo page.
 *
 * Load this file AFTER PdfViewer.js and BEFORE creditMemo.js, then add it to
 * the page's app:
 *     Vue.createApp({ mixins: [ArCreditMemoPrint], ... })
 *
 * Template: /ReportTemplates/Ar/ar-credit-memos.html
 *
 * The page must provide: isShimmerLoading, creditMemos, customers, currencies,
 * accounts, ouList, bankList, bankBranchList, toastHandler() and the
 * "creditMemos" grid ref.
 */
window.ArCreditMemoPrint = (() => {
    'use strict';

    const REPORT_PATH = '/ReportTemplates/Ar/customer-memos.html';
    const REPORT_TITLE = 'Credit Memo';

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

    // 2026-11-05 -> 05-Nov-2026
    const displayDate = (value) => {
        const iso = isoDate(value);
        if (!iso) return '';

        const [year, month, day] = iso.split('-');
        const name = Object.keys(MONTHS).find((key) => MONTHS[key] === month) || '';

        return `${day}-${name.charAt(0).toUpperCase()}${name.slice(1)}-${year}`;
    };

    const toNumber = (value) => {
        const number = Number(String(value ?? '').replace(/,/g, ''));
        return Number.isFinite(number) ? number : 0;
    };

    // Whole cents, so the printed lines always add up to the printed totals.
    const toCents = (value) => {
        const cents = Math.round(Math.abs(value) * 100 + 1e-6);
        return value < 0 ? -cents : cents;
    };

    // Amounts: 2 decimals, thousands separators, negatives in brackets.
    const formatCents = (cents) => {
        const text = (Math.abs(cents) / 100).toLocaleString('en-US', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
        });

        return cents < 0 ? `(${text})` : text;
    };

    const formatRate = (rate) => rate.toLocaleString('en-US', {
        minimumFractionDigits: 4,
        maximumFractionDigits: 4,
    });

    // The viewer inserts values as HTML, so text must be escaped.
    const esc = (value) => String(value ?? '').replace(/[&<>"'{}]/g, (c) => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;',
        "'": '&#39;', '{': '&#123;', '}': '&#125;',
    }[c]));

    // Fully transparent, so a missing logo shows nothing.
    const TRANSPARENT_PIXEL = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR4nGNgAAIAAAUAAXpeqz8AAAAASUVORK5CYII=';

    const toLogoDataUri = (logo) => {
        if (!logo || typeof logo !== 'string') return TRANSPARENT_PIXEL;

        const trimmed = logo.trim();

        if (!trimmed) return TRANSPARENT_PIXEL;

        if (trimmed.startsWith('data:')) return trimmed;

        return `data:image/jpeg;base64,${trimmed}`;
    };

    const sameText = (a, b) =>
        String(a ?? '').trim().toLowerCase() === String(b ?? '').trim().toLowerCase();

    // The grid can return the id as a value or as an object with an id.
    const idOf = (row) => (row?.id && typeof row.id === 'object' ? row.id.id : row?.id);

    const findById = (list, id) =>
        (id ? (list || []).find((item) => sameText(idOf(item), id)) : undefined);

    // Text for a printed field; empty values are shown as "-".
    const text = (value) => esc(String(value ?? '').trim() || '-');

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

    const amountInWords = (cents, currencyCode, currencyName) => {
        const total = Math.abs(cents);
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

    // The memos still print without the company details if this fails.
    const getReportHeader = async () => {
        try {
            const response = await axios.get(
                `/Ap/GetReportHeader?title=${encodeURIComponent(REPORT_TITLE)}`
            );
            const header = response.data?.result;

            return (Array.isArray(header) ? header[0] : header) || {};
        } catch (error) {
            console.warn('Report header not loaded:', error);
            return {};
        }
    };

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
                printTitle: 'Credit Memos',
                printColor: '#ff2056',

                // Ids that were in the list before the last refresh. Used to
                // recognise the credit memo that was just created.
                previousMemoIds: [],
            };
        },

        watch: {
            creditMemos: {
                flush: 'sync',
                handler(newList, oldList) {
                    this.previousMemoIds = (oldList || []).map((memo) => String(idOf(memo)));
                },
            },
        },

        methods: {
            // Print button above the list: one or more selected memos.
            async printSelectedMemos() {
                const grid = this.$refs.creditMemos;
                const selected = grid && typeof grid.selectedRows === 'function'
                    ? grid.selectedRows().filter(idOf)
                    : [];

                if (!selected.length) {
                    this.toastHandler('warning', 'Select one or more credit memos to print.');
                    return;
                }

                await this.printMemos(selected);
            },

            // Opens the memos in the viewer. Never throws, so a printing
            // problem is not reported as a failed save.
            async printMemos(memos) {
                if (this.isPrinting) return;

                if (!viewer) {
                    this.toastHandler('error', 'PdfViewer.js is not loaded on this page.');
                    return;
                }

                this.isPrinting = true;
                this.isShimmerLoading = true;
                this.closePrintViewer();

                try {
                    const header = await getReportHeader();
                    const rows = memos.map((memo) => this.toPrintMemo(memo));

                    // First item = page header, the rest = one row per memo.
                    this.printData = [
                        {
                            companyLogo: toLogoDataUri(header.companyLogo),
                            companyName: esc(header.companyName),
                            primaryPhoneNo: esc(header.primaryPhoneNo),
                            address: esc(header.address),
                            email: esc(header.email),
                            reportTitle: REPORT_TITLE,
                            CurrentDate: displayDate(new Date()),
                        },
                        ...rows,
                    ];
                    this.printTitle = rows.length === 1 ? 'Credit Memo' : 'Credit Memos';
                    this.showPrintViewer = true;
                } catch (error) {
                    console.error('Credit memo printing failed:', error);
                    this.toastHandler('error', 'Unable to print the credit memo.');
                } finally {
                    this.isPrinting = false;
                    this.isShimmerLoading = false;
                }
            },

            // The printed values of one memo. The names are looked up by id,
            // because the grid saves the ids and can leave the names empty.
            toPrintMemo(selected) {
                const memo = findById(this.creditMemos, idOf(selected)) || selected;
                const customer = findById(this.customers, memo.customerId);
                const currency = findById(this.currencies, memo.currencyId);
                const base = this.currencies.find((item) => item.isDefault);

                const currencyCode = String(currency?.currencyCode || memo.currencyCode || '').trim();
                const currencyName = String(currency?.currencyName || memo.currencyName || '').trim();
                const baseCode = String(base?.currencyCode || 'GHS').trim();
                const isBase = base ? sameText(memo.currencyId, base.id) : currencyCode === baseCode;

                const amount = toNumber(memo.amount);
                const cents = toCents(amount);
                const rate = toNumber(memo.buyRate) || (isBase ? 1 : 0);

                // Same calculation as "Amount to Apply" on the page.
                const invoiceRate = toNumber(memo.invoiceBuyRate);
                const invoiceCurrency = this.currencies.find((item) =>
                    sameText(item.currencyName, memo.invoiceCurrencyName)
                );
                const invoiceCode = invoiceCurrency?.currencyCode || memo.invoiceCurrencyName || '';
                const applied = rate && invoiceRate
                    ? `${invoiceCode} ${formatCents(toCents((amount * rate) / invoiceRate))}`
                    : '';

                const isApplied = memo.isInvoiceDebit === true;
                const isCheque = sameText(memo.modeOfPayment, 'Cheque');
                const accountName = (id, fallback) =>
                    findById(this.accounts, id)?.accountIdentifier || fallback;

                // The template uses these classes to show or hide its sections.
                const rowClass = [
                    'memo-row',
                    isApplied ? 'is-applied' : 'not-applied',
                    isCheque ? 'is-cheque' : 'not-cheque',
                    isBase ? 'is-base' : 'is-foreign',
                ].join(' ');

                return {
                    rowClass,
                    batchNumber: sameText(memo.batchNumber, '0') ? '-' : text(memo.batchNumber),
                    status: isApplied ? 'Applied' : 'Not applied',
                    memoDate: text(displayDate(memo.transactionDate)),
                    customerName: text(customer?.name || memo.customerName),
                    accountNo: text(customer?.accountNumber || memo.accountNo),
                    invoiceNo: text(memo.invoiceNo),
                    costCenter: text(findById(this.ouList, memo.ouId)?.name || memo.ouName),
                    description: text(memo.description),

                    currency: text(currencyName || currencyCode),
                    currencyCode: esc(currencyCode),
                    rate: rate ? formatRate(rate) : '-',
                    amount: formatCents(cents),
                    amountInWords: text(amountInWords(cents, currencyCode, currencyName)),
                    baseCurrency: esc(baseCode),
                    equivalent: rate ? formatCents(isBase ? cents : toCents(amount * rate)) : '-',

                    modeOfPayment: text(memo.modeOfPayment),
                    bankName: text(findById(this.bankList, memo.bankId)?.name || memo.bankName),
                    bankBranch: text(findById(this.bankBranchList, memo.bankBranchId)?.name || memo.bankBranch),
                    chequeNo: text(memo.chequeNo || memo.chequeNumber),
                    chequeDate: text(displayDate(memo.chequeDate)),

                    liabilityGl: text(accountName(memo.liabilityGlId, memo.liabilityName)),

                    invoiceCurrency: text(memo.invoiceCurrencyName),
                    invoiceRate: invoiceRate ? formatRate(invoiceRate) : '-',
                    amountApplied: text(applied),
                };
            },

            closePrintViewer() {
                this.showPrintViewer = false;
                this.printData = [];
            },

            // Call after a successful save, once the list has been refreshed.
            async offerToPrint(savedMemo, title = 'Credit memo saved') {
                // A new memo can still have a temporary id from the grid.
                const memo = findById(this.creditMemos, idOf(savedMemo)) ||
                    this.findCreatedMemo(savedMemo);

                if (!memo) {
                    this.toastHandler('warning', 'Credit memo saved. To print it, select it in the list and click Print.');
                    return;
                }

                const number = sameText(memo.batchNumber, '0') ? '' : memo.batchNumber;

                const result = await Swal.fire({
                    icon: 'success',
                    title,
                    text: number
                        ? `Do you want to print credit memo ${number} now?`
                        : 'Do you want to print the credit memo now?',
                    showCancelButton: true,
                    confirmButtonText: 'Print',
                    cancelButtonText: 'Not now',
                    confirmButtonColor: '#2563eb',
                    cancelButtonColor: '#64748b',
                    reverseButtons: true,
                });

                if (result.isConfirmed) await this.printMemos([memo]);
            },

            // The server creates the id and batch number, so find the new memo in
            // the refreshed list. Returns null unless exactly one memo matches.
            findCreatedMemo(saved) {
                const known = new Set(this.previousMemoIds);
                const added = this.creditMemos.filter((memo) =>
                    !known.has(String(idOf(memo))) &&
                    sameText(memo.customerId, saved.customerId)
                );
                const matches = added.filter((memo) =>
                    sameText(memo.currencyId, saved.currencyId) &&
                    toCents(toNumber(memo.amount)) === toCents(toNumber(saved.amount))
                );

                if (matches.length === 1) return matches[0];

                // The amount may be stored differently: accept a single new memo.
                return !matches.length && added.length === 1 ? added[0] : null;
            },
        },
    };
})();
