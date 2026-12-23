/*
 * Printing for the AP opening balances page.
 *
 * Load this file AFTER PdfViewer.js and BEFORE openingbalances.js, then add it
 * to the page's app:
 *     Vue.createApp({ mixins: [ApOpeningBalancePrint], ... })
 *
 * Template: /ReportTemplates/Ap/ap-opening-balances.html
 *
 * The page must provide: isShimmerLoading, openingBalanceList, suppliers,
 * currencies, getOuName(), toastHandler() and the "balances" grid ref.
 */
window.ApOpeningBalancePrint = (() => {
    'use strict';

    const REPORT_PATH = '/ReportTemplates/Ap/supplier-balance.html';
    const REPORT_TITLE = 'Supplier Opening Balances';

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

    // ---------- report rows ----------
    // Every printed line is one table row with cells c1..c9. rowClass decides
    // which cells are visible and s1 is the colspan of the first cell.
    const makeRow = (rowClass, cells, s1 = 1) => {
        const row = { rowClass, s1 };

        for (let i = 1; i <= 9; i++) row[`c${i}`] = esc(cells[`c${i}`]);

        return row;
    };

    // Rows grouped by currency (base currency first), with a total for each
    // currency and one grand total in the base currency.
    const buildRows = (balances, baseCode) => {
        const groups = new Map();

        balances.forEach((balance) => {
            if (!groups.has(balance.currencyCode)) groups.set(balance.currencyCode, []);
            groups.get(balance.currencyCode).push(balance);
        });

        const codes = [...groups.keys()].sort((a, b) =>
            (b === baseCode) - (a === baseCode) || a.localeCompare(b)
        );

        // A total is left as "-" when one of its lines has no exchange rate.
        const sum = (list, field) => list.reduce(
            (total, item) => (total === null || item[field] === null ? null : total + item[field]), 0
        );
        const show = (cents) => (cents === null ? '-' : formatCents(cents));

        const rows = codes.flatMap((code) => {
            const list = groups.get(code).sort((a, b) =>
                a.supplierName.localeCompare(b.supplierName) || a.date.localeCompare(b.date)
            );
            const name = list[0].currencyName;

            return [
                makeRow('group-row', { c1: name && name !== code ? `${code} - ${name}` : code }, 9),

                ...list.map((item, index) => makeRow('data-row', {
                    c1: `${index + 1}.`,
                    c2: item.supplierName,
                    c3: item.accountNumber,
                    c4: displayDate(item.date),
                    c5: item.costCenter,
                    c6: item.isPosted ? 'Posted' : 'Unposted',
                    c7: item.rate ? formatRate(item.rate) : '-',
                    c8: formatCents(item.amount),
                    c9: show(item.equivalent),
                })),

                makeRow('total-row', {
                    c1: `Total ${code}`,
                    c8: show(sum(list, 'amount')),
                    c9: show(sum(list, 'equivalent')),
                }, 7),
            ];
        });

        return [
            ...rows,
            makeRow('grand-row', {
                c1: `Grand Total (${baseCode})`,
                c9: show(sum(balances, 'equivalent')),
            }, 8),
        ];
    };

    // The balances still print without the company details if this fails.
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
                printTitle: REPORT_TITLE,
                printColor: '#ff2056',

                // Ids that were in the list before the last refresh. Used to
                // recognise the opening balance that was just created.
                previousBalanceIds: [],
            };
        },

        watch: {
            openingBalanceList: {
                flush: 'sync',
                handler(newList, oldList) {
                    this.previousBalanceIds = (oldList || []).map((balance) => String(idOf(balance)));
                },
            },
        },

        methods: {
            // Print button above the list: one or more selected balances.
            async printSelectedBalances() {
                const grid = this.$refs.balances;
                const selected = grid && typeof grid.selectedRows === 'function'
                    ? grid.selectedRows().filter(idOf)
                    : [];

                if (!selected.length) {
                    this.toastHandler('warning', 'Select one or more opening balances to print.');
                    return;
                }

                await this.printBalances(selected);
            },

            // Opens the balances in the viewer. Never throws, so a printing
            // problem is not reported as a failed save.
            async printBalances(balances) {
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
                    const base = this.currencies.find((currency) => currency.isDefault);
                    const baseCode = String(base?.currencyCode || 'GHS').trim();
                    const rows = balances.map((balance) => this.toPrintBalance(balance, base, baseCode));

                    // First item = page header, the rest = table rows.
                    this.printData = [
                        {
                            companyLogo: toLogoDataUri(header.companyLogo),
                            companyName: esc(header.companyName),
                            primaryPhoneNo: esc(header.primaryPhoneNo),
                            address: esc(header.address),
                            email: esc(header.email),
                            reportTitle: REPORT_TITLE,
                            baseCurrency: esc(baseCode),
                            balanceCount: rows.length,
                            CurrentDate: displayDate(new Date()),
                        },
                        ...buildRows(rows, baseCode),
                    ];
                    this.showPrintViewer = true;
                } catch (error) {
                    console.error('Opening balance printing failed:', error);
                    this.toastHandler('error', 'Unable to print the opening balances.');
                } finally {
                    this.isPrinting = false;
                    this.isShimmerLoading = false;
                }
            },

            // The values of one printed line. Names are looked up by id first.
            toPrintBalance(selected, base, baseCode) {
                const row = this.openingBalanceList.find((item) =>
                    sameText(idOf(item), idOf(selected))
                ) || selected;
                const supplier = this.suppliers.find((item) => sameText(item.id, row.supplierId));
                const currency = this.currencies.find((item) => sameText(item.id, row.currencyId));

                const currencyCode = String(currency?.currencyCode || row.currencyCode || 'N/A').trim();
                const isBase = base ? sameText(row.currencyId, base.id) : currencyCode === baseCode;
                const amount = toNumber(row.amount);
                const rate = toNumber(row.buyRate) || (isBase ? 1 : 0);

                let equivalent = null;
                if (isBase) equivalent = toCents(amount);
                else if (rate) equivalent = toCents(amount * rate);

                return {
                    supplierName: String(supplier?.name || row.supplierName || ''),
                    accountNumber: supplier?.accountNumber || row.accountNumber || '',
                    date: isoDate(row.transactionDate),
                    costCenter: this.getOuName(row.ouId),
                    currencyCode,
                    currencyName: String(currency?.currencyName || row.currencyName || '').trim(),
                    isPosted: row.isPosted === true,
                    amount: toCents(amount),
                    rate,
                    equivalent,
                };
            },

            closePrintViewer() {
                this.showPrintViewer = false;
                this.printData = [];
            },

            // Call after a successful save, once the list has been refreshed.
            async offerToPrint(savedBalance) {
                const balance = idOf(savedBalance)
                    ? savedBalance
                    : this.findCreatedBalance(savedBalance);

                if (!balance) {
                    this.toastHandler('warning', 'Opening balance saved. To print it, select it in the list and click Print.');
                    return;
                }

                const supplierName = balance.supplierName || savedBalance.supplierName;

                const result = await Swal.fire({
                    icon: 'success',
                    title: 'Opening balance saved',
                    text: supplierName
                        ? `Do you want to print the opening balance for ${supplierName} now?`
                        : 'Do you want to print the opening balance now?',
                    showCancelButton: true,
                    confirmButtonText: 'Print',
                    cancelButtonText: 'Not now',
                    confirmButtonColor: '#2563eb',
                    cancelButtonColor: '#64748b',
                    reverseButtons: true,
                });

                if (result.isConfirmed) await this.printBalances([balance]);
            },

            // The server creates the id, so find the new balance in the refreshed
            // list. Returns null unless exactly one balance matches.
            findCreatedBalance(saved) {
                const known = new Set(this.previousBalanceIds);
                const added = this.openingBalanceList.filter((balance) =>
                    !known.has(String(idOf(balance))) &&
                    sameText(balance.supplierId, saved.supplierId)
                );
                const matches = added.filter((balance) =>
                    sameText(balance.currencyId, saved.currencyId) &&
                    toCents(toNumber(balance.amount)) === toCents(toNumber(saved.amount))
                );

                if (matches.length === 1) return matches[0];

                // The amount may be stored differently: accept a single new balance.
                return !matches.length && added.length === 1 ? added[0] : null;
            },
        },
    };
})();
