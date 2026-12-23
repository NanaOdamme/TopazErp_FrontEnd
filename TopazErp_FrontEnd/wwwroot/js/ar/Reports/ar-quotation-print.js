/*
 * Printing for the AR quotation management page.
 *
 * Load this file AFTER PdfViewer.js and BEFORE quotations.js, then add it to
 * the page's app:
 *     Vue.createApp({ mixins: [ArQuotationPrint], ... })
 *
 * The quotations use the same template and layout as the AR quotation report.
 * The page must provide: isLoading, quotationList, toastHandler() and the
 * "quotations" grid ref.
 */
window.ArQuotationPrint = (() => {
    'use strict';

    const REPORT_PATH = '/ReportTemplates/Ar/quotation-by-id.html';
    const REPORT_TITLE = 'QUOTATION';

    // How many quotation detail requests run at the same time.
    const MAX_PARALLEL_REQUESTS = 5;

    const MONTHS = { jan:'01', feb:'02', mar:'03', apr:'04', may:'05', jun:'06', jul:'07', aug:'08', sep:'09', oct:'10', nov:'11', dec:'12' };
    const pad = value => String(value).padStart(2, '0');
    const isoDate = value => {
        if (value == null || value === '') return '';
        if (typeof value === 'string') {
            const raw = value.trim();
            if (!raw) return '';
            if (/^\d{4}-\d{2}-\d{2}/.test(raw)) return raw.slice(0, 10);
            const mon = /^(\d{1,2})[/-]([A-Za-z]{3})[/-](\d{4})$/.exec(raw);
            if (mon && MONTHS[mon[2].toLowerCase()]) return `${mon[3]}-${MONTHS[mon[2].toLowerCase()]}-${pad(mon[1])}`;
            const dmy = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(raw);
            if (dmy) return `${dmy[3]}-${pad(dmy[2])}-${pad(dmy[1])}`;
            const ymd = /^(\d{4})\/(\d{1,2})\/(\d{1,2})$/.exec(raw);
            if (ymd) return `${ymd[1]}-${pad(ymd[2])}-${pad(ymd[3])}`;
            const net = /\/Date\((-?\d+)(?:[+-]\d+)?\)\//.exec(raw);
            if (net) value = Number(net[1]);
        }
        const date = value instanceof Date ? value : new Date(value);
        if (Number.isNaN(date.getTime())) return '';
        return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
    };
    // API values may be numbers or formatted numeric strings, including (negatives).
    const toNumber = value => {
        if (typeof value === 'number') return Number.isFinite(value) ? value : null;
        if (typeof value !== 'string' || !value.trim()) return null;
        let text = value.trim().replace(/,/g, '');
        const negative = /^\(.*\)$/.test(text);
        if (negative) text = text.slice(1, -1).trim();
        if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(text)) return null;
        const n = Number(text);
        return Number.isFinite(n) ? (negative ? -Math.abs(n) : n) : null;
    };
    const formatAmount = value => {
        const n = toNumber(value);
        if (n === null) return value == null ? '' : String(value);
        const text = Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        return n < 0 ? `(${text})` : text;
    };
    const formatQuantity = value => {
        const n = toNumber(value);
        return n === null ? (value == null ? '' : String(value)) : n.toLocaleString('en-US', { maximumFractionDigits: 6 });
    };
    const get = (obj, name) => obj?.[name] ?? obj?.[name[0].toUpperCase() + name.slice(1)];
    const value = (obj, name) => get(obj, name) ?? '';
    const firstObject = obj => Array.isArray(obj) ? (obj[0] || {}) : (obj || {});

    // The viewer inserts values as HTML, so text must be escaped.
    const esc = value => String(value ?? '').replace(/[&<>"'{}]/g, c => ({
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
    const unwrap = raw => {
        let current = raw;
        for (let i = 0; i < 8 && current && !Array.isArray(current) && typeof current === 'object'; i++) {
            if (current.success === false || current.Success === false) {
                const err = current.error ?? current.Error;
                throw new Error(err?.message || err?.Message || current.message || 'The report request failed.');
            }
            const code = current.code ?? current.Code;
            if (typeof code === 'number' && code !== 200) throw new Error(current.message || current.Message || 'The report request failed.');
            if (current.result !== undefined || current.Result !== undefined) { current = current.result ?? current.Result; continue; }
            if (current.items !== undefined || current.Items !== undefined) { current = current.items ?? current.Items; continue; }
            // A data wrapper is not a quotation DTO.
            if ((current.data !== undefined || current.Data !== undefined) && !get(current, 'quotationNumber') && !get(current, 'details')) { current = current.data ?? current.Data; continue; }
            break;
        }
        return current;
    };
    const headerFields = header => ({
        companyLogo: toLogoDataUri(value(header, 'companyLogo')),
        companyName: value(header, 'companyName'),
        primaryPhoneNo: value(header, 'primaryPhoneNo'),
        address: value(header, 'address'),
        email: value(header, 'email'),
    });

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

        await Promise.all(Array.from({ length: Math.min(limit, items.length) }, run));

        return results;
    };

    // ---------- one quotation ----------
    // Picks and formats the fields the report needs. smtpCredentials and other
    // unneeded response fields are never copied to the report.
    const toQuotation = data => {
        const customer = firstObject(get(data, 'customerInfo'));
        const details = get(data, 'details');

        return {
            quotationNumber: value(data, 'quotationNumber'),
            quotationDate: isoDate(get(data, 'quotationDate')),
            referenceNumber: value(data, 'referenceNumber'),
            currencyName: value(data, 'currencyName'),
            totalAmount: formatAmount(get(data, 'totalAmount')),
            amountInWords: value(data, 'amountInWords'),
            notes: String(value(data, 'notes')).trim(),

            customerName: value(customer, 'customerName'),
            customerAddress: value(customer, 'customerAddress'),
            accountNumber: value(customer, 'accountNumber'),
            contactPerson: value(customer, 'contactPerson'),
            customerPhoneNo: value(customer, 'customerPhoneNo'),
            customerEmail: get(customer, 'customerEmail') ?? value(customer, 'email'),

            items: (Array.isArray(details) ? details : []).map((r, i) => ({
                number: Number(get(r, 'index')) > 0 ? get(r, 'index') : i + 1,
                description: value(r, 'description'),
                quantity: formatQuantity(get(r, 'quantity')),
                unitPrice: formatAmount(get(r, 'unitPrice')),
                amountBeforeDiscount: formatAmount(get(r, 'amountBeforeDiscount')),
                discount: formatAmount(get(r, 'amount')),
                subTotal: formatAmount(get(r, 'subTotal')),
            })),
        };
    };

    // ---------- page building ----------
    // Each printed page is ONE table row. The template makes it taller than
    // half a page (.quotation-page min-height), so two never fit together and
    // every quotation starts on its own page.
    //
    // Estimated sizes in px, used to split long quotations over several pages.
    const PAGE_HEIGHT = 740;
    const FIRST_PAGE_TOP = 220;
    const NEXT_PAGE_TOP = 60;
    const TOTAL_HEIGHT = 140;
    const NOTE_LINE_HEIGHT = 14;
    const DESCRIPTION_WIDTH = 185;
    const ADDRESS_WIDTH = 330;
    const NOTE_WIDTH = 540;

    // Capitals and digits are wider than small letters.
    const textWidth = text => [...String(text ?? '')]
        .reduce((total, char) => total + (/[A-Z0-9]/.test(char) ? 7.5 : 5), 0);
    const lineCount = (text, width) => Math.max(1, Math.ceil(textWidth(text) / width));

    // Cuts the notes into printed lines. startsParagraph marks the lines that
    // begin after a line break typed by the user.
    const toNoteLines = notes => `Notes: ${notes}`.split(/\r?\n/).flatMap(paragraph => {
        const lines = [''];

        paragraph.split(' ').forEach(word => {
            const last = lines[lines.length - 1];
            const longer = last ? `${last} ${word}` : word;

            if (last && textWidth(longer) > NOTE_WIDTH) lines.push(word);
            else lines[lines.length - 1] = longer;
        });

        return lines.map((text, i) => ({ text, startsParagraph: i === 0 }));
    });

    const splitIntoPages = quotation => {
        const pages = [];
        let page = null;
        let used = 0;

        const addPage = top => {
            page = { items: [], hasTotal: false, notes: '' };
            pages.push(page);
            used = top;
        };
        const itemHeight = item => 14 + 12 * lineCount(item.description, DESCRIPTION_WIDTH);
        const addItem = item => {
            page.items.push(item);
            used += itemHeight(item);
        };

        addPage(FIRST_PAGE_TOP + 17 * (lineCount(quotation.customerAddress, ADDRESS_WIDTH) - 1));

        quotation.items.forEach(item => {
            if (used + itemHeight(item) > PAGE_HEIGHT) addPage(NEXT_PAGE_TOP);
            addItem(item);
        });

        // The total must not stand alone, so the last items move with it.
        if (used + TOTAL_HEIGHT > PAGE_HEIGHT) {
            const moved = page.items.splice(Math.max(1, page.items.length - 2));
            addPage(NEXT_PAGE_TOP);
            moved.forEach(addItem);
        }

        page.hasTotal = true;
        used += TOTAL_HEIGHT;

        // Long notes continue on the next page.
        toNoteLines(quotation.notes).forEach(({ text, startsParagraph }) => {
            const height = NOTE_LINE_HEIGHT * lineCount(text, NOTE_WIDTH);

            if (used + height > PAGE_HEIGHT) addPage(NEXT_PAGE_TOP);
            if (page.notes) page.notes += startsParagraph ? '\n' : ' ';
            page.notes += text;
            used += height;
        });

        return pages;
    };

    // Only <div>s are used inside the row: a nested table would add rows that
    // the viewer could split.
    const line = (rowClass, cells) =>
        `<div class="line ${rowClass}">` +
        cells.map((cell, i) => `<div class="${i > 1 ? 'num' : ''}">${esc(cell)}</div>`).join('') +
        `</div>`;

    const buildDetailsBlock = quotation => {
        const customer = [
            quotation.customerAddress,
            `Account No.: ${quotation.accountNumber}`,
            quotation.contactPerson,
            quotation.customerPhoneNo,
            quotation.customerEmail,
        ].filter(Boolean).map(text => `<div>${esc(text)}</div>`).join('');

        const meta = [
            ['Quotation No.:', quotation.quotationNumber],
            ['Quotation Date:', quotation.quotationDate],
            ['Ref. No.:', quotation.referenceNumber],
            ['Currency:', quotation.currencyName],
        ].map(([label, text]) =>
            `<div class="meta-label">${label}</div><div class="meta-value">${esc(text)}</div>`
        ).join('');

        return `<div class="customer-section">` +
            `<div class="customer-details">` +
            `<div class="customer-heading">Quotation For</div>` +
            `<div class="customer-name">${esc(quotation.customerName)}</div>` +
            `<div class="customer-meta">${customer}</div>` +
            `</div>` +
            `<div class="quotation-meta">` +
            `<div class="quotation-title">QUOTATION</div>` +
            `<div class="meta-grid">${meta}</div>` +
            `</div></div>`;
    };

    const buildTotalBlock = quotation =>
        `<div class="total-line">` +
        `<div>Total (${esc(quotation.currencyName)})</div>` +
        `<div>${esc(quotation.totalAmount)}</div></div>` +
        `<div class="amount-words-box">` +
        `<div class="amount-words-label">Total Amount Due</div>` +
        `<div class="amount-words-value">${esc(quotation.amountInWords)}</div></div>`;

    // Returns one table row (HTML) per printed page of the quotation.
    const buildQuotationPages = quotation => splitIntoPages(quotation).map((page, i) => {
        const top = i === 0
            ? buildDetailsBlock(quotation)
            : `<div class="continued">Quotation ${esc(quotation.quotationNumber)} (continued)</div>`;

        const headings = page.items.length || i === 0
            ? line('headings', ['Item No.', 'Description', 'Qty', 'Unit Price', 'Amount', 'Discount', 'Ext. Amount'])
            : '';

        const items = page.items.map(item => line('item', [
            `${item.number}.`, item.description, item.quantity, item.unitPrice,
            item.amountBeforeDiscount, item.discount, item.subTotal,
        ])).join('');

        const total = page.hasTotal ? buildTotalBlock(quotation) : '';
        const notes = page.notes ? `<div class="notes">${esc(page.notes)}</div>` : '';

        return `<tr><td><div class="quotation-page">${top}${headings}${items}${total}${notes}</div></td></tr>`;
    });

    const sameText = (a, b) =>
        String(a ?? '').trim().toLowerCase() === String(b ?? '').trim().toLowerCase();

    // The grid can return the id as a value or as an object with an id.
    const idOf = row => (row?.id && typeof row.id === 'object' ? row.id.id : row?.id);

    // Company details come with the quotations; ask for them only if missing.
    const getHeader = async found => {
        const header = found.map(data => firstObject(get(data, 'reportHeader')))
            .find(item => get(item, 'companyName') || get(item, 'companyLogo'));
        if (header) return header;

        try {
            const response = await axios.get(`/Ap/GetReportHeader?title=${encodeURIComponent(REPORT_TITLE)}`);
            return firstObject(unwrap(response.data));
        } catch (error) {
            // Still print the quotations without company details.
            console.warn('Report header not loaded:', error);
            return {};
        }
    };

    // Loads the quotations and returns the viewer data (null when there are
    // none). Quotations that could not be loaded are listed in "skipped".
    const loadReport = async selected => {
        const skipped = [];
        let error = null;

        // One failed quotation must not stop the others.
        const results = await mapWithLimit(selected, MAX_PARALLEL_REQUESTS, async item => {
            try {
                const response = await axios.get(`/Ar/GetQuotationDetails?id=${encodeURIComponent(idOf(item))}`);
                const data = firstObject(unwrap(response.data));
                if (get(data, 'quotationNumber') || Array.isArray(get(data, 'details'))) return data;
            } catch (err) {
                console.error(`Quotation ${item.quotationNumber} failed:`, err);
                error = err;
            }
            skipped.push(item.quotationNumber || idOf(item));
            return null;
        });

        const found = results.filter(Boolean);
        if (!found.length) return { data: null, skipped, error };

        const quotations = found.map(toQuotation);
        const header = headerFields(await getHeader(found));
        Object.keys(header).forEach(key => {
            if (key !== 'companyLogo') header[key] = esc(header[key]);
        });

        // First item = page header plus RowsHtml with every page of every quotation.
        const data = [
            {
                ...header,
                reportTitle: REPORT_TITLE,
                CurrentDate: isoDate(new Date()),
                RowsHtml: quotations.flatMap(buildQuotationPages).join(''),
            },
            ...quotations.map(item => ({ quotationNumber: item.quotationNumber })),
        ];

        return { data, skipped, error };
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
                // recognise the quotation that was just created.
                previousQuotationIds: [],
            };
        },

        watch: {
            quotationList: {
                flush: 'sync',
                handler(newList, oldList) {
                    this.previousQuotationIds = (oldList || []).map(item => String(idOf(item)));
                },
            },
        },

        methods: {
            // Print button above the list: one or more selected quotations.
            async printSelectedQuotations() {
                const grid = this.$refs.quotations;
                const selected = grid && typeof grid.selectedRows === 'function'
                    ? grid.selectedRows().filter(idOf)
                    : [];

                if (!selected.length) {
                    this.toastHandler('warning', 'Select one or more quotations to print.');
                    return;
                }

                await this.printQuotations(selected);
            },

            // Opens the quotations in the viewer. Never throws, so a printing
            // problem is not reported as a failed save.
            async printQuotations(quotations) {
                if (this.isPrinting) return;

                if (!viewer) {
                    this.toastHandler('error', 'PdfViewer.js is not loaded on this page.');
                    return;
                }

                this.isPrinting = true;
                this.isLoading = true;
                this.closePrintViewer();

                try {
                    const { data, skipped, error } = await loadReport(quotations);

                    if (!data) {
                        this.toastHandler(
                            'error',
                            error
                                ? error.response?.data?.error?.message || error.response?.data?.message || 'Unable to load the quotation for printing.'
                                : 'No quotation details were returned.'
                        );
                        return;
                    }

                    this.printData = data;
                    this.showPrintViewer = true;

                    if (skipped.length) {
                        this.toastHandler(
                            'warning',
                            `${skipped.length} of ${quotations.length} quotations could not be loaded: ${skipped.join(', ')}`
                        );
                    }
                } catch (error) {
                    console.error('Quotation printing failed:', error);
                    this.toastHandler('error', 'Unable to load the quotation for printing.');
                } finally {
                    this.isPrinting = false;
                    this.isLoading = false;
                }
            },

            closePrintViewer() {
                this.showPrintViewer = false;
                this.printData = [];
            },

            // Call after a successful save, once the list has been refreshed.
            // An edited quotation has an id; a new one does not have one yet.
            async offerToPrint(saved) {
                // The save is finished, so do not keep the page busy behind the question.
                this.isLoading = false;

                const quotation = idOf(saved) ? saved : this.findCreatedQuotation(saved);

                if (!quotation) {
                    this.toastHandler('warning', 'To print the quotation, select it in the list and click Print.');
                    return;
                }

                const result = await Swal.fire({
                    icon: 'success',
                    title: idOf(saved) ? 'Quotation updated' : 'Quotation saved',
                    text: quotation.quotationNumber
                        ? `Do you want to print quotation ${quotation.quotationNumber} now?`
                        : 'Do you want to print the quotation now?',
                    showCancelButton: true,
                    confirmButtonText: 'Print',
                    cancelButtonText: 'Not now',
                    confirmButtonColor: '#2563eb',
                    cancelButtonColor: '#64748b',
                    reverseButtons: true,
                });

                if (result.isConfirmed) await this.printQuotations([quotation]);
            },

            // The server creates the id, so find the new quotation in the
            // refreshed list. Returns null unless exactly one matches.
            findCreatedQuotation(saved) {
                const known = new Set(this.previousQuotationIds);
                const added = this.quotationList.filter(item =>
                    !known.has(String(idOf(item))) && sameText(item.customerId, saved.customerId)
                );
                const matches = added.filter(item => sameText(item.quotationNumber, saved.quotationNumber));

                if (matches.length === 1) return matches[0];

                // The server may have changed the number: accept a single new quotation.
                return !matches.length && added.length === 1 ? added[0] : null;
            },
        },
    };
})();
